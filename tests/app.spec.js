const { test, expect } = require("@playwright/test");

const AUTH_STUB = `
(() => {
  const user = { id: "playwright-user", email: "playwright@example.test" };
  const makeSession = () => ({ access_token: "playwright-token", user });
  const listeners = [];
  let session = window.__STRUMI_TEST_AUTH__ === false ? null : makeSession();

  window.__STRUMI_SELECT_RANGES__ = [];
  window.__STRUMI_RPC_CALLS__ = [];
  window.__STRUMI_UPLOADS__ = [];
  function queryBuilder() {
    let rangeStart = 0;
    let rangeEnd = 999;
    let selectedId = null;
    const builder = {
      select() { return builder; },
      eq(column, value) { if (column === "id") selectedId = value; return builder; },
      order() { return builder; },
      range(from, to) {
        rangeStart = from;
        rangeEnd = to;
        window.__STRUMI_SELECT_RANGES__.push([from, to]);
        return builder;
      },
      maybeSingle() {
        const remote = window.__STRUMI_TEST_REMOTE_ROW__;
        const data = remote ? { ...remote, id: selectedId, data: { ...(remote.data || {}), id: selectedId } } : null;
        return Promise.resolve({ data, error: null });
      },
      single() { return Promise.resolve({ data: { updated_at: new Date().toISOString() }, error: null }); },
      then(resolve, reject) {
        const rows = window.__STRUMI_TEST_ROWS__ || [];
        return Promise.resolve({ data: rows.slice(rangeStart, rangeEnd + 1), error: null }).then(resolve, reject);
      }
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
              async upload(path, blob) { window.__STRUMI_UPLOADS__.push({ path, type: blob?.type }); return { error: null }; },
              async download() { return { data: null, error: null }; },
              async remove() { return { error: null }; }
            };
          }
        },
        rpc: async (name, args) => {
          window.__STRUMI_RPC_CALLS__.push({ name, args });
          let configured = window.__STRUMI_TEST_RPC_RESULT__;
          if (Array.isArray(configured)) configured = configured.shift();
          return { data: configured || [{ saved: true, updated_at: new Date().toISOString() }], error: null };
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
  await openApp(page);
  await addSong(page, { title: "Blue Train", genre: "Jazz", tags: "train, fingerstyle" });
  if ((page.viewportSize()?.width || 1280) <= 760) await page.locator("button.back").click();
  await addSong(page, { title: "Red House", genre: "Blues", tags: "classic" });
  if ((page.viewportSize()?.width || 1280) <= 760) await page.locator("button.back").click();
  await page.locator("#q").fill("Train");
  await expect(page.locator(".song")).toHaveCount(1);
  await expect(page.locator(".song").first()).toContainText("Blue Train");
});

test("exports a JSON backup", async ({ page }, testInfo) => {
  await openApp(page);
  await addSong(page, { title: "Backup Song" });
  if ((page.viewportSize()?.width || 1280) <= 760) await page.locator("button.back").click();
  await page.getByRole("button", { name: "Sauvegarde" }).click();
  await page.getByRole("button", { name: "Exporter" }).click();
  const raw = await page.locator("#bkt").inputValue();
  const backup = JSON.parse(raw);
  expect(backup).toHaveLength(1);
  expect(backup[0].title).toBe("Backup Song");
});

test("opens the navigation drawer and the settings page", async ({ page }) => {
  await openApp(page);
  await page.locator("#menuBtn").click();
  await expect(page.locator("#sideMenu")).toHaveClass(/open/);
  await page.getByRole("button", { name: /Paramètres/ }).click();
  await expect(page.locator("#accountSettingsPage")).toBeVisible();
  await expect(page.locator(".app")).toBeHidden();
  await expect(page.locator("#identitySettings summary")).toContainText("Méthodes de connexion");
  await expect(page.locator("#accountMergeSettings summary")).toContainText("Récupérer une ancienne bibliothèque");
  await expect(page.locator("#authSignOut")).toHaveCount(0);
  await expect(page.locator("#deleteAccountBtn")).toBeVisible();
  await page.getByRole("button", { name: "Ouvrir le menu du compte" }).click();
  await expect(page.locator("#accountMenu")).toBeVisible();
  await expect(page.locator("#accountMenu")).toContainText("Gérer le compte");
  await expect(page.locator("#accountMenu")).toContainText("Changer de compte");
  await expect(page.locator("#accountMenu")).toContainText("Se déconnecter");
});

test("returns to the landing page from the navigation drawer", async ({ page }) => {
  await openApp(page);
  await page.locator("#menuBtn").click();
  const landingLink = page.getByRole("link", { name: /Site d'accueil/ });
  await expect(landingLink).toHaveAttribute("href", "../");
  await landingLink.click();
  await expect(page).toHaveURL(/\\/$/);
  await expect(page.getByRole("heading", { name: /Tous les morceaux que tu as appris/ })).toBeVisible();
  await expect(page.getByRole("button", { name: "Installer l'application" }).first()).toBeVisible();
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


test("pagination loads every cloud song beyond the default Supabase row limit", async ({ page }) => {
  const rows = Array.from({ length: 1001 }, (_, index) => ({
    id: "cloud-song-" + index,
    data: { id: "cloud-song-" + index, title: "Cloud Song " + index, artist: "Test", genre: "Rock", tags: [], media: [] },
    updated_at: new Date(1700000000000 + index).toISOString()
  }));
  await page.addInitScript(value => { window.__STRUMI_TEST_ROWS__ = value; }, rows);
  await openApp(page);
  await expect(page.locator("#count")).toContainText("1001 / 1001");
  const ranges = await page.evaluate(() => window.__STRUMI_SELECT_RANGES__);
  expect(ranges).toContainEqual([0, 999]);
  expect(ranges).toContainEqual([1000, 1999]);
});

test("a concurrent cloud edit is detected without overwriting the remote version", async ({ page }) => {
  await page.addInitScript(() => {
    window.__STRUMI_TEST_RPC_RESULT__ = [{ saved: false, updated_at: null }];
    window.__STRUMI_TEST_REMOTE_ROW__ = {
      data: { id: "remote-version", title: "Remote Version", artist: "Test", genre: "Rock", tags: [], media: [] },
      updated_at: "2026-12-16T02:00:00.000Z"
    };
  });
  await openApp(page);
  await addSong(page, { title: "Local Conflict Copy" });
  if ((page.viewportSize()?.width || 1280) > 760) {
    await page.locator(".song").filter({ hasText: "Local Conflict Copy" }).click();
  }
  await expect(page.locator("#right")).toContainText("Conflit de synchronisation");
  await expect(page.locator("#right")).toContainText("Version locale");
  await expect(page.locator("#right")).toContainText("Cet appareil");
  await expect(page.locator("#right")).toContainText("Version cloud");
  await expect(page.locator("#right")).toContainText("Autre appareil");
  await expect(page.locator("#right")).toContainText("Local Conflict Copy");
  await expect(page.locator("#right")).toContainText("Remote Version");
  await expect(page.locator("#right")).toContainText("différent");
  await expect(page.getByRole("button", { name: "Garder ma version" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Utiliser la version cloud" })).toBeVisible();
  await expect(page.locator(".song").filter({ hasText: "Local Conflict Copy" })).toContainText("Conflit à résoudre");
  await page.getByRole("button", { name: "Garder ma version" }).click();
  await expect(page.locator("#right")).toContainText("Version locale choisie");
  const calls = await page.evaluate(() => window.__STRUMI_RPC_CALLS__);
  expect(calls.filter(call => call.name === "save_song_if_unchanged")).toHaveLength(2);
  expect(calls[1].args.p_expected_updated_at).toBe("2026-12-16T02:00:00.000Z");
});


test("imported external links cannot execute script URLs", async ({ page }) => {
  await openApp(page);
  await page.locator("#left").getByRole("button", { name: "Sauvegarde" }).click();
  await page.locator("#bkt").fill(JSON.stringify([{
    id: '"><img src=x onerror=alert(1)>',
    title: "Unsafe Link Song",
    artist: "Test",
    genre: "Rock",
    tags: [],
    tabMode: "url",
    tabUrl: "javascript:alert(document.domain)",
    media: [{ kind: "Lien", name: "Unsafe", url: "javascript:alert(document.domain)" }]
  }]));
  await page.getByRole("button", { name: "Importer" }).click();
  await expect(page.locator("#bkm")).toContainText("importé");
  await page.locator("#bk").evaluate(dialog => dialog.close());
  await page.locator(".song").filter({ hasText: "Unsafe Link Song" }).click();
  await expect(page.locator("#right")).toContainText("seuls les liens HTTP(S) sont autorisés");
  await expect(page.locator('#right a[href^="javascript:"]')).toHaveCount(0);
  await expect(page.locator("#right iframe")).toHaveCount(0);
  await expect(page.locator(".song").filter({ hasText: "Unsafe Link Song" })).not.toHaveAttribute("onclick", /./);
});


test("a user can explicitly choose the cloud version after a sync conflict", async ({ page }) => {
  await page.addInitScript(() => {
    window.__STRUMI_TEST_RPC_RESULT__ = [{ saved: false, updated_at: null }];
    window.__STRUMI_TEST_REMOTE_ROW__ = {
      data: { title: "Remote Version", artist: "Cloud Artist", genre: "Jazz", tags: [], media: [] },
      updated_at: "2026-12-16T02:10:00.000Z"
    };
  });
  await openApp(page);
  await addSong(page, { title: "Local Draft" });
  if ((page.viewportSize()?.width || 1280) > 760) {
    await page.locator(".song").filter({ hasText: "Local Draft" }).click();
  }
  await expect(page.getByRole("button", { name: "Utiliser la version cloud" })).toBeVisible();
  await page.getByRole("button", { name: "Utiliser la version cloud" }).click();
  await expect(page.locator("#right")).toContainText("Remote Version");
  await expect(page.locator(".song").filter({ hasText: "Remote Version" })).toBeVisible();
  await expect(page.locator(".song").filter({ hasText: "Local Draft" })).toHaveCount(0);
});


test("personal media uploads are absent and YouTube search remains available", async ({ page }) => {
  await openApp(page);
  await addSong(page, { title: "YouTube Search Song", artist: "Test Artist" });
  if ((page.viewportSize()?.width || 1280) > 760) {
    await page.locator(".song").filter({ hasText: "YouTube Search Song" }).click();
  }
  await expect(page.locator("#mf")).toHaveCount(0);
  await expect(page.locator('#right a[href^="https://www.youtube.com/results?search_query="]')).toBeVisible();
  await expect(page.locator('#right a[href^="https://music.youtube.com/search?q="]')).toBeVisible();
});


test("startup retries pending local deletion before reopening a deleted account library", async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("strumi-pending-local-delete", "playwright-user");
  });
  await page.goto("/app/");
  await expect(page.locator("#authDlg")).toBeVisible();
  await expect(page.locator("body")).toHaveClass(/auth-required/);
  const state = await page.evaluate(async () => ({
    marker: localStorage.getItem("strumi-pending-local-delete"),
    databases: await indexedDB.databases()
  }));
  expect(state.marker).toBeNull();
  expect(state.databases.some(database => database.name === "repertoire-guitare-playwright-user")).toBeFalsy();
});
