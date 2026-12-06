import { legacyLayoutPatch, readLayout } from "../editorPresets";
import { useEffect, useId, useState, type KeyboardEvent, } from "react";
import {
  Eye,
  Images,
  Plus,
  Settings2,
} from "lucide-react";
import { Field } from "../components";
import { RangeField } from "../EditorControls";
import { CoverFocusEditor } from "../CoverFocusEditor";
import { ArchiveFocusEditor } from "../ArchiveFocusEditor";
import { edgeToEdgeAvailable } from "../edgeMedia";
import { STAGGER_MAX_PX, pairOffsets } from "../imageFrame";
import { getLocale, t } from "../I18n";
import { moduleNames, modulePhotos } from "../JournalCanvas";
import { photoDateRange } from "../journeyDates";
import { formOf, isPlaceholderTitleOfAnyForm, placeholderTitle, withForm, type JourneyForm } from "../journeyForm";
import { ModulePhotographs } from "../ModulePhotographs";
import { TitlePositionControl } from "../ModuleSettings";
import { Upload } from "../Upload";
import type { Layout } from "../types";
import { useEditor } from "./EditorContext";
import { InspectorContent, InspectorPhoto } from "./InspectorPanes";
import { InspectorDesign } from "./InspectorDesign";
import { ModuleTitleInput, NAMED_KINDS, PANES, type InspectorPane } from "./inspectorParts";

export function useInspectorState() {
  const {
    journey,
    selected,
    module,
    photo,
    photoModule,
    selectionLabel,
    busy,
    backgroundSaving,
    uploadBusy,
    conflicted,
    titleInput,
    change,
    moduleChange,
    photoChange,
    layoutChange: rawLayoutChange,
    save,
    selectCanvas,
    returnToModule,
    removePlacement,
    adoptPhotoDates,
    uploaded,
    askDeleteUploaded,
    markConflict,
    setUploadBusy,
    openPicker,
    chooseImage,
    deletePhoto,
    showSelectionInPreview,
    textFocus,
    clearTextFocus,
    layoutIssue,
  } = useEditor();
  const [pane, setPane] = useState<InspectorPane>("content");
  const issueHere = layoutIssue && module && layoutIssue.moduleId === module.id ? layoutIssue : null;
  useEffect(() => {
    // A save rejected because of this module's setting opens the pane that holds it.
    if (issueHere) setPane(issueHere.pane);
  }, [issueHere]);
  const tabsId = useId();
  const focusModuleId = module?.id;
  useEffect(() => {
    // A click on an empty text's placeholder puts the cursor into the matching field.
    if (!textFocus || focusModuleId !== textFocus.moduleId) return undefined;
    const timer = window.setTimeout(() => {
      const field = document.getElementById(
        textFocus.field === "quote" ? "inspector-module-quote" : "inspector-module-story",
      ) as HTMLTextAreaElement | null;
      if (field) {
        field.focus({ preventScroll: true });
        field.setSelectionRange(field.value.length, field.value.length);
        field.scrollIntoView({ block: "center", behavior: "instant" });
      }
      clearTextFocus();
    }, 40);
    return () => window.clearTimeout(timer);
  }, [textFocus, focusModuleId, clearTextFocus]);
  const j = journey;
  const layout = module ? readLayout(module.kind, module.layout) : journey?.layout || {};
  /** Edits on a legacy „Mit Weißraum“ module first store it as „Gerahmt“, which it shows. */
  const layoutChange = (id: number | null, patch: Partial<Layout>) => {
    const target = id === null ? undefined : j.chapters.find((c) => c.id === id);
    rawLayoutChange(id, target ? { ...legacyLayoutPatch(target.kind, target.layout), ...patch } : patch);
  };
  const legacyStagger = pairOffsets({ column_offsets: layout.column_offsets });
  const staggerValue =
    layout.stagger ??
    (legacyStagger ? Math.round((legacyStagger[1] / STAGGER_MAX_PX) * 100) : 0);
  const showStagger = layout.stagger !== undefined || !!legacyStagger;
  const photoRange = journey ? photoDateRange(journey.photos) : null;
  const edgePhotos = module && journey ? modulePhotos(module, journey) : [];
  const edgeAvailable = !!module && edgeToEdgeAvailable(module.kind, edgePhotos, layout);
  const railAsPair = !!module && module.kind === "rail" && edgePhotos.length === 2;
  /** Two photographs in a running row look better side by side: same photographs, position and chapter. */
  const convertRailToPair = () => {
    if (!module) return;
    const { rail_mode, rail_size, rail_loop, speed, ...rest } = layout;
    void rail_mode; void rail_size; void rail_loop; void speed;
    const next: Layout = { ...rest, columns: 2 };
    if (edgeToEdgeAvailable("pair", edgePhotos, next)) next.edge_to_edge = true;
    moduleChange(module.id, { kind: "pair", layout: next });
  };
  const form = formOf(journey);
  const formHints: Record<JourneyForm, string> = {
    journey: t("Several days, told day by day.", "Mehrere Tage, nach Tagen erzählt."),
    collection: t("Pictures on one theme, freely arranged.", "Bilder zu einem Thema, frei angeordnet."),
    moment: t("One day, one place, a few pictures.", "Ein Tag, ein Ort, wenige Bilder."),
  };
  function switchForm(next: JourneyForm) {
    if (!journey || next === form) return;
    change({
      layout: withForm(journey.layout, next),
      // An unnamed story keeps a fitting placeholder title.
      ...(journey.title.trim() !== "" && isPlaceholderTitleOfAnyForm(journey.title)
        ? { title: placeholderTitle(next, getLocale()) }
        : {}),
      // A moment is a single day.
      ...(next === "moment" ? { end_date: journey.start_date } : {}),
    });
  }
  const uploadPhotoIds = j.photos.map((p) => p.id);
  const tabbed = !!module && !photo && selected.type !== "intro";
  const paneProps = (key: InspectorPane, part = 1) =>
    tabbed
      ? {
          role: "tabpanel" as const,
          id: `${tabsId}-${key}-${part}`,
          "aria-labelledby": `${tabsId}-${key}`,
          hidden: pane !== key,
        }
      : {};
  const paneKeys = (e: KeyboardEvent<HTMLButtonElement>) => {
    const index = PANES.findIndex(([key]) => key === pane);
    const next =
      e.key === "ArrowRight" ? (index + 1) % PANES.length
      : e.key === "ArrowLeft" ? (index + PANES.length - 1) % PANES.length
      : e.key === "Home" ? 0
      : e.key === "End" ? PANES.length - 1
      : -1;
    if (next < 0) return;
    e.preventDefault();
    setPane(PANES[next][0]);
    document.getElementById(`${tabsId}-${PANES[next][0]}`)?.focus();
  };
  const kindName = photo
    ? t("Photograph", "Foto")
    : module
      ? t(...moduleNames[module.kind])
      : selected.type === "intro"
        ? t("Introduction", "Einleitung")
        : t("Story cover", "Titelbild");
  const headTitle = photo
    ? selectionLabel
    : module
      ? module.title.trim() || kindName
      : selected.type === "intro"
        ? kindName
        : j.title.trim() || kindName;
  const headPhoto = photo
    ? photo
    : module
      ? modulePhotos(module, j)[0]
      : selected.type === "intro"
        ? undefined
        : j.photos.find((p) => p.id === j.cover_id) ?? j.cover ?? undefined;
  // The path above the settings: Geschichte › Tag › Fotowand › Foto 3. Each step leads back up.
  const pathModule = photoModule ?? module;
  const pathDay = pathModule?.layout?.parent_id
    ? j.chapters.find((c) => c.id === pathModule.layout?.parent_id)
    : undefined;
  const photoNumber =
    photo && photoModule
      ? modulePhotos(photoModule, j).findIndex((p) => p.placement_id === photo.placement_id) + 1
      : 0;
  const crumbs: { label: string; go?: () => void }[] =
    selected.type === "hero"
      ? []
      : [
          { label: t("Story", "Geschichte"), go: () => selectCanvas({ type: "hero" }) },
          ...(pathDay
            ? [{ label: pathDay.title.trim() || t(...moduleNames[pathDay.kind]), go: () => selectCanvas({ type: "module", id: pathDay.id }) }]
            : []),
          ...(pathModule
            ? [{
                label: pathModule.title.trim() || t(...moduleNames[pathModule.kind]),
                go: photo ? returnToModule : undefined,
              }]
            : []),
          ...(photo
            ? [{ label: photoNumber > 0 ? t(`Photo ${photoNumber}`, `Foto ${photoNumber}`) : t("Photograph", "Foto") }]
            : selected.type === "intro"
              ? [{ label: t("Introduction", "Einleitung") }]
              : []),
        ];
  return { adoptPhotoDates, askDeleteUploaded, backgroundSaving, busy, change, chooseImage, clearTextFocus, conflicted, convertRailToPair, crumbs, deletePhoto, edgeAvailable, edgePhotos, focusModuleId, form, formHints, headPhoto, headTitle, issueHere, j, journey, kindName, layout, layoutChange, layoutIssue, legacyStagger, markConflict, module, moduleChange, openPicker, pane, paneKeys, paneProps, pathDay, pathModule, photo, photoChange, photoModule, photoNumber, photoRange, railAsPair, rawLayoutChange, removePlacement, returnToModule, save, selectCanvas, selected, selectionLabel, setPane, setUploadBusy, showSelectionInPreview, showStagger, staggerValue, switchForm, tabbed, tabsId, textFocus, titleInput, uploadBusy, uploadPhotoIds, uploaded };
}
export type InspectorState = ReturnType<typeof useInspectorState>;

export function Inspector() {
  const s = useInspectorState();
  const { askDeleteUploaded, backgroundSaving, busy, change, chooseImage, conflicted, crumbs, deletePhoto, headPhoto, headTitle, issueHere, j, kindName, layout, layoutChange, markConflict, module, moduleChange, openPicker, pane, paneKeys, paneProps, photo, save, selectCanvas, selected, selectionLabel, setPane, setUploadBusy, showSelectionInPreview, tabbed, tabsId, uploadBusy, uploadPhotoIds, uploaded } = s;
  return (
    <aside className="module-inspector">
      <div className="inspector-top">
        {crumbs.length > 0 && (
          <nav className="inspector-path" aria-label={t("Path", "Pfad")}>
            <ol>
              {crumbs.map((crumb, i) => (
                <li key={i}>
                  {crumb.go && i < crumbs.length - 1 ? (
                    <button type="button" onClick={crumb.go} title={t("Back (Esc)", "Zurück (Esc)")}>
                      {crumb.label}
                    </button>
                  ) : (
                    <span aria-current={i === crumbs.length - 1 ? "location" : undefined}>{crumb.label}</span>
                  )}
                </li>
              ))}
            </ol>
          </nav>
        )}
        <div className="panel-heading inspector-head">
          <span className="inspector-head-thumb" aria-hidden="true">
            {headPhoto ? (
              <img src={headPhoto.url} srcSet={headPhoto.srcset || undefined} sizes="56px" alt="" decoding="async" />
            ) : (
              <Settings2 size={16} />
            )}
          </span>
          <span className="inspector-head-text">
            {headTitle !== kindName && <small>{kindName}</small>}
            <strong>{headTitle}</strong>
          </span>
          <button
            type="button"
            className="inspector-reveal"
            aria-label={t("Show selection in preview", "Auswahl in der Vorschau zeigen")}
            title={t("Show selection in preview", "Auswahl in der Vorschau zeigen")}
            onClick={showSelectionInPreview}
          >
            <Eye size={16} aria-hidden="true" />
          </button>
        </div>
        {tabbed && (
          <div className="inspector-tabs" role="tablist" aria-label={t("Module settings", "Moduleinstellungen")}>
            {PANES.map(([key, en, de]) => (
              <button
                key={key}
                type="button"
                role="tab"
                id={`${tabsId}-${key}`}
                aria-selected={pane === key}
                aria-controls={key === "content" ? `${tabsId}-content-1 ${tabsId}-content-2` : `${tabsId}-${key}-1`}
                tabIndex={pane === key ? 0 : -1}
                onClick={() => setPane(key)}
                onKeyDown={paneKeys}
              >
                {t(en, de)}
              </button>
            ))}
          </div>
        )}
      </div>
      <div className="inspector-body">
        {issueHere && (
          <p role="alert" className="form-error inspector-issue">
            {issueHere.message}
          </p>
        )}
        {photo && (
          <div className="inspector-selection">
            <span>
              {t("This image placement", "Diese Bildverwendung")}
            </span>
            <strong>{selectionLabel}</strong>
          </div>
        )}
        {!(tabbed && pane !== "content") && (
          <h3 className="inspector-group-title">
            {module && !["text", "quote"].includes(module.kind)
              ? t("Image content", "Bildinhalt")
              : t("Content", "Inhalt")}
          </h3>
        )}
        {!photo && module && NAMED_KINDS.includes(module.kind) && !(tabbed && pane !== "content") && (
          <Field label={t("Name in the storyboard", "Name im Drehbuch")}>
            <ModuleTitleInput
              key={module.id}
              kind={module.kind}
              value={module.title}
              onCommit={(title) => moduleChange(module.id, { title })}
            />
          </Field>
        )}
        {photo ? (
          <InspectorPhoto s={s} />
        ) : selected.type === "intro" ? (
          <Field label={t("Introduction", "Einleitung")}>
            <textarea
              rows={8}
              maxLength={20000}
              value={j.introduction}
              onChange={(e) => change({ introduction: e.target.value })}
            />
          </Field>
        ) : (
          <>
            {module && !["text", "quote"].includes(module.kind) && (
              <div className="inspector-pane" {...paneProps("content", 1)}>
                {module.kind === "filmstrip" && (
                  <label className="field-check" style={{ minHeight: 44, display: "flex", alignItems: "center", gap: 8 }}>
                    <input
                      type="checkbox"
                      checked={module.layout?.all_photos === true}
                      onChange={(e) =>
                        layoutChange(module.id, { all_photos: e.target.checked ? true : undefined })
                      }
                    />
                    {t("Show all photos of the story", "Alle Fotos der Geschichte zeigen")}
                  </label>
                )}
                {module.kind === "filmstrip" && module.layout?.all_photos === true ? (
                  <p className="field-hint" style={{ fontSize: 13 }}>
                    {j.photos.length === 1
                      ? t("1 photo · new ones are added automatically", "1 Foto · neue kommen automatisch dazu")
                      : t(`${j.photos.length} photos · new ones are added automatically`, `${j.photos.length} Fotos · neue kommen automatisch dazu`)}
                  </p>
                ) : (
                <ModulePhotographs
                  key={module.id}
                  module={module}
                  journey={j}
                  onDelete={deletePhoto}
                  deleteDisabled={busy || backgroundSaving || uploadBusy}
                  onChange={(p) => layoutChange(module.id, p)}
                  onPhoto={(p) =>
                    selectCanvas({
                      type: "photo",
                      id: p.id,
                      moduleId: module.id,
                      placementId: p.placement_id,
                    })
                  }
                />
                )}
                {module.kind === "chapter" && (
                  <button
                    className="button button-outline"
                    onClick={() => openPicker()}
                  >
                    <Plus size={16} />
                    {t(
                      "Add module to this day",
                      "Modul zu diesem Tag hinzufügen",
                    )}
                  </button>
                )}
                {module.kind === "chapter" && module.id < 0 ? (
                  <button
                    className="button button-outline"
                    onClick={() => void save()}
                    disabled={busy}
                  >
                    {t(
                      "Save day to upload photos",
                      "Tag speichern und Fotos hochladen",
                    )}
                  </button>
                ) : (
                  <Upload
                    photoIds={uploadPhotoIds}
                    onRemovePhoto={askDeleteUploaded}
                    disabled={backgroundSaving || conflicted}
                    composition={{ slug: j.slug, version: j.composition_version ?? 0 }}
                    onConflict={markConflict}
                    journeyId={j.id}
                    chapterId={
                      module.kind === "chapter" ? module.id : null
                    }
                    onSave={uploaded}
                    onBusy={setUploadBusy}
                  />
                )}
              </div>
            )}
            {!module && (
              <button
                className="button button-outline cover-replace-button"
                onClick={() => chooseImage(true)}
              >
                <Images size={16} />
                {t(
                  "Choose / upload cover image",
                  "Titelbild auswählen / hochladen",
                )}
              </button>
            )}
            <InspectorContent s={s} />
            {!module && (
              <CoverFocusEditor
                photo={j.photos.find((p) => p.id === j.cover_id) ?? j.cover ?? null}
                value={j.cover_focus}
                disabled={busy || backgroundSaving || uploadBusy}
                onSave={(focus) => change({ cover_focus: focus })}
                fineTune={
                  <>
                    <RangeField label={t("Heading size", "Überschriftengröße")} value={layout.title_size || 100}>
                      <input
                        type="range"
                        min={28}
                        max={160}
                        value={layout.title_size || 100}
                        onChange={(e) =>
                          layoutChange(null, {
                            title_size: Number(e.target.value),
                          })
                        }
                      />
                    </RangeField>
                    <h3 className="inspector-group-title">
                      {t("Title position", "Titelposition")}
                    </h3>
                    <TitlePositionControl
                      layout={layout}
                      cover={j.photos.find((p) => p.id === j.cover_id) ?? j.cover}
                      title={j.title}
                      subtitle={j.subtitle}
                      onChange={(p) => layoutChange(null, p)}
                    />
                    <h3 className="inspector-group-title">
                      {t("Cover crop", "Titelbild-Ausschnitt")}
                    </h3>
                  </>
                }
              />
            )}
            {!module && (
              <ArchiveFocusEditor
                photo={j.photos.find((p) => p.id === j.cover_id) ?? j.cover ?? null}
                value={layout.archive_focus}
                fallback={j.cover_focus}
                disabled={busy || backgroundSaving || uploadBusy}
                onSave={(focus) => layoutChange(null, { archive_focus: focus ?? undefined })}
              />
            )}
            {!module && (
              <details className="inspector-section">
                <summary>{t("Story text", "Texte der Geschichte")}</summary>
                {(
                  [
                    "introduction",
                    "reflection",
                    "closing",
                    "description",
                  ] as const
                ).map((key, i) => (
                  <Field
                    key={key}
                    hint={
                      [
                        t(
                          "Appears right after the cover image as a foreword.",
                          "Erscheint direkt nach dem Titelbild als Vorwort.",
                        ),
                        t(
                          "Appears at the end of the story as a look back.",
                          "Erscheint am Ende der Geschichte als Rückblick.",
                        ),
                        t(
                          "Appears as the very last paragraph, after the reflection.",
                          "Erscheint ganz am Ende, nach dem Rückblick.",
                        ),
                        t(
                          "Short text shown in the story overview.",
                          "Kurztext in der Übersicht der Geschichten.",
                        ),
                      ][i]
                    }
                    label={
                      [
                        t("Introduction", "Einleitung"),
                        t("Reflection", "Rückblick"),
                        t("Closing", "Abschluss"),
                        t(
                          "Archive description",
                          "Beschreibung im Archiv",
                        ),
                      ][i]
                    }
                  >
                    <textarea
                      rows={3}
                      maxLength={
                        key === "introduction"
                          ? 20000
                          : key === "closing"
                            ? 5000
                            : 2000
                      }
                      value={j[key]}
                      onChange={(e) => change({ [key]: e.target.value })}
                    />
                  </Field>
                ))}
              </details>
            )}
            <>
              {module && (
                <>
                  <InspectorDesign s={s} />
                </>
              )}
            </>
          </>
        )}
      </div>
    </aside>
  );
}
