import {
  Images,
  Trash2,
} from "lucide-react";
import { Field } from "../components";
import { SegmentedControl } from "../EditorControls";
import { ImageControls } from "../ImageControls";
import { getLocale, t } from "../I18n";
import { JOURNEY_FORMS, formName, type JourneyForm } from "../journeyForm";
import { placementsFor, rootPhotos } from "../journalModel";
import { isEditionJourney } from "../editionOverrides";
import type { Journey } from "../types";
import { InspectorSection, ModuleTitleInput, NAMED_KINDS } from "./inspectorParts";
import type { InspectorState } from "./Inspector";

/** Settings of a selected photograph. */
export function InspectorPhoto({ s }: { s: InspectorState }) {
  const { backgroundSaving, busy, change, chooseImage, deletePhoto, j, layoutChange, photo, photoChange, photoModule, removePlacement, selected, uploadBusy } = s;
  if (!photo) return null;
  return (
          <>
            <button
              className="button button-outline"
              onClick={() => chooseImage(false)}
            >
              <Images size={16} />
              {t("Choose / upload image", "Bild auswählen / hochladen")}
            </button>
            {photoModule?.kind === "wall" && photoModule.layout?.wall_mode === "balanced" && (
              <SegmentedControl
                label={t("Size in the wall", "Größe in der Fotowand")}
                value={
                  placementsFor(photoModule, j).find((f) => f.id === photo.placement_id)?.size ?? "m"
                }
                options={[
                  { value: "s", label: t("Small", "Klein") },
                  { value: "m", label: t("Normal", "Normal") },
                  { value: "l", label: t("Large", "Groß") },
                ]}
                onChange={(size) =>
                  layoutChange(photoModule.id, {
                    placements: placementsFor(photoModule, j).map((f) =>
                      f.id === photo.placement_id
                        ? { ...f, size: size === "m" ? undefined : size }
                        : f,
                    ),
                  })
                }
              />
            )}
            {photoModule && (
              <p className="inspector-note">
                {t(
                  "Crop adjustments apply only to this image placement, including when the same source is used again. Titles and descriptions belong to the source photograph.",
                  "Zuschnittänderungen gelten nur für diese Bildverwendung, auch bei mehrfach verwendeter Quelle. Titel und Beschreibungen gehören zum Ausgangsfoto.",
                )}
              </p>
            )}
            <ImageControls
              photo={photo}
              onChange={(p) => {
                if (p.edits && photoModule) {
                  layoutChange(photoModule.id, {
                    placements: placementsFor(photoModule, j).map((f) =>
                      f.id === photo.placement_id
                        ? { ...f, edits: p.edits }
                        : f,
                    ),
                  });
                } else if (
                  p.edits &&
                  selected.type === "photo" &&
                  (selected.context === "loose" ||
                    selected.context === "filmstrip")
                ) {
                  const key =
                    selected.context === "loose"
                      ? "placements"
                      : "filmstrip_placements";
                  layoutChange(null, {
                    [key]: rootPhotos(j, selected.context).map((f) => ({
                      id: f.placement_id!,
                      photo_id: f.id,
                      edits:
                        f.placement_id === selected.placementId
                          ? p.edits
                          : f.edits,
                    })),
                  });
                } else photoChange(photo.id, p);
              }}
            >
            <div className="photo-delete-actions">
              {(photoModule ||
                (selected.type === "photo" &&
                  ["loose", "filmstrip"].includes(
                    selected.context || "",
                  ))) && (
                <button className="text-link" onClick={removePlacement}>
                  <Trash2 size={16} />
                  {t(
                    "Remove this placement",
                    "Diese Bildverwendung entfernen",
                  )}
                </button>
              )}
              <button
                className="text-link danger-action"
                disabled={busy || backgroundSaving || uploadBusy}
                onClick={() => deletePhoto(photo)}
              >
                <Trash2 size={16} />
                {t("Delete from collection", "Aus Fotosammlung löschen")}
              </button>
            </div>
            <label className="check-field">
              <input
                type="checkbox"
                checked={photo.featured}
                onChange={(e) =>
                  photoChange(photo.id, { featured: e.target.checked })
                }
              />
              {t("Favourite photograph", "Favoritenfoto")}
            </label>
            <button
              className="button button-outline"
              onClick={() => change({ cover_id: photo.id, cover: photo })}
            >
              {t("Use as story cover", "Als Titelbild verwenden")}
            </button>
            </ImageControls>
          </>
  );
}

/** „Inhalt“: texts and photographs of the selection. */
export function InspectorContent({ s }: { s: InspectorState }) {
  const { adoptPhotoDates, change, form, formHints, j, layoutChange, module, moduleChange, paneProps, photoRange, switchForm, titleInput } = s;
  return (
            <div className="inspector-pane" {...paneProps("content", 2)}>
            <InspectorSection
              plain={!!module}
              open={
                !module ||
                ["chapter", "text", "quote", "hero"].includes(module.kind)
              }
              title={
                module
                  ? t("Heading & text", "Überschrift & Text")
                  : t("Story details", "Details der Geschichte")
              }
            >
              {!(module && NAMED_KINDS.includes(module.kind)) && (
              <Field label={t("Title", "Titel")}>
                {module ? (
                  <ModuleTitleInput
                    key={module.id}
                    kind={module.kind}
                    value={module.title}
                    onCommit={(title) => moduleChange(module.id, { title })}
                  />
                ) : (
                  <input
                    ref={titleInput}
                    maxLength={160}
                    value={j.title}
                    onChange={(e) => change({ title: e.target.value })}
                  />
                )}
              </Field>
              )}
              {module ? (
                <>
                  {!["text", "quote"].includes(module.kind) && (
                    <label className="check-field">
                      <input
                        type="checkbox"
                        checked={
                          module.layout?.show_title ??
                          ["chapter", "hero"].includes(module.kind)
                        }
                        onChange={(e) =>
                          layoutChange(module.id, {
                            show_title: e.target.checked,
                          })
                        }
                      />
                      {t("Show heading", "Überschrift anzeigen")}
                    </label>
                  )}
                  {["chapter", "text", "hero"].includes(module.kind) && (
                    <Field label={t("Text", "Text")}>
                      <textarea
                        id="inspector-module-story"
                        rows={4}
                        maxLength={20000}
                        value={module.story}
                        onChange={(e) =>
                          moduleChange(module.id, {
                            story: e.target.value,
                          })
                        }
                      />
                    </Field>
                  )}
                  {module.kind === "quote" && (
                    <Field label={t("Quote", "Zitat")}>
                      <textarea
                        rows={5}
                        maxLength={1000}
                        value={module.quote}
                        onChange={(e) =>
                          moduleChange(module.id, {
                            quote: e.target.value,
                          })
                        }
                      />
                    </Field>
                  )}
                  {module.kind === "chapter" && (
                    <Field label={t("Date", "Datum")}>
                      <input
                        type="date"
                        value={module.date}
                        onChange={(e) =>
                          moduleChange(module.id, {
                            date: e.target.value,
                          })
                        }
                      />
                    </Field>
                  )}
                </>
              ) : (
                <>
                  {!isEditionJourney(j.slug) && (
                    <Field label={t("Form", "Form")}>
                      <select
                        value={form}
                        onChange={(e) => switchForm(e.target.value as JourneyForm)}
                      >
                        {JOURNEY_FORMS.map((id) => (
                          <option key={id} value={id}>
                            {formName(id, getLocale())}
                          </option>
                        ))}
                      </select>
                    </Field>
                  )}
                  {!isEditionJourney(j.slug) && (
                    <p className="inspector-note">{formHints[form]}</p>
                  )}
                  <Field label={t("Subtitle", "Untertitel")}>
                    <textarea
                      rows={2}
                      maxLength={300}
                      value={j.subtitle}
                      onChange={(e) =>
                        change({ subtitle: e.target.value })
                      }
                    />
                  </Field>
                  <Field label={t("Place", "Ort")}>
                    <input
                      maxLength={160}
                      value={j.location}
                      onChange={(e) =>
                        change({ location: e.target.value })
                      }
                    />
                  </Field>
                  {form === "journey" && (
                  <div className="field-pair">
                    <Field label={t("From", "Von")}>
                      <input
                        type="date"
                        value={j.start_date}
                        onChange={(e) =>
                          change({
                            start_date: e.target.value,
                            layout: { ...j.layout, dates_from_photos: false },
                          })
                        }
                      />
                    </Field>
                    <Field label={t("Until", "Bis")}>
                      <input
                        type="date"
                        value={j.end_date}
                        onChange={(e) =>
                          change({
                            end_date: e.target.value,
                            layout: { ...j.layout, dates_from_photos: false },
                          })
                        }
                      />
                    </Field>
                  </div>
                  )}
                  {form === "moment" && (
                    <Field label={t("Date", "Datum")}>
                      <input
                        type="date"
                        value={j.start_date}
                        onChange={(e) =>
                          change({
                            start_date: e.target.value,
                            end_date: e.target.value,
                            layout: { ...j.layout, dates_from_photos: false },
                          })
                        }
                      />
                    </Field>
                  )}
                  {form !== "collection" && photoRange &&
                    (j.start_date !== photoRange.start ||
                    j.end_date !== (form === "moment" ? photoRange.start : photoRange.end) ? (
                      <p className="inspector-note">
                        <button
                          type="button"
                          className="text-link"
                          onClick={() => adoptPhotoDates(photoRange)}
                        >
                          {t("Use capture dates", "Aus Aufnahmedaten übernehmen")}
                        </button>
                      </p>
                    ) : (
                      <p className="inspector-note">
                        {t(
                          "Taken from the capture dates.",
                          "Aus den Aufnahmedaten übernommen.",
                        )}
                      </p>
                    ))}
                  {!isEditionJourney(j.slug) && (
<>
<Field label={t("Starting edition", "Startedition")}>
                    <select
                      value={j.story_template}
                      onChange={(e) =>
                        change({
                          story_template: e.target
                            .value as Journey["story_template"],
                        })
                      }
                    >
                      <option value="quiet-atlas">{t("First Light")}</option>
                      <option value="after-hours">{t("Last Light")}</option>
                    </select>
                  </Field>
                  <p className="inspector-note">
                    {t(
                      "A starting point. Each module can use either edition.",
                      "Ein Startpunkt. Jedes Modul kann eine andere Edition verwenden.",
                    )}
                  </p>
                  </>
)}

                </>
              )}
            </InspectorSection>
            </div>
  );
}

