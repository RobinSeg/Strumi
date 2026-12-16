import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

const fail = (message: string, status = 400) => json({ error: message }, status);

async function allRows(client: any, userId: string) {
  const rows: any[] = [];
  for (let from = 0; ; from += 500) {
    const { data, error } = await client
      .from("songs")
      .select("id,user_id,data,updated_at")
      .eq("user_id", userId)
      .order("id")
      .range(from, from + 499);
    if (error) throw error;
    rows.push(...(data || []));
    if (!data || data.length < 500) break;
  }
  return rows;
}

function mediaPaths(data: any): string[] {
  return [
    data?.tabImgPath,
    ...(Array.isArray(data?.media) ? data.media.map((item: any) => item?.storagePath) : []),
  ].filter((path): path is string => typeof path === "string" && path.length > 0);
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return fail("Méthode non autorisée.", 405);

  const url = Deno.env.get("SUPABASE_URL");
  const secretKeysRaw = Deno.env.get("SUPABASE_SECRET_KEYS");
  let secretKey: string | undefined;
  try {
    secretKey = secretKeysRaw ? JSON.parse(secretKeysRaw).default : undefined;
  } catch {
    return fail("Configuration des clés serveur invalide.", 500);
  }
  if (!url || !secretKey) return fail("Configuration serveur incomplète : clé secrète Supabase introuvable.", 500);

  const authHeader = req.headers.get("Authorization") || "";
  const targetToken = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : "";
  if (!targetToken) return fail("Session du compte de destination manquante.", 401);

  let body: { sourceAccessToken?: string; action?: string };
  try { body = await req.json(); } catch { return fail("Corps JSON invalide."); }
  const sourceToken = body.sourceAccessToken;
  const action = body.action || "preview";
  if (typeof sourceToken !== "string" || sourceToken.length < 20) {
    return fail("Session du compte source manquante.", 401);
  }
  if (action !== "preview" && action !== "copy") return fail("Action inconnue.");

  const admin = createClient(url, secretKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  // Verify both sessions independently with Supabase Auth. Gateway JWT verification
  // is disabled because this function uses the new publishable/secret API keys.
  const [{ data: targetResult, error: targetError }, { data: sourceResult, error: sourceError }] =
    await Promise.all([
      admin.auth.getUser(targetToken),
      admin.auth.getUser(sourceToken),
    ]);
  if (targetError || !targetResult.user) return fail("Session de destination invalide ou expirée.", 401);
  if (sourceError || !sourceResult.user) return fail("Session source invalide ou expirée.", 401);

  const target = targetResult.user;
  const source = sourceResult.user;
  if (target.id === source.id) return fail("Les deux sessions appartiennent déjà au même compte.");
  const targetEmail = target.email?.trim().toLowerCase();
  const sourceEmail = source.email?.trim().toLowerCase();
  if (!targetEmail || !sourceEmail || targetEmail !== sourceEmail) {
    return fail("Les deux comptes doivent avoir la même adresse e-mail.");
  }
  if (!target.email_confirmed_at || !source.email_confirmed_at) {
    return fail("Les deux adresses e-mail doivent être confirmées avant la migration.", 403);
  }

  try {
    const [sourceRows, targetRows] = await Promise.all([
      allRows(admin, source.id),
      allRows(admin, target.id),
    ]);
    const targetIds = new Set(targetRows.map((row) => row.id));
    const { data: priorItems, error: itemError } = await admin
      .from("account_merge_items")
      .select("source_song_id,target_song_id,status")
      .eq("source_user_id", source.id)
      .eq("target_user_id", target.id);
    if (itemError) throw itemError;
    const itemMap = new Map((priorItems || []).map((item: any) => [item.source_song_id, item]));

    if (action === "preview") {
      const pending = sourceRows.filter((row) => itemMap.get(row.id)?.status !== "copied");
      return json({
        ok: true,
        action: "preview",
        sourceUserId: source.id,
        targetUserId: target.id,
        email: target.email,
        sourceSongs: sourceRows.length,
        targetSongs: targetRows.length,
        alreadyCopied: sourceRows.length - pending.length,
        toCopy: pending.length,
        idConflicts: pending.filter((row) => targetIds.has(row.id)).length,
        sourceMediaFiles: sourceRows.reduce((n, row) => n + mediaPaths(row.data).length, 0),
        warning: "Aucune donnée n'a été modifiée. Les données source ne seront jamais supprimées par cette fonction.",
      });
    }

    let copied = 0;
    let skipped = 0;
    for (const row of sourceRows) {
      const previous: any = itemMap.get(row.id);
      if (previous?.status === "copied") { skipped++; continue; }

      let targetSongId = previous?.target_song_id as string | undefined;
      if (!targetSongId) {
        targetSongId = targetIds.has(row.id) ? crypto.randomUUID() : row.id;
        const { error: planError } = await admin.from("account_merge_items").upsert({
          source_user_id: source.id,
          target_user_id: target.id,
          source_song_id: row.id,
          target_song_id: targetSongId,
          status: "pending",
          updated_at: new Date().toISOString(),
        }, { onConflict: "source_user_id,target_user_id,source_song_id" });
        if (planError) throw planError;
      }

      const data = structuredClone(row.data || {});
      data.id = targetSongId;
      const uploaded: string[] = [];
      const paths = mediaPaths(data);
      for (const sourcePath of paths) {
        if (!sourcePath.startsWith(source.id + "/")) {
          throw new Error("Un chemin média source ne correspond pas au compte propriétaire. Migration interrompue.");
        }
        const relative = sourcePath.slice(source.id.length + 1);
        const parts = relative.split("/");
        if (parts.length < 2 || parts[0] !== row.id) {
          throw new Error("Un chemin média ne correspond pas au morceau source. Migration interrompue.");
        }
        parts[0] = targetSongId;
        const targetPath = target.id + "/" + parts.join("/");
        const { data: file, error: downloadError } = await admin.storage.from("song-media").download(sourcePath);
        if (downloadError || !file) throw downloadError || new Error("Fichier source introuvable : " + sourcePath);
        const { error: uploadError } = await admin.storage.from("song-media").upload(targetPath, file, {
          upsert: true,
          contentType: file.type || "application/octet-stream",
        });
        if (uploadError) throw uploadError;
        uploaded.push(targetPath);
        if (data.tabImgPath === sourcePath) data.tabImgPath = targetPath;
        if (Array.isArray(data.media)) {
          for (const media of data.media) if (media.storagePath === sourcePath) media.storagePath = targetPath;
        }
      }

      const { error: saveError } = await admin.from("songs").upsert({
        id: targetSongId,
        user_id: target.id,
        data,
        updated_at: new Date().toISOString(),
      }, { onConflict: "id" });
      if (saveError) {
        // Keep uploaded copies for a safe retry; they are overwritten idempotently.
        throw saveError;
      }
      const { error: markError } = await admin.from("account_merge_items").update({
        status: "copied",
        updated_at: new Date().toISOString(),
      }).eq("source_user_id", source.id)
        .eq("target_user_id", target.id)
        .eq("source_song_id", row.id);
      if (markError) throw markError;
      targetIds.add(targetSongId);
      copied++;
    }

    return json({
      ok: true,
      action: "copy",
      sourceUserId: source.id,
      targetUserId: target.id,
      copied,
      alreadyCopied: skipped,
      sourceSongs: sourceRows.length,
      message: "Copie terminée. Les lignes et les fichiers du compte source sont conservés.",
    });
  } catch (error) {
    console.error("merge-account-data:", error);
    return fail(error instanceof Error ? error.message : "Migration interrompue. Réessaie après vérification.", 500);
  }
});
