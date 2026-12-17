import { db } from "./db";
import { supabase } from "./supabase";
import type { VisualAssetKind } from "../types";
const imageTypes = new Set(["image/jpeg", "image/png", "image/webp"]);
const avatarBucket = "study-files";
const avatarFolder = "visual-assets";
const avatarPath = (userId: string) => `${userId}/${avatarFolder}/avatar`;

async function currentUserId() {
  if (!supabase) return null;
  const { data, error } = await supabase.auth.getUser();
  if (error) throw error;
  return data.user?.id ?? null;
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
    if (error.message.toLowerCase().includes("not found")) {
      const localAvatar = await db.visualAssets.get("avatar");
      if (localAvatar) {
        const { error: uploadError } = await supabase.storage
          .from(avatarBucket)
          .upload(avatarPath(userId), localAvatar.blob, {
            upsert: true,
            contentType: localAvatar.blob.type || "image/png",
            cacheControl: "3600",
          });
        if (uploadError) throw uploadError;
        await publishAvatarChange(userId);
      }
      return;
    }
    throw error;
  }
  const latestUserId = await currentUserId();
  if (latestUserId !== userId) return;
  await db.visualAssets.put({ id: "avatar", blob, name: "Foto de perfil" });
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
export async function saveVisualAsset(id: VisualAssetKind, file: File) {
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
  await db.visualAssets.put({ id, blob: file, name: file.name });
  if (id === "avatar" && supabase) {
    const userId = await currentUserId();
    if (userId) {
      const { error } = await supabase.storage.from(avatarBucket).upload(
        avatarPath(userId),
        file,
        { upsert: true, contentType: file.type, cacheControl: "3600" },
      );
      if (error)
        throw new Error(`Foto salva neste dispositivo, mas nÃ£o sincronizada: ${error.message}`);
      await publishAvatarChange(userId);
    }
  }
}

export async function removeVisualAsset(id: VisualAssetKind) {
  await db.visualAssets.delete(id);
  if (id !== "avatar" || !supabase) return;
  const userId = await currentUserId();
  if (!userId) return;
  const { error } = await supabase.storage
    .from(avatarBucket)
    .remove([avatarPath(userId)]);
  if (error) throw error;
  await publishAvatarChange(userId);
}
