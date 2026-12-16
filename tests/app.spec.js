const { test, expect } = require("@playwright/test");

const AUTH_STUB = `
(() => {
  const user = { id: "playwright-user", email: "playwright@example.test" };
  const makeSession = () => ({ access_token: "playwright-token", user });
  const listeners = [];
  let session = window.__STRUMI_TEST_AUTH__ === false ? null : makeSession();

  function queryBuilder() {
    const builder = {
      select() { return builder; },
      eq() { return builder; },
      maybeSingle() { return Promise.resolve({ data: null, error: null }); },
      single() { return Promise.resolve({ data: { updated_at: new Date().toISOString() }, error: null }); },
      then(resolve, reject) { return Promise.resolve({ data: [], error: null }).then(resolve, reject); }
    };
    return builder;
  }

  window.supabase = {
    createClient() {
      return {
        auth: {
          async getSession() { return { data: { session }, error: null }; },
          onAuthStateChange(callback) {
            listeners.push(callback);
            return { data: { subscription: { unsubscribe() {} } } };
          },
          async signInWithPassword() {
            session = makeSession();
            listeners.forEach(callback => callback("SIGNED_IN", session));
            return { data: { session, user }, error: null };
          },
          async signUp() { return { data: { session, user }, error: null }; },
          async signOut() {
            session = null;
            listeners.forEach(callback => callback("SIGNED_OUT", null));
            return { error: null };
          },
          async getUserIdentities() {
            return { data: { identities: [{ provider: "email" }] }, error: null };
          },
          async updateUser() { return { error: null }; }
        },
        from() {
          return {
            select() { return queryBuilder(); },
            upsert() { return queryBuilder(); },
            delete() { return { eq: async () => ({ error: null }) }; }
          };
        },
        storage: {
          from() {
            return {
              async upload() { return { error: null }; },
              async download() { return { data: null, error: null }; },
              async remove() { return { error: null }; }
            };
          }
        },
        functions: { async invoke() { return { data: { ok: true }, error: null }; } }
      };
    }
  };
})();
`;

test.beforeEach(async ({ page }) => {
  await page.route("https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2", route =>
    route.fulfill({ status: 200, contentType: "text/javascript", body: AUTH_STUB })
  );
  await page.route("**/supabase-config.js", route =>
    route.fulfill({ status: 200, contentType: "text/javascript", body: 'window.STRUMI_SUPABASE_URL = "https://playwright.supabase.co"; window.STRUMI_SUPABASE_ANON_KEY = "playwright-anon-key";' })
  );
  await page.route("https://itunes.apple.com/**", route =>
    route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ results: [] }) })
  );
});

async function openApp(page, { authenticated = true } = {}) {
  await page.addInitScript(value => { window.__STRUMI_TEST_AUTH__ = value; }, authenticated);
  await page.goto("/app/");
  if (authenticated) {
    await expect(page.locator("#authDlg")).toBeHidden();
    await expect(page.locator("#list")).toBeVisible();
  } else {
    await expect(page.locator("#authDlg")).toBeVisible();
    await expect(page.locator("body")).toHaveClass(/auth-required/);
    await expect(page.locator(".app")).toHaveCSS("visibility", "hidden");
  }
}

async function addSong(page, { title, artist = "Test Artist", genre = "Rock", tags = "test" }) {
  await page.locator("#addSongBtn").click();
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

test("requires authentication before showing the repertoire", async ({ page }) => {
  await openApp(page, { authenticated: false });
  await expect(page.getByRole("heading", { name: "Bienvenue sur Strumi" })).toBeVisible();
  await expect(page.locator("#menuBtn")).toBeHidden();
  await expect(page.locator("#addSongBtn")).not.toBeVisible();
});

test("signs in and then opens the repertoire", async ({ page }) => {
  await openApp(page, { authenticated: false });
  await page.locator("#authEmail").fill("playwright@example.test");
  await page.locator("#authPassword").fill("test-password");
  await page.getByRole("button", { name: "Se connecter" }).click();
  await expect(page.locator("#authDlg")).toBeHidden();
  await expect(page.locator("#list")).toBeVisible();
  await expect(page.locator("#menuBtn")).toBeVisible();
});

test("creates a song, saves its tablature and restores it after reload", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name === "chromium-mobile", "The mobile view intentionally opens the detail pane after creation.");
  await openApp(page);
  await addSong(page, { title: "Test Song" });
  await page.locator("#tabtxt").fill("e|--0--\\nB|--1--");
  await page.waitForTimeout(600);
  await page.reload();
  await page.locator(".song").filter({ hasText: "Test Song" }).click();
  await expect(page.locator("#tabtxt")).toHaveValue("e|--0--\\nB|--1--");
  await expect(page.locator(".song").filter({ hasText: "Test Song" })).toBeVisible();
});

test("search filters the repertoire", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name === "chromium-mobile", "Search is tested in the desktop list view; mobile list/detail switching has its own test.");
  await openApp(page);
  await addSong(page, { title: "Blue Train", genre: "Jazz", tags: "train, fingerstyle" });
  await addSong(page, { title: "Red House", genre: "Blues", tags: "classic" });
  await page.locator("#q").fill("Train");
  await expect(page.locator(".song")).toHaveCount(1);
  await expect(page.locator(".song").first()).toContainText("Blue Train");
});

test("exports a JSON backup", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name === "chromium-mobile", "Backup export is tested in the desktop list view.");
  await openApp(page);
  await addSong(page, { title: "Backup Song" });
  await page.getByRole("button", { name: "Sauvegarde" }).click();
  await page.getByRole("button", { name: "Exporter" }).click();
  const raw = await page.locator("#bkt").inputValue();
  const backup = JSON.parse(raw);
  expect(backup).toHaveLength(1);
  expect(backup[0].title).toBe("Backup Song");
});

test("opens the navigation drawer and the settings page", async ({ page }) => {
  await openApp(page);
  await page.getByRole("button", { name: "Ouvrir le menu" }).click();
  await expect(page.locator("#sideMenu")).toHaveClass(/open/);
  await page.getByRole("button", { name: /Paramètres/ }).click();
  await expect(page.locator("#accountSettingsPage")).toBeVisible();
  await expect(page.locator(".app")).toBeHidden();
  await expect(page.locator("#identitySettings summary")).toContainText("Méthodes de connexion");
  await expect(page.locator("#accountMergeSettings summary")).toContainText("Récupérer une ancienne bibliothèque");
  await expect(page.locator("#authSignOut")).toBeVisible();
  await expect(page.locator("#deleteAccountBtn")).toBeVisible();
});

test("mobile layout switches between repertoire and song details", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openApp(page);
  await addSong(page, { title: "Mobile Song" });
  await page.locator("button.back").click();
  await expect(page.locator("#left")).toBeVisible();
  await page.locator(".song").filter({ hasText: "Mobile Song" }).click();
  await expect(page.locator("body")).toHaveClass(/det/);
  await expect.poll(async () => {
    const bounds = await page.locator("#left").boundingBox();
    return bounds ? bounds.x + bounds.width : Number.POSITIVE_INFINITY;
  }).toBeLessThanOrEqual(1);
  await expect(page.locator("#right")).toBeVisible();
});

test("requires the exact confirmation phrase before enabling account deletion", async ({ page }) => {
  await openApp(page);
  await page.locator("#menuBtn").click();
  await page.getByRole("button", { name: /Paramètres/ }).click();
  await page.locator("#deleteAccountBtn").click();
  await expect(page.locator("#deleteAccountDlg")).toBeVisible();
  await expect(page.locator("#confirmDeleteAccountBtn")).toBeDisabled();
  await page.locator("#deleteAccountPhrase").fill("Supprimer mon compte ");
  await expect(page.locator("#confirmDeleteAccountBtn")).toBeDisabled();
  await page.locator("#deleteAccountPhrase").fill("Supprimer mon compte");
  await expect(page.locator("#confirmDeleteAccountBtn")).toBeEnabled();
  await page.locator("#deleteAccountDlg button").filter({ hasText: "Annuler" }).click();
});
