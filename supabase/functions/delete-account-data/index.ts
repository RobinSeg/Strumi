import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });
const fail = (message: string, status = 400) => json({ error: message }, status);
const CONFIRMATION = "Supprimer mon compte";

async function listAllUserFiles(storage: any, path: string): Promise<string[]> {
  const files: string[] = [];
  for (let offset = 0; ; offset += 1000) {
    const { data, error } = await storage.from("song-media").list(path, { limit: 1000, offset });
    if (error) throw error;
    const entries = data || [];
    for (const entry of entries) {
      const childPath = path ? path + "/" + entry.name : entry.name;
      if (entry.id == null) files.push(...await listAllUserFiles(storage, childPath));
      else files.push(childPath);
    }
    if (entries.length < 1000) break;
  }
  return files;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return fail("Méthode non autorisée.", 405);

  const authHeader = req.headers.get("Authorization") || "";
  const accessToken = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : "";
  if (!accessToken) return fail("Session manquante. Reconnecte-toi puis réessaie.", 401);

  let body: { confirmation?: string };
  try { body = await req.json(); } catch { return fail("Corps JSON invalide."); }
  if (body.confirmation !== CONFIRMATION) return fail("La phrase de confirmation est incorrecte.", 400);

  const url = Deno.env.get("SUPABASE_URL");
  const secretKeysRaw = Deno.env.get("SUPABASE_SECRET_KEYS");
  let secretKey: string | undefined;
  try { secretKey = secretKeysRaw ? JSON.parse(secretKeysRaw).default : undefined; }
  catch { return fail("Configuration des clés serveur invalide.", 500); }
  if (!url || !secretKey) return fail("Configuration serveur incomplète.", 500);

  const admin = createClient(url, secretKey, { auth: { autoRefreshToken: false, persistSession: false } });
  const { data: authData, error: authError } = await admin.auth.getUser(accessToken);
  if (authError || !authData.user) return fail("Session invalide ou expirée. Reconnecte-toi.", 401);
  const userId = authData.user.id;

  try {
    // Remove every object under this user's private Storage folder, including orphaned media.
    const paths = await listAllUserFiles(admin.storage, userId);
    for (let i = 0; i < paths.length; i += 1000) {
      const { error } = await admin.storage.from("song-media").remove(paths.slice(i, i + 1000));
      if (error) throw error;
    }

    const { error: songsError } = await admin.from("songs").delete().eq("user_id", userId);
    if (songsError) throw songsError;

    const { error: journalError } = await admin.from("account_merge_items")
      .delete()
      .or("source_user_id.eq." + userId + ",target_user_id.eq." + userId);
    if (journalError) throw journalError;

    // Delete Auth last so a failed earlier step can be retried by the still-authenticated user.
    const { error: deleteUserError } = await admin.auth.admin.deleteUser(userId);
    if (deleteUserError) throw deleteUserError;

    return json({ ok: true, deleted: true, message: "Compte, morceaux et fichiers média supprimés." });
  } catch (error) {
    console.error("delete-account-data:", error);
    return fail(error instanceof Error ? error.message : "Suppression interrompue. Réessaie après vérification.", 500);
  }
});
