import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { flushSync } from "react-dom";
import { useParams } from "react-router-dom";
import {

  LayoutGrid,
  Plus,
  X,
  Settings2,
} from "lucide-react";
import { Toaster } from "sonner";
import { formOf } from "./journeyForm";
import { useApp, PageState } from "./App";
import { moduleNames, modulePhotos, type Selection } from "./JournalCanvas";
import { waitingPhotos } from "./journalModel";
import { Upload } from "./Upload";
import { applyPreset, type StylePreset } from "./editorPresets";
import { VariantContext, type VariantActions } from "./EditorControls";
import { StoryDraftDialog } from "./StoryDraftDialog";
import { dayOf } from "./storyDraft";
import { useMotionOff } from "./Motion";
import { t, useLocale } from "./I18n";
import {
  mappedId,
  remapSelection,
} from "./editor/compositionModel";
import { useComposition } from "./editor/useComposition";
import { EditorContext, type EditorContextValue } from "./editor/EditorContext";
import { PublishedDialog } from "./EditorDialogs";
import { Inspector } from "./editor/Inspector";
import { useModuleDrag } from "./editor/useModuleDrag";
import { PhotoDialogs } from "./editor/PhotoDialogs";
import { EditorDialogs } from "./editor/EditorDialogs";
import { EditorBar, type Panels } from "./editor/EditorBar";
import { motionIsOff, useEditorKeys } from "./editor/useEditorKeys";
import { useStageSelection } from "./editor/useStageSelection";
import { useModuleActions } from "./editor/useModuleActions";
import { useStoryDraft } from "./editor/useStoryDraft";
import { usePhotoActions } from "./editor/usePhotoActions";
import { Navigator } from "./editor/Navigator";
import { type InsertSlot } from "./editor/StageOverlay";
import { EditorStage } from "./editor/EditorStage";
import { EditorBanners } from "./editor/EditorBanners";
import { PreviewLayer, usePreview } from "./editor/Preview";
import { PhoneSheet, SHEET_SNAPS, usePhone } from "./editor/PhoneSheet";
import type { Chapter, Photo } from "./types";

/** Stable comparison of two layouts: key order and unset fields do not matter. */
function sameLayout(a: Chapter["layout"] | undefined, b: Chapter["layout"] | undefined) {
  const norm = (l: Chapter["layout"] | undefined) =>
    JSON.stringify(
      Object.entries(l || {})
        .filter(([, v]) => v !== undefined)
        .sort(([x], [y]) => (x < y ? -1 : 1)),
    );
  return norm(a) === norm(b);
}



export function ModularEditor() {
  const { slug } = useParams(),
    { notify } = useApp();
  const { locale: uiLocale } = useLocale();
  const motionOff = useMotionOff();
  const [uploadBusy, setUploadBusy] = useState(false);
  const comp = useComposition({
    slug,
    uploadBusy,
    notify,
    onIdsReassigned: reassignModuleIds,
    onPublished: (published) => {
      setPublishReview(null);
      setPublishResult(published);
    },
    onReviewInvalid: () => setPublishReview(null),
    onVersionLoaded: () => select({ type: "hero" }),
  });
  const {
    journey,
    layoutIssue,
    error,
    setError,
    busy,
    dirty,
    backgroundSaving,
    autoError,
    failures,
    online,
    conflicted,
    saving,
    revision,
    draftRef,
    change,
    moduleChange,
    photoChange,
    layoutChange,
    save,
    markConflict,
    keepMyVersion,
    discardChanges,
    canUndo,
    canRedo,
  } = comp;
  const [selected, select] = useState<Selection>({ type: "hero" }),
    [mobile, setMobile] = useState(window.innerWidth < 760),
    [picker, setPicker] = useState(false),
    [tab, setTab] = useState<"canvas" | "modules" | "settings">("canvas"),
    [previewReturn, setPreviewReturn] = useState(0),
    [pending, setPending] = useState("");
  const { previewing, previewMobile, setPreviewMobile, openPreview, closePreview } = usePreview(selected, mobile);
  const phone = usePhone();
  /** Phone: the sheet's resting height (half or full). */
  const [sheetSnap, setSheetSnap] = useState<number>(SHEET_SNAPS[0]);
  const { selectFrom, selectCanvas, returnToModule, imageReturn } = useStageSelection({
    journey,
    selected,
    select,
    tab,
    setTab,
    previewReturn,
    sheetSnap,
  });
  /** Side columns and zoom of the stage; remembered in this browser. */
  const [panels, setPanels] = useState<Panels>(() => {
    try {
      const raw = JSON.parse(localStorage.getItem("wander-editor-panels") || "{}");
      return {
        nav: raw.nav !== false,
        inspector: raw.inspector !== false,
        zoom: raw.zoom === "full" ? "full" : "fit",
        // The phone starts with the light table closed: the stage comes first there.
        table: typeof raw.table === "boolean" ? raw.table : window.innerWidth > 760,
      };
    } catch {
      return { nav: true, inspector: true, zoom: "fit", table: true };
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem("wander-editor-panels", JSON.stringify(panels));
    } catch {
      /* private mode: the choice lasts this visit */
    }
  }, [panels]);
  /** Where „+“ between two modules inserts; null appends (or follows the selected module). */
  const [insertAt, setInsertAt] = useState<InsertSlot | null>(null);
  const workspaceTop = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    // The editor is one fixed working surface below the site header: the page itself never scrolls.
    const main = workspaceTop.current;
    if (!main) return;
    const place = () => {
      main.style.setProperty("--editor-top", `${Math.max(0, main.getBoundingClientRect().top + window.scrollY)}px`);
    };
    window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
    place();
    window.addEventListener("resize", place);
    return () => window.removeEventListener("resize", place);
  }, [!!journey]);
  function switchVariant(moduleId: number, preset: StylePreset) {
    const module = journey?.chapters.find((c) => c.id === moduleId);
    if (!module) return;
    const before = module.layout || {};
    const after = applyPreset(before, preset);
    if (sameLayout(before, after)) return;
    // A variant is one step of its own: two quick switches are two steps of „Rückgängig“.
    const run = () => flushSync(() => moduleChange(moduleId, { layout: after }, null));
    const doc = document.querySelector<HTMLIFrameElement>(".preview-frame")?.contentDocument;
    const el = doc?.getElementById(`canvas-module-${moduleId}`);
    if (!doc || !el || motionIsOff()) return run();
    // 420 ms crossfade of the module on the stage (builder.css: ::view-transition-*(wander-variant)).
    const start = (doc as Document & { startViewTransition?: (cb: () => void) => { finished: Promise<void> } }).startViewTransition;
    if (start) {
      el.style.setProperty("view-transition-name", "wander-variant");
      start
        .call(doc, run)
        .finished.catch(() => {})
        .finally(() => el.style.removeProperty("view-transition-name"));
    } else {
      run();
      el.animate([{ opacity: 0.35 }, { opacity: 1 }], {
        duration: 420,
        easing: "cubic-bezier(0.2, 0.7, 0.2, 1)",
      });
    }
  }
  const variantActions: VariantActions = { apply: switchVariant };
  const stageKeys = useEditorKeys(() => ({
    journey,
    selected,
    active: !previewing,
    previewing,
    dragging: draggingId !== null,
    undo: stepBack,
    redo: stepForward,
    duplicate,
    remove: (id) => requestModuleRemoval(id, null),
    reorder,
    select: (next) => selectFrom("panel", next),
    returnToModule,
    togglePanels: () =>
      setPanels((p) => (p.nav || p.inspector ? { ...p, nav: false, inspector: false } : { ...p, nav: true, inspector: true })),
    switchVariant,
    openPreview,
    closePreview,
  }));
  const [library, setLibrary] = useState(false),
    [discard, setDiscard] = useState(false);
  const [replaceOpen, setReplaceOpen] = useState(false),
    [replaceCover, setReplaceCover] = useState(false),
    [deletingPhoto, setDeletingPhoto] = useState<Photo | null>(null),
    [deleteError, setDeleteError] = useState("");
  const [overwriteAsk, setOverwriteAsk] = useState(false);
  const [textFocus, setTextFocus] = useState<EditorContextValue["textFocus"]>(null);
  const [publishReview, setPublishReview] = useState<{
      content: string;
      revision: number;
    } | null>(null),
    [publishResult, setPublishResult] = useState<{
      title: string;
      slug: string;
    } | null>(null);
  // The draft is serialised only while the review dialog is open, once per change of the draft.
  const reviewOpen = publishReview !== null;
  const reviewContent = useMemo(
    () => (reviewOpen && journey ? JSON.stringify(journey) : null),
    [reviewOpen, journey],
  );
  const [addTarget, setAddTarget] = useState<number | null>(null),
    [chosenPhotos, setChosenPhotos] = useState<number[]>([]);
  const {
    drag,
    draggingId,
    moveAnnouncement,
    cancelDrag,
    reorder,
    dragHandleProps,
    rowDragProps,
    settleAfterIdChange,
  } = useModuleDrag({ draftRef, change, resetKey: `${tab}|${slug}` });
  const {
    stepBack,
    stepForward,
    nextModuleId,
    add,
    keepSelection,
    requestModuleRemoval,
    duplicate,
    uploaded,
    placePhotos,
  } = useModuleActions({
    comp,
    selected,
    select,
    insertAt,
    setInsertAt,
    setPicker,
    setTab,
    setAddTarget,
    cancelDrag,
    imageReturn,
  });
  const [storyDraftOpen, setStoryDraftOpen] = useState(false),
    [draftWelcome, setDraftWelcome] = useState(false);
  const { storyDraftUndo, setStoryDraftUndo, freshIds, titleInput, createStoryDraft, switchStoryDraft, undoStoryDraft } =
    useStoryDraft({
      comp,
      uploadBusy,
      cancelDrag,
      keepSelection,
      stepBack,
      nextModuleId,
      setStoryDraftOpen,
      motionOff,
      uiLocale,
    });
  useEffect(() => {
    if (!dirty && !uploadBusy) return;
    const unload = (e: BeforeUnloadEvent) => e.preventDefault();
    const click = (e: MouseEvent) => {
      const a = (e.target as Element).closest<HTMLAnchorElement>("a[href]");
      if (!a || a.target === "_blank" || e.ctrlKey || e.metaKey || e.shiftKey)
        return;
      const url = new URL(a.href);
      if (
        url.origin === location.origin &&
        url.pathname !== location.pathname
      ) {
        e.preventDefault();
        e.stopPropagation();
        setPending(url.pathname + url.search);
      }
    };
    window.addEventListener("beforeunload", unload);
    document.addEventListener("click", click, true);
    return () => {
      window.removeEventListener("beforeunload", unload);
      document.removeEventListener("click", click, true);
    };
  }, [dirty, uploadBusy]);
  // The link guard only has something to say while changes or an upload are open.
  useEffect(() => {
    if (pending && !dirty && !uploadBusy) setPending("");
  }, [pending, dirty, uploadBusy]);
  /** Saving gave new modules their real IDs: everything that pointed at the temporary ID follows. */
  function reassignModuleIds(idMap: Map<number, number>) {
    select((active) => remapSelection(active, idMap));
    setAddTarget((target) =>
      target === null ? null : mappedId(target, idMap),
    );
    settleAfterIdChange(idMap);
    if (imageReturn.current)
      imageReturn.current.moduleId = mappedId(imageReturn.current.moduleId, idMap);
  }
  const { module, photo, photoModule, adoptPhotoDates, replacePhoto, removePlacement, deleteSource } = usePhotoActions({
    comp,
    selected,
    select,
    uploadBusy,
    replaceCover,
    setReplaceOpen,
    setReplaceCover,
    deletingPhoto,
    setDeletingPhoto,
    setDeleteError,
    returnToModule,
    notify,
  });
  const layoutIssueRef = useRef(layoutIssue);
  useEffect(() => {
    if (!layoutIssue || layoutIssueRef.current === layoutIssue) return;
    layoutIssueRef.current = layoutIssue;
    openLayoutIssue();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [layoutIssue]);
  if (!journey)
    return (
      <PageState
        title={
          error
            ? t("This story is out of reach.")
            : t("Opening the editor…", "Editor wird geöffnet…")
        }
        text={error || undefined}
      />
    );
  const j = journey;
  const waiting = waitingPhotos(j);
  const selectionLabel = photo
    ? `${photo.title === "Untitled photograph" ? t("Photograph", "Foto") : photo.title}${photoModule ? ` · ${photoModule.title || t(...moduleNames[photoModule.kind])} · ${modulePhotos(photoModule, j).findIndex((p) => p.placement_id === photo.placement_id) + 1}` : ""}`
    : selected.type === "intro"
      ? t("Introduction", "Einleitung")
      : module?.title || j.title;
  /** Selects the module a rejected setting belongs to and opens its settings. */
  function openLayoutIssue() {
    const id = layoutIssue?.moduleId;
    if (id == null || !journey?.chapters.some((c) => c.id === id)) return;
    select({ type: "module", id });
    setTab("settings");
  }
  const uploadPhotoIds = j.photos.map((p) => p.id);
  // The upload list asks to delete through the same confirm dialog as the grid.
  const askDeleteUploaded = (id: number) => {
    const photo = j.photos.find((p) => p.id === id);
    if (photo) setDeletingPhoto(photo);
  };
  const reviewChanged =
    publishReview !== null &&
    (publishReview.content !== reviewContent ||
      publishReview.revision !== revision.current);
  const editor: EditorContextValue = {
    journey: j,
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
    layoutChange,
    save,
    selectCanvas,
    returnToModule,
    removePlacement,
    adoptPhotoDates,
    uploaded,
    askDeleteUploaded,
    markConflict,
    setUploadBusy,
    openPicker: () => setPicker(true),
    chooseImage: (forCover) => {
      setReplaceCover(forCover);
      setReplaceOpen(true);
    },
    deletePhoto: setDeletingPhoto,
    textFocus,
    layoutIssue,
    clearTextFocus: () => setTextFocus(null),
    showSelectionInPreview: () => {
      setTab("canvas");
      setPreviewReturn((value) => value + 1);
    },
  };
  // „Vorschau“: the visitor page itself (same renderer, current draft). It comes first in the
  // document so its own #main is the one the page effects find; the editor stays mounted, hidden.
  const navigator = (
    <Navigator
      chapters={j.chapters}
      photos={j.photos}
      coverActive={selected.type === "hero"}
      state={{
        active: selected.type === "module" ? selected.id : null,
        dragging: draggingId,
        drag,
        fresh: freshIds,
      }}
      photoCount={j.photos.length}
      canDesign={j.photos.length >= 2 && !conflicted && !uploadBusy}
      moveAnnouncement={moveAnnouncement}
      actions={{
        rowDragProps,
        dragHandleProps,
        selectModule: (id) => selectCanvas({ type: "module", id }),
        selectCover: () => selectCanvas({ type: "hero" }),
        remove: (id, trigger) => requestModuleRemoval(id, trigger, true),
        add: () => {
          setInsertAt(null);
          setPicker(true);
        },
        openLibrary: () => setLibrary(true),
        designStory: () => setStoryDraftOpen(true),
      }}
    />
  );
  const inspector = (
          <EditorContext.Provider value={editor}>
            <VariantContext.Provider value={variantActions}>
              <Inspector />
            </VariantContext.Provider>
          </EditorContext.Provider>
  );
  return (
    <>
    {previewing && (
      <PreviewLayer
        journey={j}
        phone={previewMobile}
        setPhone={setPreviewMobile}
        onClose={closePreview}
      />
    )}
    <main
      id="main"
      ref={workspaceTop}
      className={`modular-studio studio-tab-${tab}`}
      style={previewing ? { display: "none" } : undefined}
    >
      <EditorBar
        journey={j}
        onTitle={(title) => change({ title })}
        state={{ dirty, busy, backgroundSaving, uploadBusy, conflicted, autoError, online, failures }}
        history={{ canUndo, canRedo, undo: stepBack, redo: stepForward }}
        panels={panels}
        setPanels={setPanels}
        mobile={mobile}
        setMobile={setMobile}
        previewing={previewing}
        openPreview={openPreview}
        publish={() => {
          if (saving.current || busy || backgroundSaving || uploadBusy) return;
          setPublishReview({ content: JSON.stringify(draftRef.current), revision: revision.current });
        }}
      />
      <EditorBanners
        journey={j}
        comp={comp}
        uploadBusy={uploadBusy}
        onOverwrite={() => setOverwriteAsk(true)}
        onLayoutIssue={openLayoutIssue}
        onRestored={() => select({ type: "hero" })}
      />
      <div
        className={`studio-workspace ${panels.nav ? "" : "nav-collapsed"} ${panels.inspector ? "" : "inspector-collapsed"}`}
      >
          {!phone && navigator}
        <EditorStage
          journey={j}
          selected={selected}
          photo={photo}
          photoModule={photoModule}
          mobile={mobile}
          panels={panels}
          setPanels={setPanels}
          onKey={stageKeys}
          canDesign={j.photos.length >= 2 && !conflicted && !uploadBusy}
          actions={{
            selectCanvas,
            emptyModule: (id) => {
              selectCanvas({ type: "module", id }, "stage");
              setAddTarget(id);
              setChosenPhotos([]);
            },
            writeText: (id) => {
              selectCanvas({ type: "module", id }, "stage");
              setTextFocus({ moduleId: id, field: "story", nonce: Date.now() });
            },
            change,
            moduleChange,
            layoutChange,
            designStory: () => setStoryDraftOpen(true),
            addModule: (slot) => {
              setInsertAt(slot);
              setPicker(true);
            },
            reorder,
            duplicate,
            remove: (id) => requestModuleRemoval(id, null),
            switchVariant,
            draftRef,
            placePhotos,
          }}
          waiting={waiting}
          upload={
            <Upload
              photoIds={j.photos.map((p) => p.id)}
              onRemovePhoto={askDeleteUploaded}
              disabled={backgroundSaving || conflicted}
              composition={{ slug: j.slug, version: j.composition_version ?? 0 }}
              onConflict={markConflict}
              journeyId={j.id}
              onSave={uploaded}
              onBusy={setUploadBusy}
            />
          }
        />
          {!phone && inspector}
      </div>
        <nav className="studio-mobile-tabs" aria-label={t("Editor panels", "Editorbereiche")}>
          <button
            type="button"
            className={tab === "modules" ? "active" : ""}
            aria-pressed={tab === "modules"}
            onClick={() => setTab(tab === "modules" ? "canvas" : "modules")}
          >
            <LayoutGrid size={18} aria-hidden="true" />
            {t("Modules", "Module")}
          </button>
          <button
            type="button"
            className="studio-mobile-add"
            aria-label={t("Add module", "Modul hinzufügen")}
            onClick={() => {
              setInsertAt(null);
              setPicker(true);
            }}
          >
            <Plus size={22} aria-hidden="true" />
          </button>
          <button
            type="button"
            className={tab === "settings" ? "active" : ""}
            aria-pressed={tab === "settings"}
            onClick={() => setTab(tab === "settings" ? "canvas" : "settings")}
          >
            <Settings2 size={18} aria-hidden="true" />
            {t("Edit", "Bearbeiten")}
          </button>
        </nav>
        {phone && (
          <PhoneSheet
            open={tab !== "canvas"}
            title={tab === "modules" ? t("Modules", "Module") : t("Edit", "Bearbeiten")}
            snap={sheetSnap}
            setSnap={setSheetSnap}
            onClose={() => setTab("canvas")}
            container={workspaceTop.current}
          >
            {tab === "modules" ? navigator : inspector}
          </PhoneSheet>
        )}
      <EditorDialogs
        {...{ j, picker, setPicker, setInsertAt, add, publishReview, setPublishReview, reviewChanged, saving, revision, draftRef, busy, backgroundSaving, uploadBusy, conflicted, error, setError, save, overwriteAsk, setOverwriteAsk, keepMyVersion, pending, setPending, discard, setDiscard, discardChanges, onJump: (target) => {
          if (target.type === "title") {
            select({ type: "hero" });
            requestAnimationFrame(() => document.querySelector<HTMLInputElement>(".editor-title-input")?.select());
          } else if (target.type === "cover") selectCanvas({ type: "hero" });
          else if (target.type === "module") selectCanvas({ type: "module", id: target.id });
          else setPanels((p) => ({ ...p, table: true }));
        } }}
      />
      <PhotoDialogs
        {...{ j, addTarget, setAddTarget, chosenPhotos, setChosenPhotos, uploadPhotoIds, askDeleteUploaded, busy, uploadBusy, backgroundSaving, conflicted, markConflict, setUploadBusy, draftRef, uploaded, layoutChange, change, replaceOpen, setReplaceOpen, setReplaceCover, replacePhoto, library, setLibrary, select, setTab, deletingPhoto, setDeletingPhoto, deleteError, deleteSource }}
      />
      {storyDraftOpen && (
        <StoryDraftDialog
          total={j.photos.length}
          dated={j.photos.filter((p) => dayOf(p.taken_at)).length}
          form={formOf(j)}
          welcome={draftWelcome}
          onCreate={createStoryDraft}
          onClose={() => {
            setStoryDraftOpen(false);
            setDraftWelcome(false);
          }}
        />
      )}
      <div className="story-draft-toast-region" role="status" aria-live="polite">
        {storyDraftUndo && (
          <div className="story-draft-toast">
            <span>
              {t("Draft created", "Entwurf erstellt")} ·{" "}
              {t(
                `${storyDraftUndo.count} modules`,
                `${storyDraftUndo.count} Module`,
              )}
            </span>
            <button
              type="button"
              className="story-draft-undo"
              onClick={undoStoryDraft}
            >
              {t("Undo", "Rückgängig")}
            </button>
            {(storyDraftUndo.mode === "days" ||
              j.photos.some((p) => dayOf(p.taken_at))) && (
              <button
                type="button"
                className="story-draft-undo"
                onClick={switchStoryDraft}
              >
                {storyDraftUndo.mode === "days"
                  ? t("By mood", "Nach Stimmung")
                  : t("By days", "Nach Tagen")}
              </button>
            )}
            <button
              type="button"
              className="story-draft-undo story-draft-close"
              aria-label={t("Dismiss", "Schließen")}
              onClick={() => setStoryDraftUndo(null)}
            >
              <X size={14} aria-hidden="true" />
            </button>
          </div>
        )}
      </div>
      {publishResult && (
        <PublishedDialog
          title={publishResult.title}
          slug={publishResult.slug}
          cover={j.photos.find((p) => p.id === j.cover_id) ?? j.cover ?? null}
          newerChanges={dirty || !!j.has_unpublished_changes}
          onClose={() => setPublishResult(null)}
        />
      )}
      <Toaster
        position="bottom-center"
        offset={88}
        mobileOffset={{ bottom: 96 }}
        duration={6000}
        toastOptions={{
          unstyled: true,
          classNames: {
            toast: "wander-toast",
            title: "wander-toast-title",
            actionButton: "wander-toast-action",
          },
        }}
      />
    </main>
    </>
  );
}
