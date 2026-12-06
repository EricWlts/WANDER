import { useEffect, useRef, useState } from "react";
import { dateLabel } from "../components";
import { t, type Locale } from "../I18n";
import { moduleNames } from "../JournalCanvas";
import { photoDateRange } from "../journeyDates";
import {
  draftChapterTitle,
  formOf,
  initialDraftMode,
  isPlaceholderTitleOfAnyForm,
  suggestMomentTitle,
} from "../journeyForm";
import { draftModeFromParam, parseWords, wordsKey, type StoryWords } from "../newStoryFlow";
import { cachedLights, readLights } from "../photoMood";
import { dayOf, draftStory, suggestJourneyTitle, type DraftMode } from "../storyDraft";
import { applyStoryDraft, applyStoryWords } from "../storyDraftApply";
import type { Chapter } from "../types";
import type { useComposition } from "./useComposition";

/**
 * „Story gestalten“: a draft of the whole story from the photographs (by days or by mood),
 * its notice with „Rückgängig“ (a step of the editor's history) and the automatic first draft
 * after the assistant (/studio/new?start=1).
 */
export function useStoryDraft({
  comp,
  uploadBusy,
  cancelDrag,
  keepSelection,
  stepBack,
  nextModuleId,
  setStoryDraftOpen,
  motionOff,
  uiLocale,
}: {
  comp: ReturnType<typeof useComposition>;
  uploadBusy: boolean;
  cancelDrag: () => void;
  keepSelection: (chapters: Chapter[]) => void;
  stepBack: () => boolean;
  nextModuleId: () => number;
  setStoryDraftOpen: (open: boolean) => void;
  motionOff: boolean;
  uiLocale: Locale;
}) {
  const { journey, draftRef, change, revision, conflicted, setError } = comp;
  const [storyDraftUndo, setStoryDraftUndo] = useState<{
      revision: number;
      count: number;
      mode: DraftMode;
    } | null>(null),
    [freshIds, setFreshIds] = useState<number[]>([]),
    [titleFocus, setTitleFocus] = useState(false);
  const titleInput = useRef<HTMLInputElement>(null);
  useEffect(() => {
    // After the automatic start: the suggested title is selected, so typing replaces it.
    if (!titleFocus) return;
    const input = titleInput.current;
    if (!input) return;
    setTitleFocus(false);
    input.focus();
    input.select();
  }, [titleFocus, journey]);
  useEffect(() => {
    // Any manual edit after the draft makes "undo" ambiguous: retire the notice.
    if (storyDraftUndo && revision.current !== storyDraftUndo.revision)
      setStoryDraftUndo(null);
  }, [journey, storyDraftUndo]);
  useEffect(() => {
    if (!storyDraftUndo) return;
    const timer = setTimeout(() => setStoryDraftUndo(null), 120000);
    return () => clearTimeout(timer);
  }, [storyDraftUndo]);
  useEffect(() => {
    if (!freshIds.length) return;
    const timer = setTimeout(() => setFreshIds([]), 3000);
    return () => clearTimeout(timer);
  }, [freshIds]);
  function createStoryDraft(mode: DraftMode, words?: StoryWords | null) {
    const current = draftRef.current;
    setStoryDraftOpen(false);
    if (!current || conflicted || uploadBusy) return;
    cancelDrag();
    const form = formOf(current);
    // "By mood" follows the light arc (not for a moment): read the light first, then draft.
    const lit = mode === "mood" && form !== "moment";
    const light = lit ? cachedLights(current.photos) : undefined;
    if (lit && !light) {
      void readLights(current.photos).then(() => createStoryDraft(mode, words));
      return;
    }
    const modules = draftStory(
      current.photos.map((p) => ({
        id: p.id,
        width: p.width,
        height: p.height,
        taken_at: p.taken_at,
        position: p.position,
        featured: p.featured,
      })),
      mode,
      { locale: uiLocale, coverPhotoId: current.cover_id ?? current.cover?.id ?? null, light },
    ).map((module) =>
      // "Day n" is only handed out automatically for journeys.
      module.kind === "chapter"
        ? {
            ...module,
            title: draftChapterTitle(
              form,
              module.title,
              module.date,
              (day) => dateLabel(day, { day: "numeric", month: "long" }),
              uiLocale,
            ),
          }
        : module,
    );
    // Every new module gets the usual default title; only a day / chapter must not be untitled.
    const titleFor = (kind: Chapter["kind"]) =>
      kind === "chapter" && form !== "journey" ? t("Chapter", "Kapitel") : t(...moduleNames[kind]);
    const result = applyStoryDraft(current, modules, {
      firstId: nextModuleId(),
      newPlacementId: () => crypto.randomUUID(),
      titleFor,
    });
    if (!result) {
      setError(
        t(
          "This draft would exceed the maximum number of modules. Nothing was changed.",
          "Dieser Entwurf würde die maximale Modulanzahl überschreiten. Es wurde nichts geändert.",
        ),
      );
      return;
    }
    // Words from the assistant (step 4) are written into the fresh modules right away.
    const nextChapters = words
      ? applyStoryWords(result.chapters, words, () => nextModuleId() - result.chapters.length - 1, titleFor)
      : result.chapters;
    const createdIds = nextChapters.filter((c) => !current.chapters.some((o) => o.id === c.id)).map((c) => c.id);
    draftRef.current = { ...current, chapters: nextChapters, photos: result.photos };
    change({ chapters: nextChapters, photos: result.photos });
    keepSelection(nextChapters);
    setFreshIds(motionOff ? [] : createdIds);
    setStoryDraftUndo({
      revision: revision.current,
      count: createdIds.length,
      mode,
    });
  }
  /** "By days" ⇄ "By mood" straight from the undo notice: restore, then draft the other way. */
  function switchStoryDraft() {
    const state = storyDraftUndo;
    if (!state) return;
    undoStoryDraft();
    createStoryDraft(state.mode === "days" ? "mood" : "days");
  }
  function undoStoryDraft() {
    const state = storyDraftUndo,
      current = draftRef.current;
    setStoryDraftUndo(null);
    setFreshIds([]);
    if (!state || !current || revision.current !== state.revision) return;
    cancelDrag();
    stepBack();
  }
  const startChecked = useRef(false);
  useEffect(() => {
    // /studio/new?start=1 → design the story once without asking (undo stays available), then drop the parameter.
    if (!journey || startChecked.current) return;
    startChecked.current = true;
    const url = new URL(window.location.href);
    if (url.searchParams.get("start") !== "1") return;
    const requestedMode = draftModeFromParam(url.searchParams.get("mode"));
    url.searchParams.delete("start");
    url.searchParams.delete("mode");
    window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
    // Words typed in the assistant wait in sessionStorage: read once, then remove.
    let words: StoryWords | null = null;
    try {
      const key = wordsKey(journey.slug);
      words = parseWords(window.sessionStorage.getItem(key));
      window.sessionStorage.removeItem(key);
    } catch {
      /* storage unavailable: start without words */
    }
    if (journey.photos.length === 0) return;
    const form = formOf(journey);
    const range = photoDateRange(journey.photos);
    const suggestion = isPlaceholderTitleOfAnyForm(journey.title)
      ? form === "journey"
        ? suggestJourneyTitle(range, uiLocale)
        : form === "moment"
          ? suggestMomentTitle(range, uiLocale)
          : null
      : null;
    // The title comes first so that the undo notice of the draft stays valid.
    if (words?.title) change({ title: words.title });
    else if (suggestion) change({ title: suggestion });
    if (journey.photos.length >= 2)
      createStoryDraft(
        requestedMode ??
          initialDraftMode(form, journey.photos.length, journey.photos.filter((p) => dayOf(p.taken_at)).length),
        words,
      );
    if (window.innerWidth >= 760) setTitleFocus(true);
  }, [journey]);
  return { storyDraftUndo, setStoryDraftUndo, freshIds, titleInput, createStoryDraft, switchStoryDraft, undoStoryDraft };
}
