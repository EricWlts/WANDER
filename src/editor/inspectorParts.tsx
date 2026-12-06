import { cloneElement, useEffect, useId, useState, type ReactElement, type ReactNode } from "react";
import {
  RotateCcw,
} from "lucide-react";
import { defaultSideMargin } from "../imageFrame";
import { t } from "../I18n";
import { moduleNames } from "../JournalCanvas";
import type { Chapter, Journey, Layout } from "../types";

export const MARGIN_TOP_BOTTOM_DEFAULT = 32;
/** Width of the text block without an own setting (see .text-prose-default-width in journal.css). */
export const defaultTextWidth = (kind: Chapter["kind"]) => (kind === "text" ? 64 : 56);

export const TEXT_KINDS: string[] = ["chapter", "text", "quote"];
export const FRAME_KINDS: string[] = ["image", "pair", "wall", "gallery"];
export const TEXT_SIZES = [
  ["small", "Small", "Klein"],
  ["medium", "Medium", "Mittel"],
  ["large", "Large", "Groß"],
] as const;

/** Active size button; text without a stored size is the calm (small) default. */
export function textSize(layout: Layout): "small" | "medium" | "large" | undefined {
  const preset = layout.text_preset ?? "small";
  return preset === "display" ? undefined : preset;
}

/** Plain block for module settings, collapsible section for the story/cover details. */
export function InspectorSection({
  plain,
  open,
  title,
  children,
}: {
  plain: boolean;
  open: boolean;
  title: string;
  children: ReactNode;
}) {
  return plain ? (
    <div className="inspector-plain">{children}</div>
  ) : (
    <details className="inspector-section" open={open}>
      <summary>{title}</summary>
      {children}
    </details>
  );
}

/**
 * Title field of a module. Only a day / chapter needs a title: when its field is emptied,
 * the empty text stays in the field while typing, but the module keeps its last title
 * (the server refuses an untitled chapter) and the field returns to it on leaving.
 * Every other module may stay untitled; the module type is shown as a hint then.
 */
export function ModuleTitleInput({
  kind,
  value,
  onCommit,
}: {
  kind: Chapter["kind"];
  value: string;
  onCommit: (title: string) => void;
}) {
  const [text, setText] = useState(value);
  useEffect(() => setText(value), [value]);
  const required = kind === "chapter";
  return (
    <input
      maxLength={160}
      value={text}
      placeholder={required ? undefined : t(...moduleNames[kind])}
      onChange={(e) => {
        setText(e.target.value);
        if (!required || e.target.value.trim() !== "") onCommit(e.target.value);
      }}
      onBlur={() => setText(value)}
    />
  );
}

export function sideMarginDefault(layout: Layout, storyTemplate: Journey["story_template"]): number {
  return defaultSideMargin(
    layout.edition && layout.edition !== "inherit" ? layout.edition : storyTemplate,
    storyTemplate,
    layout.padding,
  );
}

/** Margin slider row: the reset button sits at the right end of the label row. */
export function MarginField({
  label,
  value,
  resetLabel,
  changed,
  onReset,
  children,
}: {
  label: string;
  value?: string;
  resetLabel: string;
  changed: boolean;
  onReset: () => void;
  children: ReactElement<{ "aria-labelledby"?: string }>;
}) {
  const id = useId();
  return (
    <div className="field margin-field">
      <div className="margin-field-head">
        <span id={`${id}-label`}>{label}</span>
        {value !== undefined && <output aria-hidden="true">{value}</output>}
        <button
          type="button"
          className="margin-reset"
          aria-label={resetLabel}
          disabled={!changed}
          style={changed ? undefined : { visibility: "hidden" }}
          onClick={onReset}
        >
          <RotateCcw size={13} aria-hidden="true" />
          {t("Reset", "Zurücksetzen")}
        </button>
      </div>
      {cloneElement(children, { "aria-labelledby": `${id}-label`, ...(value !== undefined ? { "aria-valuetext": value } : {}) } as Partial<{ "aria-labelledby"?: string }>)}
    </div>
  );
}

export type InspectorPane = "content" | "design";

/** Image modules: their title is only a name in the storyboard, edited under „Mehr“. */
export const NAMED_KINDS: readonly string[] = ["image", "pair", "rail", "filmstrip", "wall", "gallery"];

export const PANES: readonly (readonly [InspectorPane, string, string])[] = [
  ["content", "Content", "Inhalt"],
  ["design", "Design", "Gestaltung"],
];

/** The settings panel next to the preview: what is selected, and how to edit it. */
