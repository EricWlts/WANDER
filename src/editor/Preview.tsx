import { useEffect, useRef, useState } from "react";
import { Pencil } from "lucide-react";
import { t } from "../I18n";
import type { Selection } from "../JournalCanvas";
import { StoryExperience } from "../StoryExperience";
import type { Journey } from "../types";
import { PreviewFrame } from "./Stage";

/**
 * „Vorschau“ (F): the visitor page itself, opened at the selected module. Closing returns the
 * stage to where it stood.
 */
export function usePreview(selected: Selection, mobile: boolean) {
  const [previewing, setPreviewing] = useState(false),
    [previewMobile, setPreviewMobile] = useState(false);
  /** Where the stage and the page stood before „Vorschau“, restored on „Bearbeiten“. */
  const previewReturnTo = useRef<{ stage: number; page: number } | null>(null);
  function openPreview() {
    const stage = document.querySelector<HTMLIFrameElement>(".modular-studio .preview-frame")?.contentWindow;
    previewReturnTo.current = { stage: stage?.scrollY ?? 0, page: window.scrollY };
    previewTarget.current =
      selected.type === "module" ? selected.id : selected.type === "photo" ? (selected.moduleId ?? null) : null;
    setPreviewMobile(mobile);
    setPreviewing(true);
    window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
  }
  function closePreview() {
    setPreviewing(false);
  }
  /** The preview opens where you were working: at the selected module. */
  const previewTarget = useRef<number | null>(null);
  useEffect(() => {
    const id = previewTarget.current;
    if (!previewing || id === null) return;
    let tries = 0,
      frame = 0;
    const find = () => {
      const phone = document.querySelector<HTMLIFrameElement>(".story-preview-phone .preview-frame");
      const doc = previewMobile ? phone?.contentDocument : document;
      const win = previewMobile ? phone?.contentWindow : window;
      const el = doc?.getElementById(`canvas-module-${id}`);
      if (el && win) {
        win.scrollTo({ top: Math.max(0, el.getBoundingClientRect().top + win.scrollY - 72), behavior: "instant" as ScrollBehavior });
        return;
      }
      if (++tries < 40) frame = requestAnimationFrame(find);
    };
    frame = requestAnimationFrame(find);
    return () => cancelAnimationFrame(frame);
  }, [previewing, previewMobile]);
  useEffect(() => {
    const back = previewReturnTo.current;
    if (previewing || !back) return;
    previewReturnTo.current = null;
    window.scrollTo({ top: back.page, behavior: "instant" as ScrollBehavior });
    const frame = requestAnimationFrame(() => {
      document
        .querySelector<HTMLIFrameElement>(".modular-studio .preview-frame")
        ?.contentWindow?.scrollTo({ top: back.stage, behavior: "instant" as ScrollBehavior });
    });
    return () => cancelAnimationFrame(frame);
  }, [previewing]);
  return { previewing, previewMobile, setPreviewMobile, openPreview, closePreview };
}

/**
 * The visitor page itself (same renderer, current draft). It comes first in the document so its
 * own #main is the one the page effects find; the editor stays mounted, hidden.
 */
export function PreviewLayer({
  journey: j,
  phone,
  setPhone,
  onClose,
}: {
  journey: Journey;
  phone: boolean;
  setPhone: (phone: boolean) => void;
  onClose: () => void;
}) {
  return (
    <div className={`story-preview-layer ${phone ? "is-phone" : ""}`}>
      <div className="story-preview-pill" role="toolbar" aria-label={t("Preview", "Vorschau")}>
        <span>{t("Preview", "Vorschau")}</span>
        <span className="story-preview-devices">
          <button type="button" aria-pressed={!phone} onClick={() => setPhone(false)}>
            {t("Desktop", "Desktop")}
          </button>
          <button type="button" aria-pressed={phone} onClick={() => setPhone(true)}>
            {t("Phone", "Handy")}
          </button>
        </span>
        <button type="button" className="story-preview-edit" onClick={onClose}>
          <Pencil size={15} aria-hidden="true" />
          {t("Edit", "Bearbeiten")}
        </button>
      </div>
      {phone ? (
        <div className="story-preview-phone">
          <PreviewFrame mobile>
            <StoryExperience journey={j} preview />
          </PreviewFrame>
        </div>
      ) : (
        <StoryExperience journey={j} preview />
      )}
    </div>
  
  );
}
