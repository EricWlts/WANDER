import { presetsFor } from "../editorPresets";
import { Field } from "../components";
import { RangeField, SegmentedControl, VariantPicker } from "../EditorControls";
import { edgeToEdgeActive } from "../edgeMedia";
import { defaultSideMargin } from "../imageFrame";
import { t } from "../I18n";
import { SIDE_MARGIN_MAX, modulePhotos } from "../JournalCanvas";
import { typePresets } from "../journalModel";
import { isEditionJourney } from "../editionOverrides";
import { SingleImageFrame, WallSettings } from "../ModuleSettings";
import type { Layout } from "../types";
import { MarginField, TEXT_KINDS, FRAME_KINDS, TEXT_SIZES, textSize, sideMarginDefault, defaultTextWidth, MARGIN_TOP_BOTTOM_DEFAULT } from "./inspectorParts";
import type { InspectorState } from "./Inspector";

/** „Gestaltung“: variant, image, text and space of a module. */
export function InspectorDesign({ s }: { s: InspectorState }) {
  const { convertRailToPair, edgeAvailable, edgePhotos, j, journey, layout, layoutChange, module, paneProps, railAsPair, showStagger, staggerValue } = s;
  if (!module) return null;
  return (
                  <div className="inspector-pane inspector-design-pane" {...paneProps("design")}>
                  {presetsFor(module.kind).length > 1 && (
                    <section className="inspector-design-block">
                      <h3 className="inspector-group-title">{t("Variant", "Variante")}</h3>
                      <VariantPicker journey={journey} module={module} />
                    </section>
                  )}
                  {(FRAME_KINDS.includes(module.kind) || module.kind === "rail") && (
                    <section className="inspector-design-block">
                      <h3 className="inspector-group-title">{t("Image", "Bild")}</h3>
                      {FRAME_KINDS.includes(module.kind) && (
                    <>
                      
                      
                      <SegmentedControl
                        label={t("Display", "Darstellung")}
                        value={layout.fit === "contain" ? "contain" : "cover"}
                        disabled={!layout.ratio || layout.ratio === "original"}
                        options={[
                          { value: "contain", label: t("Show whole photos", "Ganze Fotos zeigen") },
                          { value: "cover", label: t("Fill the frame", "Flächenfüllend") },
                        ]}
                        onChange={(value) =>
                          layoutChange(module.id, {
                            fit: value === "contain" ? "contain" : undefined,
                          })
                        }
                      />
<SingleImageFrame
                        layout={layout}
                        photo={
                          module.kind === "image"
                            ? modulePhotos(module, journey)[0]
                            : undefined
                        }
                        onChange={(p) => layoutChange(module.id, p)}
                      />
                      {(!layout.ratio || layout.ratio === "original") && (
                        <p className="inspector-note">
                          {t(
                            "Applies once an image format is chosen.",
                            "Wirkt, sobald ein Bildformat gewählt ist.",
                          )}
                        </p>
                      )}
                    </>
                  )}
                      {module.kind === "rail" && (
                    <SegmentedControl
                      label={t("Display", "Darstellung")}
                      value={layout.rail_mode === "single" ? "single" : "free"}
                      options={[
                        { value: "single", label: t("Show whole photos", "Ganze Fotos zeigen") },
                        { value: "free", label: t("Fill the frame", "Flächenfüllend") },
                      ]}
                      onChange={(rail_mode) => layoutChange(module.id, { rail_mode })}
                    />
                  )}
                  {module.kind === "rail" && (
                    <SegmentedControl
                      label={t("Size", "Größe")}
                      value={layout.rail_size === "large" ? "large" : "normal"}
                      options={[
                        { value: "normal", label: t("Normal", "Normal") },
                        { value: "large", label: t("Large", "Groß") },
                      ]}
                      onChange={(rail_size) =>
                        layoutChange(module.id, { rail_size: rail_size === "large" ? "large" : undefined })
                      }
                    />
                  )}
                    </section>
                  )}
                  {(TEXT_KINDS.includes(module.kind) || module.kind === "text" || module.kind === "quote" || module.kind === "hero") && (
                    <section className="inspector-design-block">
                      <h3 className="inspector-group-title">{t("Text", "Text")}</h3>
                      {TEXT_KINDS.includes(module.kind) && (
                    <>
                      <SegmentedControl
                        label={t("Size", "Größe")}
                        value={textSize(layout)}
                        options={TEXT_SIZES.map(([value, en, de]) => ({
                          value,
                          label: t(en, de),
                        }))}
                        onChange={(value) =>
                          layoutChange(module.id, {
                            text_preset: value,
                            text_size: typePresets[value],
                          })
                        }
                      />
                      <SegmentedControl
                        label={t("Alignment", "Ausrichtung")}
                        value={layout.text_align || "left"}
                        options={[
                          { value: "left", label: t("Left", "Links") },
                          { value: "center", label: t("Centred", "Zentriert") },
                          { value: "right", label: t("Right", "Rechts") },
                        ]}
                        onChange={(text_align) =>
                          layoutChange(module.id, { text_align })
                        }
                      />
                    </>
                  )}
                      {(module.kind === "text" || module.kind === "quote") && (
                        <MarginField
                            label={t("Text width", "Textbreite")}
                            value={`${layout.text_width ?? defaultTextWidth(module.kind)} ${t("characters", "Zeichen")}`}
                            resetLabel={t("Reset text width", "Textbreite zurücksetzen")}
                            changed={layout.text_width !== undefined}
                            onReset={() => layoutChange(module.id, { text_width: undefined })}
                          >
                            <input
                              type="range"
                              min={24}
                              max={100}
                              step={2}
                              value={layout.text_width ?? defaultTextWidth(module.kind)}
                              onChange={(e) =>
                                layoutChange(module.id, {
                                  text_width: Number(e.target.value),
                                })
                              }
                            />
                          </MarginField>
                      )}
                      {module?.kind === "hero" && (
                      <RangeField label={t("Heading size", "Überschriftengröße")} value={layout.title_size || 100}>
                        <input
                          type="range"
                          min={28}
                          max={160}
                          value={layout.title_size || 100}
                          onChange={(e) =>
                            layoutChange(module?.id ?? null, {
                              title_size: Number(e.target.value),
                            })
                          }
                        />
                      </RangeField>
                    )}
                    </section>
                  )}
                  {railAsPair && (
                    <section className="inspector-design-block edge-media-hint" role="note">
                      <p className="inspector-note">
                        <strong>
                          {t(
                            "Two images often look better side by side. Show as an image pair?",
                            "Zwei Bilder wirken nebeneinander oft schöner. Als Bildpaar zeigen?",
                          )}
                        </strong>
                      </p>
                      <button type="button" className="button button-outline" onClick={convertRailToPair}>
                        {t("Show as image pair", "Als Bildpaar zeigen")}
                      </button>
                    </section>
                  )}
                  {edgeAvailable && (
                    <section className="inspector-design-block">
                      <label className="check-field">
                        <input
                          type="checkbox"
                          checked={edgeToEdgeActive(module.kind, edgePhotos, layout)}
                          onChange={(e) =>
                            layoutChange(module.id, { edge_to_edge: e.target.checked ? true : undefined })
                          }
                        />
                        {t("Edge to edge", "Bis zum Rand")}
                      </label>
                      <p className="inspector-note">
                        {t(
                          "The images run side by side across the full width, separated by a narrow gap.",
                          "Die Bilder stehen in voller Breite nebeneinander, nur durch eine schmale Fuge getrennt.",
                        )}
                      </p>
                    </section>
                  )}
                  {module.kind === "wall" && (
                    <section className="inspector-design-block">
                      <h3 className="inspector-group-title">{t("Photo wall", "Fotowand")}</h3>
                      <SegmentedControl
                        label={t("Display", "Darstellung")}
                        value={layout.wall_mode === "balanced" ? "balanced" : "grid"}
                        options={[
                          { value: "balanced", label: t("Balanced", "Ausgewogen") },
                          { value: "grid", label: t("Grid", "Raster") },
                        ]}
                        onChange={(wall_mode) => layoutChange(module.id, { wall_mode })}
                      />
                      {layout.wall_mode === "balanced" ? (
                        <>
                          <SegmentedControl
                            label={t("Photos per row", "Fotos pro Reihe")}
                            value={String(layout.wall_row ?? "auto")}
                            options={[
                              { value: "auto", label: t("Automatic", "Automatisch") },
                              ...["2", "3", "4", "5"].map((n) => ({ value: n, label: n })),
                            ]}
                            onChange={(value) =>
                              layoutChange(module.id, {
                                wall_row: value === "auto" ? undefined : Number(value),
                              })
                            }
                          />
                          <label className="check-field">
                            <input
                              type="checkbox"
                              checked={layout.wall_center !== false}
                              onChange={(e) =>
                                layoutChange(module.id, {
                                  wall_center: e.target.checked ? undefined : false,
                                })
                              }
                            />
                            {t("Centre rows", "Reihen zentrieren")}
                          </label>
                        </>
                      ) : (
                        <WallSettings module={module} onChange={(p) => layoutChange(module.id, p)} />
                      )}
                    </section>
                  )}
                  {module.kind !== "hero" && (
                    <section className="inspector-design-block">
                      <h3 className="inspector-group-title">{t("Spacing", "Abstand")}</h3>
                      {module.kind === "filmstrip" && (
                        <MarginField
                          label={t("Width", "Breite")}
                          value={
                            (layout.margin_x ?? SIDE_MARGIN_MAX) === 0
                              ? t("To the edge", "Bis zum Rand")
                              : `${Math.round(100 - ((layout.margin_x ?? SIDE_MARGIN_MAX) / SIDE_MARGIN_MAX) * 100)} %`
                          }
                          resetLabel={t("Reset width", "Breite zurücksetzen")}
                          changed={layout.margin_x !== undefined}
                          onReset={() => layoutChange(module.id, { margin_x: undefined })}
                        >
                          <input
                            type="range"
                            min={0}
                            max={SIDE_MARGIN_MAX}
                            step={4}
                            aria-label={t("Width of the filmstrip", "Breite des Fotostreifens")}
                            value={SIDE_MARGIN_MAX - (layout.margin_x ?? SIDE_MARGIN_MAX)}
                            onChange={(e) =>
                              layoutChange(module.id, {
                                margin_x: SIDE_MARGIN_MAX - Number(e.target.value),
                              })
                            }
                          />
                        </MarginField>
                      )}
                      {module.kind !== "text" && module.kind !== "quote" && module.kind !== "filmstrip" && (
                        <MarginField
                          label={t("Side margin", "Rand seitlich")}
                          value={`${
                            layout.margin_x ??
                            defaultSideMargin(
                              layout.edition && layout.edition !== "inherit"
                                ? layout.edition
                                : j.story_template,
                              j.story_template,
                              layout.padding,
                            )
                          } px`}
                          resetLabel={t("Reset side margin", "Rand seitlich zurücksetzen")}
                          changed={
                            layout.margin_x !== undefined &&
                            layout.margin_x !== sideMarginDefault(layout, j.story_template)
                          }
                          onReset={() => layoutChange(module.id, { margin_x: undefined })}
                        >
                          <input
                            type="range"
                            min={0}
                            max={120}
                            step={4}
                            value={
                              layout.margin_x ??
                              defaultSideMargin(
                                layout.edition && layout.edition !== "inherit"
                                  ? layout.edition
                                  : j.story_template,
                                j.story_template,
                                layout.padding,
                              )
                            }
                            onChange={(e) =>
                              layoutChange(module.id, {
                                margin_x: Number(e.target.value),
                              })
                            }
                          />
                        </MarginField>
                      )}
                      <MarginField
                          label={t("Margin top & bottom", "Rand oben & unten")}
                          value={`${layout.padding ?? MARGIN_TOP_BOTTOM_DEFAULT} px`}
                          resetLabel={t("Reset top and bottom margin", "Rand oben und unten zurücksetzen")}
                          changed={
                            layout.padding !== undefined &&
                            layout.padding !== MARGIN_TOP_BOTTOM_DEFAULT
                          }
                          onReset={() => layoutChange(module.id, { padding: undefined })}
                        >
                          <input
                            type="range"
                            min={0}
                            max={160}
                            step={4}
                            value={layout.padding ?? MARGIN_TOP_BOTTOM_DEFAULT}
                            onChange={(e) =>
                              layoutChange(module.id, {
                                padding: Number(e.target.value),
                              })
                            }
                          />
                        </MarginField>
                      {module?.kind === "pair" && showStagger ? (
                      <div className="stagger-control">
                        <RangeField label={t("Offset", "Versatz")} value={staggerValue}>
                          <input
                            type="range"
                            min={-100}
                            max={100}
                            step={5}
                            value={staggerValue}
                            onChange={(e) =>
                              module &&
                              layoutChange(module.id, {
                                stagger: Number(e.target.value),
                              })
                            }
                            onDoubleClick={() =>
                              module && layoutChange(module.id, { stagger: 0 })
                            }
                          />
                        </RangeField>
                        <div className="stagger-scale">
                          <span>{t("Left lower", "Links tiefer")}</span>
                          <button
                            type="button"
                            onClick={() =>
                              module && layoutChange(module.id, { stagger: 0 })
                            }
                          >
                            {t("Centre", "Mitte")}
                          </button>
                          <span>{t("Right lower", "Rechts tiefer")}</span>
                        </div>
                      </div>
                    ) : null}
                    </section>
                  )}
                  {!isEditionJourney(j.slug) && (
                    <section className="inspector-design-block">
                      <h3 className="inspector-group-title">{t("Surface", "Fläche")}</h3>
                      {!isEditionJourney(j.slug) && (
                          <>
                            <Field label={t("Design world", "Gestaltungswelt")}>
                              <select
                                value={module.layout?.edition || "inherit"}
                                onChange={(e) =>
                                  layoutChange(module.id, {
                                    edition: e.target.value as Layout["edition"],
                                  })
                                }
                              >
                                <option value="inherit">
                                  {t(
                                    "Like the story",
                                    "Wie die Geschichte",
                                  )}
                                </option>
                                <option value="quiet-atlas">{t("First Light")}</option>
                                <option value="after-hours">{t("Last Light")}</option>
                              </select>
                            </Field>
                            {module.layout?.edition &&
                              module.layout.edition !== "inherit" && (
                                <label className="check-field">
                                  <input
                                    type="checkbox"
                                    checked={!!module.layout.edition_fill}
                                    onChange={(e) =>
                                      layoutChange(module.id, {
                                        edition_fill: e.target.checked || undefined,
                                      })
                                    }
                                  />
                                  {t("Fill whole section", "Ganze Fläche einfärben")}
                                </label>
                              )}
                          </>
                        )}
                    </section>
                  )}
                  </div>
  );
}
