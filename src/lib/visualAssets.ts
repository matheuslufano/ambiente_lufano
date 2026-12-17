import { db } from "./db";
import { supabase } from "./supabase";
import type { VisualAssetKind } from "../types";
const imageTypes = new Set(["image/jpeg", "image/png", "image/webp"]);
const avatarBucket = "study-files";
const avatarFolder = "visual-assets";
const avatarPath = (userId: string) => `${userId}/${avatarFolder}/avatar`;

export async function currentUserId() {
  if (!supabase) return null;
  const { data, error } = await supabase.auth.getSession();
  if (error) throw error;
  return data.session?.user.id ?? null;
}

export function visualAssetId(kind: VisualAssetKind, userId: string | null) {
  return `${userId ?? "guest"}:${kind}`;
}

async function saveAvatarPath(userId: string, path: string | null) {
  if (!supabase) return;
  const { error } = await supabase
    .from("profiles")
    .upsert({ id: userId, avatar_path: path }, { onConflict: "id" });
  if (error) throw error;
}

export async function clearAccountAvatar(userId: string) {
  await db.visualAssets.delete(visualAssetId("avatar", userId));
  if (!supabase) return;
  const { error } = await supabase.storage
    .from(avatarBucket)
    .remove([avatarPath(userId)]);
  if (error && !error.message.toLowerCase().includes("not found")) throw error;
  await saveAvatarPath(userId, null);
}

async function publishAvatarChange(userId: string) {
  if (!supabase) return;
  const channel = supabase.channel(`visual-assets:${userId}`);
  try {
    await new Promise<void>((resolve) => {
      const timeout = setTimeout(resolve, 2000);
      channel.subscribe((status) => {
        if (status === "SUBSCRIBED") {
          clearTimeout(timeout);
          resolve();
        }
      });
    });
    await channel.send({
      type: "broadcast",
      event: "avatar-updated",
      payload: {},
    });
  } finally {
    await supabase.removeChannel(channel);
  }
}

/** Restores the signed-in account avatar into the local IndexedDB cache. */
export async function syncAvatarFromCloud() {
  if (!supabase) return;
  const userId = await currentUserId();
  if (!userId) return;
  const { data: blob, error } = await supabase.storage
    .from(avatarBucket)
    .download(avatarPath(userId));
  if (error) {
    if (
      error.message.toLowerCase().includes("not found") ||
      ("status" in error && String(error.status) === "404")
    ) {
      // Legacy global avatar entries have no reliable owner; never copy one
      // into a different account. The signed-in user can upload their own.
      return;
    }
    throw error;
  }
  const latestUserId = await currentUserId();
  if (latestUserId !== userId) return;
  await db.visualAssets.put({
    id: visualAssetId("avatar", userId),
    blob,
    name: "Foto de perfil",
  });
  await saveAvatarPath(userId, avatarPath(userId));
}

/** Subscribes to account avatar changes and refreshes the local cache. */
export function subscribeToAvatarChanges(onError: (message: string) => void) {
  const client = supabase;
  if (!client) return () => {};
  let activeChannel: ReturnType<typeof client.channel> | null = null;
  let activeUserId: string | null = null;
  const connect = (userId: string | null) => {
    if (userId === activeUserId) return;
    activeUserId = userId;
    if (activeChannel) void client.removeChannel(activeChannel);
    activeChannel = null;
    if (!userId) return;
    activeChannel = client
      .channel(`visual-assets:${userId}`)
      .on("broadcast", { event: "avatar-updated" }, () => {
        void syncAvatarFromCloud().catch((error: unknown) => {
          onError(error instanceof Error ? error.message : "Falha ao atualizar a foto.");
        });
      })
      .subscribe();
  };
  const { data: { subscription } } = client.auth.onAuthStateChange(
    (_event, session) => connect(session?.user.id ?? null),
  );
  void client.auth.getSession().then(({ data }) => {
    connect(data.session?.user.id ?? null);
  });
  return () => {
    subscription.unsubscribe();
    if (activeChannel) void client.removeChannel(activeChannel);
  };
}

/** Validates, caches locally, and syncs account avatars to private storage. */
export async function saveVisualAsset(
  id: VisualAssetKind,
  file: File,
): Promise<"synced" | "local"> {
  if (!imageTypes.has(file.type))
    throw new Error("Escolha uma imagem JPG, PNG ou WebP.");
  if (file.size > 10 * 1024 * 1024)
    throw new Error("A imagem deve ter no máximo 10 MB.");
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    if (!image.naturalWidth || !image.naturalHeight)
      throw new Error("Imagem inválida.");
  } catch {
    throw new Error("Não foi possível ler essa imagem. Escolha outro arquivo.");
  } finally {
    URL.revokeObjectURL(url);
  }
  const userId = await currentUserId();
  await db.visualAssets.put({
    id: visualAssetId(id, userId),
    blob: file,
    name: file.name,
  });
  if (id === "avatar" && supabase) {
    if (userId) {
      const { error } = await supabase.storage.from(avatarBucket).upload(
        avatarPath(userId),
        file,
        { upsert: true, contentType: file.type, cacheControl: "3600" },
      );
      if (error)
        throw new Error(`Foto salva neste dispositivo, mas nÃ£o sincronizada: ${error.message}`);
      await saveAvatarPath(userId, avatarPath(userId));
      await publishAvatarChange(userId);
      return "synced";
    }
  }
  return "local";
}

export async function removeVisualAsset(id: VisualAssetKind) {
  const userId = await currentUserId();
  await db.visualAssets.delete(visualAssetId(id, userId));
  if (id !== "avatar" || !supabase) return;
  if (!userId) return;
  const { error } = await supabase.storage
    .from(avatarBucket)
    .remove([avatarPath(userId)]);
  if (error) throw error;
  await saveAvatarPath(userId, null);
  await publishAvatarChange(userId);
}
