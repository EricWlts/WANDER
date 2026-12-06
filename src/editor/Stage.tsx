import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { t, useLocale } from "../I18n";
import { useMotionOff } from "../Motion";

/** The live preview document and how it is drawn: what the layer above it needs. */
export type StageFrame = {
  doc: Document;
  win: Window;
  /** Drawn size ÷ real size of the preview document. */
  scale: number;
  sheet: HTMLDivElement;
};

export type StageZoom = "fit" | "full";

const isSheet = (n: Node): n is HTMLStyleElement | HTMLLinkElement =>
  n.nodeName === "STYLE" || (n.nodeName === "LINK" && (n as HTMLLinkElement).rel === "stylesheet");

/**
 * Copies the app's styles into the preview document and keeps them in step: new styles are
 * added, changed ones updated, removed ones removed. Never cleared as a whole, so the stage
 * does not flash unstyled while Vite or a lazy route adds a stylesheet.
 */
function mirrorStyles(doc: Document) {
  const clones = new Map<Node, Node>();
  const add = (n: Node) => {
    if (!isSheet(n) || clones.has(n)) return;
    const copy = doc.importNode(n, true);
    clones.set(n, copy);
    let next = n.nextSibling;
    while (next && !clones.has(next)) next = next.nextSibling;
    const before = next ? clones.get(next) : null;
    if (before?.parentNode === doc.head) doc.head.insertBefore(copy, before);
    else doc.head.appendChild(copy);
  };
  const refresh = (n: Node | null) => {
    const copy = n && clones.get(n);
    if (copy && n) copy.textContent = n.textContent;
  };
  document.head.querySelectorAll('style, link[rel="stylesheet"]').forEach(add);
  const observer = new MutationObserver((records) => {
    for (const r of records) {
      if (r.type === "characterData") refresh(r.target.parentNode);
      else if (r.type === "attributes") {
        const copy = clones.get(r.target) as Element | undefined;
        const name = r.attributeName;
        if (copy && name) {
          const value = (r.target as Element).getAttribute(name);
          if (value === null) copy.removeAttribute(name);
          else copy.setAttribute(name, value);
        }
      } else if (r.target === document.head) {
        r.removedNodes.forEach((n) => {
          const copy = clones.get(n);
          copy?.parentNode?.removeChild(copy);
          clones.delete(n);
        });
        r.addedNodes.forEach(add);
      } else refresh(r.target);
    }
  });
  observer.observe(document.head, {
    childList: true,
    subtree: true,
    characterData: true,
    attributes: true,
    attributeFilter: ["href", "media", "disabled"],
  });
  return () => observer.disconnect();
}

/**
 * The preview document in an iframe: real breakpoints for desktop (1200 px) and phone (390 px).
 * With `fill`, its height follows the room it is given; „Einpassen“ shrinks it to the width,
 * „100 %“ shows it at real size. `overlay` is drawn above it, outside the scaling.
 */
export function PreviewFrame({
  mobile,
  children,
  fill = false,
  zoom = "fit",
  overlay,
  onKey,
}: {
  mobile: boolean;
  children: ReactNode;
  fill?: boolean;
  zoom?: StageZoom;
  overlay?: (frame: StageFrame) => ReactNode;
  onKey?: (e: KeyboardEvent) => void;
}) {
  const iframe = useRef<HTMLIFrameElement>(null),
    outer = useRef<HTMLDivElement>(null),
    sheet = useRef<HTMLDivElement>(null),
    [body, setBody] = useState<HTMLElement | null>(null),
    [room, setRoom] = useState({ width: 900, height: 700 });
  const { locale } = useLocale();
  const off = useMotionOff();
  const width = mobile ? 390 : 1200;
  const scale = zoom === "full" ? 1 : Math.max(0.1, Math.min(1, (room.width || width) / width));
  const height = fill ? Math.max(320, Math.floor(room.height / scale)) : mobile ? 844 : 900;
  const keyRef = useRef(onKey);
  keyRef.current = onKey;
  useLayoutEffect(() => {
    const el = outer.current;
    if (!el) return;
    const measure = () =>
      setRoom((r) =>
        r.width === el.clientWidth && r.height === el.clientHeight
          ? r
          : { width: el.clientWidth, height: el.clientHeight },
      );
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    if (!body) return;
    const doc = body.ownerDocument;
    const stop = mirrorStyles(doc);
    const key = (e: KeyboardEvent) => keyRef.current?.(e);
    doc.addEventListener("keydown", key);
    return () => {
      stop();
      doc.removeEventListener("keydown", key);
    };
  }, [body]);
  useEffect(() => {
    if (body) {
      body.ownerDocument.documentElement.lang = locale;
      body.ownerDocument.documentElement.dataset.motion = off ? "off" : "on";
    }
  }, [body, locale, off]);
  const doc = body?.ownerDocument;
  const frame =
    doc && doc.defaultView && sheet.current
      ? { doc, win: doc.defaultView, scale, sheet: sheet.current }
      : null;
  return (
    <div
      ref={outer}
      className={`preview-scale ${fill ? "is-fill" : ""} ${zoom === "full" ? "is-full" : ""}`}
      style={fill ? undefined : { height: height * scale }}
    >
      <div ref={sheet} className="preview-sheet" style={{ width: width * scale, height: height * scale }}>
        <iframe
          ref={iframe}
          className="preview-frame"
          style={{
            width,
            height,
            transform: scale === 1 ? undefined : `scale(${scale})`,
            transformOrigin: "top left",
          }}
          title={mobile ? t("Mobile preview", "Mobile Vorschau") : t("Desktop preview", "Desktopvorschau")}
          srcDoc={"<!doctype html><html><head></head><body></body></html>"}
          onLoad={() => {
            const d = iframe.current?.contentDocument;
            if (d) {
              d.body.className = "preview-document";
              setBody(d.body);
            }
          }}
        >
          {body && createPortal(children, body)}
        </iframe>
        {frame && overlay?.(frame)}
      </div>
    </div>
  );
}
