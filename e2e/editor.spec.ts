import { deflateSync } from "node:zlib";
import { expect, test, type APIRequestContext, type Page } from "@playwright/test";
import { E2E_PASSWORD } from "./editor.config";

/** A small solid PNG (no image library needed): the backend accepts it like any photograph. */
function png(width: number, height: number, rgb: [number, number, number]): Buffer {
  const crcTable = Array.from({ length: 256 }, (_, n) => {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    return c >>> 0;
  });
  const crc = (buf: Buffer) => {
    let c = 0xffffffff;
    for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  };
  const chunk = (type: string, data: Buffer) => {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length);
    const body = Buffer.concat([Buffer.from(type), data]);
    const sum = Buffer.alloc(4);
    sum.writeUInt32BE(crc(body));
    return Buffer.concat([len, body, sum]);
  };
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header[8] = 8;
  header[9] = 2;
  const row = Buffer.concat([Buffer.from([0]), Buffer.from(Array.from({ length: width }, () => rgb).flat())]);
  const raw = Buffer.concat(Array.from({ length: height }, () => row));
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", header),
    chunk("IDAT", deflateSync(raw)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

async function signIn(request: APIRequestContext) {
  const auth = await (await request.get("/api/auth")).json();
  const login = await request.post("/api/auth/login", {
    data: { password: E2E_PASSWORD },
    headers: { "X-CSRF-Token": auth.csrf_token },
  });
  expect(login.ok()).toBeTruthy();
  return (await login.json()).csrf_token as string;
}

/** The story „Test“ with six photographs (landscape and portrait), made through the API. */
async function makeStory(request: APIRequestContext, csrf: string) {
  const created = await request.post("/api/journeys", {
    data: { title: "Test", start_date: "2026-08-01", end_date: "2026-08-03" },
    headers: { "X-CSRF-Token": csrf },
  });
  expect(created.ok()).toBeTruthy();
  const journey = await created.json();
  const colours: [number, number, number][] = [
    [180, 120, 90], [90, 120, 150], [200, 190, 160], [60, 80, 70], [150, 90, 120], [220, 200, 120],
  ];
  for (const [i, rgb] of colours.entries()) {
    const portrait = i % 3 === 2;
    const upload = await request.post(`/api/journeys/${journey.id}/photos`, {
      headers: { "X-CSRF-Token": csrf },
      multipart: {
        upload_key: `e2e-${i}`,
        file: { name: `test-${i}.png`, mimeType: "image/png", buffer: png(portrait ? 40 : 60, portrait ? 60 : 40, rgb) },
      },
    });
    expect(upload.ok()).toBeTruthy();
  }
  return journey.slug as string;
}

const stage = (page: Page) => page.frameLocator(".modular-studio .preview-frame");

test("the editor: write, vary, move, delete, undo, insert, light table, publish review", async ({ page }) => {
  const csrf = await signIn(page.request);
  const slug = await makeStory(page.request, csrf);
  await page.goto(`/studio/${slug}`);
  await expect(page.locator(".editor-bar")).toBeVisible();

  // Light table: the first photograph became the cover, five wait; two become a module.
  const table = page.locator(".light-table");
  await expect(table).toContainText("5");
  // Frames 1 and 3 are both landscape: together they become one pair (suggestModules).
  await page.locator(".light-table-frame").nth(0).click();
  await page.locator(".light-table-frame").nth(2).click();
  await page.getByRole("button", { name: /Nach gewähltem Modul einfügen|Insert after selected module/ }).click();
  await expect(stage(page).locator(".journal-module")).toHaveCount(1);
  await expect(table).toContainText("3");

  // The light table rests over the bottom of the stage: closed while writing and arranging.
  await page.locator(".light-table-toggle").click();
  // Write the title right on the stage (focused directly: the cover title may sit under the stage's controls).
  const title = stage(page).locator(".journal-cover h1");
  await title.evaluate((el: HTMLElement) => el.focus());
  await page.keyboard.press("ControlOrMeta+A");
  await page.keyboard.type("Sommer am Meer");
  await title.evaluate((el: HTMLElement) => el.blur());
  await expect(page.locator(".editor-title-input")).toHaveValue("Sommer am Meer");

  // Select the module (from the list), switch its variant with →.
  const first = stage(page).locator(".journal-module").first();
  await page.locator(".module-nav-select").first().click();
  await expect(page.locator(".stage-toolbar")).toBeVisible();
  const variantBefore = await page.locator(".stage-variants [role=status]").textContent().catch(() => null);
  if (variantBefore) {
    await page.keyboard.press("ArrowRight");
    await expect(page.locator(".stage-variants [role=status]")).not.toHaveText(variantBefore);
  }

  // A text module through the „+“ between modules: bring the module's top edge into the stage,
  // then point at it. Coordinates come from the stage itself (the preview is drawn scaled).
  await first.evaluate((el: HTMLElement) => {
    const win = el.ownerDocument.defaultView!;
    win.scrollTo({ top: el.getBoundingClientRect().top + win.scrollY - 160, behavior: "instant" as ScrollBehavior });
  });
  const edge = await page.evaluate(() => {
    const frame = document.querySelector<HTMLIFrameElement>(".modular-studio .preview-frame")!;
    const r = frame.getBoundingClientRect();
    const scale = r.width / frame.offsetWidth;
    const m = frame.contentDocument!.querySelector(".journal-content .journal-module")!.getBoundingClientRect();
    return { x: r.left + (m.left + m.width / 2) * scale, y: r.top + m.top * scale };
  });
  await page.mouse.move(edge.x, edge.y - 30);
  await page.mouse.move(edge.x, edge.y + 1, { steps: 6 });
  await page.locator(".stage-insert button").click();
  await page.locator(".mp-card").filter({ hasText: /^Text|Text$/ }).first().click();
  await expect(stage(page).locator(".journal-module")).toHaveCount(2);

  // Move it up with ⌥↑, then delete it and bring it back with „Rückgängig“.
  await page.keyboard.press("Alt+ArrowUp");
  await expect(stage(page).locator(".journal-module").first()).toHaveClass(/module-text/);
  await page.keyboard.press("Backspace");
  await expect(stage(page).locator(".journal-module")).toHaveCount(1);
  await page.locator(".wander-toast-action, [data-sonner-toast] button").first().click();
  await expect(stage(page).locator(".journal-module")).toHaveCount(2);
  // ⌘Z and ⇧⌘Z walk the same history.
  await page.keyboard.press("ControlOrMeta+Z");
  await expect(stage(page).locator(".journal-module")).toHaveCount(1);
  await page.keyboard.press("ControlOrMeta+Shift+Z");
  await expect(stage(page).locator(".journal-module")).toHaveCount(2);

  // Drag a photograph from the light table between the modules: a new single image.
  await page.locator(".light-table-toggle").click();
  const source = await page.locator(".light-table-frame").first().boundingBox();
  const drop = await page.evaluate(() => {
    const frame = document.querySelector<HTMLIFrameElement>(".modular-studio .preview-frame")!;
    const r = frame.getBoundingClientRect();
    const scale = r.width / frame.offsetWidth;
    const modules = frame.contentDocument!.querySelectorAll(".journal-content > .journal-module");
    const m = modules[0].getBoundingClientRect();
    return { x: r.left + (m.left + m.width / 2) * scale, y: r.top + m.top * scale };
  });
  await page.mouse.move(source!.x + source!.width / 2, source!.y + source!.height / 2);
  await page.mouse.down();
  await page.mouse.move(source!.x + 40, source!.y - 40, { steps: 5 });
  await page.mouse.move(drop.x, drop.y + 1, { steps: 10 });
  await page.mouse.up();
  await expect(stage(page).locator(".journal-module")).toHaveCount(3);
  await expect(table).toContainText("2");

  // Saved without blocking, then the review before publishing shows its checks.
  await expect(page.locator(".editor-identity [role=status]")).toHaveText(/Gespeichert|Saved/, { timeout: 20_000 });
  await page.locator(".editor-publish").click();
  await expect(page.locator(".publish-checks li")).toHaveCount(4);
  await expect(page.locator(".publish-checks")).toContainText(/Titel gesetzt|Title set/);
  await page.getByRole("button", { name: /Abbrechen|Cancel/ }).click();
});
