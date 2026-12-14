const { test, expect } = require("@playwright/test");

test.beforeEach(async ({ page }) => {
  await page.route("https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2", route =>
    route.fulfill({ status: 200, contentType: "text/javascript", body: "" })
  );
  await page.route("https://itunes.apple.com/**", route =>
    route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ results: [] }) })
  );
  await page.goto("/app/");
  await expect(page.locator("#list")).toBeVisible();
});

async function addSong(page, { title, artist = "Test Artist", genre = "Rock", tags = "test" }) {
  await page.locator("#left .head button").click();
  await page.locator("#f_t").fill(title);
  await page.locator("#f_a").fill(artist);
  await page.locator("#f_g").fill(genre);
  await page.locator("#f_tags").fill(tags);
  await page.getByRole("button", { name: "Enregistrer" }).click();
  if ((page.viewportSize()?.width || 1280) <= 760) {
    await expect(page.locator("#right")).toContainText(title);
  } else {
    await expect(page.locator(".song").filter({ hasText: title })).toBeVisible();
  }
}

test("creates a song, saves its tablature and restores it after reload", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name === "chromium-mobile", "The mobile view intentionally opens the detail pane after creation.");
  await addSong(page, { title: "Test Song" });
  await page.locator("#tabtxt").fill("e|--0--\nB|--1--");
  await page.waitForTimeout(600);
  await page.reload();
  await page.locator(".song").filter({ hasText: "Test Song" }).click();
  await expect(page.locator("#tabtxt")).toHaveValue("e|--0--\nB|--1--");
  await expect(page.locator(".song").filter({ hasText: "Test Song" })).toBeVisible();
});

test("search filters the repertoire", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name === "chromium-mobile", "Search is tested in the desktop list view; mobile list/detail switching has its own test.");
  await addSong(page, { title: "Blue Train", genre: "Jazz", tags: "train, fingerstyle" });
  await addSong(page, { title: "Red House", genre: "Blues", tags: "classic" });
  await page.locator("#q").fill("Train");
  await expect(page.locator(".song")).toHaveCount(1);
  await expect(page.locator(".song").first()).toContainText("Blue Train");
});

test("exports a JSON backup", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name === "chromium-mobile", "Backup export is tested in the desktop list view.");
  await addSong(page, { title: "Backup Song" });
  await page.getByRole("button", { name: "Sauvegarde" }).click();
  await page.getByRole("button", { name: "Exporter" }).click();
  const raw = await page.locator("#bkt").inputValue();
  const backup = JSON.parse(raw);
  expect(backup).toHaveLength(1);
  expect(backup[0].title).toBe("Backup Song");
});

test("mobile layout switches between repertoire and song details", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await addSong(page, { title: "Mobile Song" });
  await page.locator("button.back").click();
  await expect(page.locator("#left")).toBeVisible();
  await page.locator(".song").filter({ hasText: "Mobile Song" }).click();
  await expect(page.locator("body")).toHaveClass(/det/);
  await expect(page.locator("#left")).toBeHidden();
  await expect(page.locator("#right")).toBeVisible();
});
