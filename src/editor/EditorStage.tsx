import type { Dispatch, MutableRefObject, SetStateAction } from "react";
import { Plus, Sparkles } from "lucide-react";
import { stepVariant, variantState, type StylePreset } from "../editorPresets";
import { t } from "../I18n";
import { JournalCanvas, modulePhotos, type Selection } from "../JournalCanvas";
import { placementsFor } from "../journalModel";
import { moveModule } from "../moduleOrder";
import type { Chapter, Journey, Layout, Photo } from "../types";
import type { Panels } from "./EditorBar";
import { moduleLabel } from "./Navigator";
import { PreviewFrame, type StageFrame } from "./Stage";
import { StageOverlay, type InsertSlot } from "./StageOverlay";

export type StageActions = {
  selectCanvas: (s: Selection, source?: "stage" | "panel") => void;
  emptyModule: (id: number) => void;
  writeText: (id: number) => void;
  change: (patch: Partial<Journey>) => void;
  moduleChange: (id: number, patch: Partial<Chapter>) => void;
  layoutChange: (id: number | null, patch: Partial<Layout>) => void;
  designStory: () => void;
  addModule: (slot: InsertSlot | null) => void;
  reorder: (id: number, dir: number) => void;
  duplicate: (module: Chapter) => void;
  remove: (id: number) => void;
  switchVariant: (id: number, preset: StylePreset) => void;
  draftRef: MutableRefObject<Journey | null>;
};

/** The middle of the editor: the live page in its frame, with the layer of controls above it. */
export function EditorStage({
  journey: j,
  selected,
  photo,
  photoModule,
  mobile,
  panels,
  setPanels,
  onKey,
  canDesign,
  actions,
}: {
  journey: Journey;
  selected: Selection;
  photo: Photo | undefined;
  photoModule: Chapter | undefined;
  mobile: boolean;
  panels: Panels;
  setPanels: Dispatch<SetStateAction<Panels>>;
  onKey: (e: KeyboardEvent) => void;
  canDesign: boolean;
  actions: StageActions;
}) {
  const { selectCanvas, change, moduleChange, layoutChange, addModule, reorder, duplicate, remove, switchVariant, draftRef } = actions;
  const stageKeys = onKey;
  const stageModule = selected.type === "module" ? j.chapters.find((c) => c.id === selected.id) ?? null : null;
  const stageSiblings = stageModule
    ? j.chapters.filter((c) => (c.layout?.parent_id || null) === (stageModule.layout?.parent_id || null))
    : [];
  const stageIndex = stageModule ? stageSiblings.indexOf(stageModule) : -1;
  const stageVariant = stageModule ? variantState(stageModule.layout, stageModule.kind) : null;
  // A photograph in a fixed format (not the original shape, filling its frame): crop on the stage.
  const cropRatio = photoModule?.layout?.ratio ?? photo?.edits?.ratio;
  const cropIndex =
    photo && photoModule ? modulePhotos(photoModule, j).findIndex((p) => p.placement_id === photo.placement_id) : -1;
  const stageCrop =
    photo && photoModule && cropIndex >= 0 && cropRatio && cropRatio !== "original" &&
    (photo.edits?.fit ?? photoModule.layout?.fit ?? "cover") === "cover"
      ? {
          moduleId: photoModule.id,
          index: cropIndex,
          x: photo.edits?.x ?? 50,
          y: photo.edits?.y ?? 50,
          onChange: (x: number, y: number) =>
            layoutChange(photoModule.id, {
              placements: placementsFor(photoModule, j).map((f) =>
                f.id === photo.placement_id ? { ...f, edits: { ...photo.edits, x, y } } : f,
              ),
            }),
        }
      : null;
  const stageOverlay = (frame: StageFrame) => (
    <StageOverlay
      frame={frame}
      selectedId={stageModule?.id ?? null}
      revision={j}
      compact={mobile}
      labelOf={(id) => {
        const c = j.chapters.find((m) => m.id === id);
        return c ? moduleLabel(c) : null;
      }}
      variant={
        stageModule && stageVariant
          ? {
              index: stageVariant.index,
              count: stageVariant.list.length,
              name: stageVariant.index >= 0 ? t(...stageVariant.list[stageVariant.index].label) : "",
              customised: stageVariant.customised,
            }
          : null
      }
      canUp={stageIndex > 0}
      canDown={stageIndex >= 0 && stageIndex < stageSiblings.length - 1}
      onUp={() => stageModule && reorder(stageModule.id, -1)}
      onDown={() => stageModule && reorder(stageModule.id, 1)}
      onDuplicate={() => stageModule && duplicate(stageModule)}
      onRemove={() => stageModule && remove(stageModule.id)}
      onStep={(dir) => {
        const next = stageModule && stepVariant(stageModule.layout, stageModule.kind, dir);
        if (stageModule && next) switchVariant(stageModule.id, next);
      }}
      onInsert={(slot) => addModule(slot)}
      onMove={(drop) => {
        const current = draftRef.current;
        if (!current) return;
        const chapters = moveModule(current.chapters, drop.id, drop.target, drop.after, drop.inside ? "inside" : "transfer");
        if (chapters !== current.chapters) change({ chapters });
      }}
      onSelect={(id) => selectCanvas({ type: "module", id }, "stage")}
      crop={stageCrop}
    />
  );
  return (
        <div className="canvas-area">
          <div
            className={`canvas-device ${mobile ? "device-mobile" : ""}`}
            data-edition={j.story_template === "after-hours" ? "last-light" : "first-light"}
          >
            <PreviewFrame
              mobile={mobile}
              fill
              zoom={panels.zoom}
              onKey={stageKeys}
              overlay={stageOverlay}
            >
              <JournalCanvas
                journey={j}
                editing
                emptyState={
                  (
                    <div className="editor-empty-state">
                      <p>
                        {t(
                          "No modules yet. “Design story” arranges your photographs automatically – or add a module.",
                          "Noch keine Module. „Story gestalten“ ordnet deine Fotos automatisch – oder füge ein Modul hinzu.",
                        )}
                      </p>
                      <div>
                        <button
                          type="button"
                          className="button"
                          disabled={!canDesign}
                          onClick={actions.designStory}
                        >
                          <Sparkles size={16} aria-hidden="true" />
                          {t("Design story", "Story gestalten")}
                        </button>
                        <button
                          type="button"
                          className="button secondary"
                          onClick={() => actions.addModule(null)}
                        >
                          <Plus size={16} aria-hidden="true" />
                          {t("Add module", "Modul hinzufügen")}
                        </button>
                      </div>
                    </div>
                  )
                }
                selected={selected}
                onSelect={(s) => selectCanvas(s, "stage")}
                onEmptyModule={actions.emptyModule}
                onWriteText={actions.writeText}
                onEditText={(target, value) => {
                  if ("journey" in target) {
                    // A story keeps a title: an emptied title springs back.
                    if (target.journey === "title" && !value) return;
                    change({ [target.journey]: value });
                  } else moduleChange(target.module, { [target.field]: value });
                }}
              />
            </PreviewFrame>
            <div className="stage-zoom" role="group" aria-label={t("Zoom", "Zoom")}>
              <button
                type="button"
                aria-pressed={panels.zoom === "fit"}
                onClick={() => setPanels((p) => ({ ...p, zoom: "fit" }))}
              >
                {t("Fit", "Einpassen")}
              </button>
              <button
                type="button"
                aria-pressed={panels.zoom === "full"}
                onClick={() => setPanels((p) => ({ ...p, zoom: "full" }))}
              >
                100 %
              </button>
            </div>
          </div>
        </div>
  );
}
