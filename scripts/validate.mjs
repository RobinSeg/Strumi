import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const failures = [];
const pass = (name) => console.log(`PASS  ${name}`);
const fail = (name, reason) => { failures.push(name); console.error(`FAIL  ${name}: ${reason}`); };
const read = (file) => fs.readFileSync(path.join(root, file), "utf8");

for (const file of [
  "index.html", "app/index.html", "manifest.webmanifest", "sw.js",
  "supabase-config.js", "supabase/schema.sql", "supabase/migrations/20261216000100_atomic_song_sync.sql", "playwright.config.js", "tests/app.spec.js",
  "icons/icon-192.png", "icons/icon-512.png"
]) {
  if (fs.existsSync(path.join(root, file))) pass(`required file: ${file}`);
  else fail(`required file: ${file}`, "file is missing");
}

for (const file of ["index.html", "app/index.html"]) {
  const html = read(file);
  const inlineScripts = [...html.matchAll(/<script\b(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi)];
  if (!inlineScripts.length) fail(`inline JavaScript: ${file}`, "no inline script found");
  for (let i = 0; i < inlineScripts.length; i++) {
    try { new Function(inlineScripts[i][1]); pass(`JavaScript syntax: ${file} script ${i + 1}`); }
    catch (error) { fail(`JavaScript syntax: ${file} script ${i + 1}`, error.message); }
  }
}

let manifest;
try {
  manifest = JSON.parse(read("manifest.webmanifest"));
  pass("manifest JSON");
} catch (error) {
  fail("manifest JSON", error.message);
}
if (manifest) {
  if (manifest.start_url?.startsWith(manifest.scope)) pass("manifest start_url is inside scope");
  else fail("manifest scope", "start_url is outside scope");
  for (const icon of manifest.icons || []) {
    if (fs.existsSync(path.join(root, icon.src))) pass(`manifest icon: ${icon.src}`);
    else fail(`manifest icon: ${icon.src}`, "icon file is missing");
  }
}

const app = read("app/index.html");
const worker = read("sw.js");
const schema = read("supabase/schema.sql");
const config = read("supabase-config.js");
const mergeFunction = read("supabase/functions/merge-account-data/index.ts");
const migration = read("supabase/migrations/20261216000100_atomic_song_sync.sql");
const gitignore = read(".gitignore");
for (const [name, ok] of [
  ["mobile viewport", app.includes("viewport-fit=cover")],
  ["password recovery handler", app.includes('event==="PASSWORD_RECOVERY"') && app.includes("authUpdatePassword")],
  ["removed cloud media cleanup", app.includes("deletedStoragePaths")],
  ["per-user local database", app.includes('"repertoire-guitare-"+authUser.id')],
  ["PWA service worker registration", app.includes('navigator.serviceWorker.register("../sw.js")')],
  ["service worker precaches app shell", worker.includes('"./app/"')],
  ["private media bucket", schema.includes("values ('song-media', 'song-media', false)")],
  ["row-level security enabled", schema.includes("enable row level security")],
  ["account merge Edge Function verifies both sessions", read("supabase/functions/merge-account-data/index.ts").includes("admin.auth.getUser(sourceToken)") && read("supabase/functions/merge-account-data/index.ts").includes("admin.auth.getUser(targetToken)")],
  ["account merge preserves source data", read("supabase/functions/merge-account-data/index.ts").includes("Les lignes et les fichiers du compte source sont conservés")],
  ["private merge journal", schema.includes("create table if not exists public.account_merge_items") && schema.includes("revoke all on table public.account_merge_items from anon, authenticated")],
  ["merge preview and explicit confirmation UI", app.includes("previewAccountMerge()") && app.includes("confirmAccountMerge()")],
  ["merge requires verified source and target sessions", mergeFunction.includes("admin.auth.getUser(sourceToken)") && mergeFunction.includes("admin.auth.getUser(targetToken)")],
  ["merge requires matching confirmed emails", mergeFunction.includes("targetEmail !== sourceEmail") && mergeFunction.includes("source.email_confirmed_at")],
  ["merge preserves source account data", mergeFunction.includes("Les lignes et les fichiers du compte source sont conservés")],
  ["public-only Supabase key configuration", config.includes("STRUMI_SUPABASE_ANON_KEY") && !/service_role\\s*=\\s*["'][^"']+["']/i.test(config)],
  ["atomic compare-and-save SQL function", schema.includes("save_song_if_unchanged") && migration.includes("save_song_if_unchanged")],
  ["SQL function dollar quotes are complete", schema.includes("as $") && schema.includes("$;") && migration.includes("as $") && migration.includes("$;")],
  ["direct client song writes are revoked", schema.includes("revoke insert, update on table public.songs from public, anon, authenticated") && migration.includes("revoke insert, update on table public.songs from public, anon, authenticated") && migration.includes("security definer") && migration.includes("set search_path = ''") && migration.includes("p_data->>'id' is distinct from p_id")],
  ["client uses atomic cloud writes", app.includes('rpc("save_song_if_unchanged"') && app.includes("syncConflict")],
  ["cloud song pagination", app.includes(".range(offset,offset+999)")],
  ["versioned media uploads", app.includes("tab-image-"+'"+uid()') && app.includes('media-"+uid()')],
  ["blocked local database deletion is reported", app.includes('request.onblocked=()=>reject(new Error("La base locale est encore utilisée') && app.includes("strumi-pending-local-delete")],
  ["external links are restricted to HTTP(S)", app.includes("function safeHttpUrl(value)") && app.includes("url.protocol===\"http:\"||url.protocol===\"https:\"")],
  ["song identifiers are not interpolated into inline JavaScript", app.includes('data-song-id="${esc(s.id)}"') && !app.includes('onclick="pick(\'${s.id}\')') && app.includes('onclick="editCurrentSong()"')],
  ["conflicts offer explicit local or cloud comparison and resolution", app.includes("resolveSongConflict(choice)") && app.includes("renderConflictVersion") && app.includes("Version locale") && app.includes("Version cloud") && app.includes("Cet appareil") && app.includes("Autre appareil") && app.includes("Garder ma version") && app.includes("Utiliser la version cloud") && app.includes("Conflit à résoudre")],
  ["local secret files are ignored", gitignore.includes(".env") && gitignore.includes("supabase/.temp/")],
  ["personal media upload UI is absent and YouTube search remains covered", !app.includes('id="mf"') && read("tests/app.spec.js").includes("personal media uploads are absent and YouTube search remains available")],
  ["Playwright covers cloud pagination, conflict resolution and unsafe links", read("tests/app.spec.js").includes("pagination loads every cloud song") && read("tests/app.spec.js").includes("concurrent cloud edit is detected") && read("tests/app.spec.js").includes("imported external links cannot execute script URLs") && read("tests/app.spec.js").includes("explicitly choose the cloud version")]
]) {
  if (ok) pass(name); else fail(name, "expected implementation marker is missing");
}

if (failures.length) {
  console.error("\n" + failures.length + " validation check(s) failed.");
  process.exitCode = 1;
} else {
  console.log("\nAll static validation checks passed.");
}
