import { useEffect, useState } from "react";
import { liveQuery } from "dexie";
import { db } from "../lib/db";
import {
  subscribeToAvatarChanges,
  syncAvatarFromCloud,
} from "../lib/visualAssets";
import type { VisualAssetKind } from "../types";
/** Dexie's live query updates every open preview when the stored image changes. */
export function useVisualAsset(kind: VisualAssetKind) {
  const [url, setUrl] = useState<string | null>(null);
  const [name, setName] = useState<string | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    let current: string | null = null;
    const subscription = liveQuery(() => db.visualAssets.get(kind)).subscribe({
      next: (asset) => {
        setName(asset?.name || null);
        if (current) URL.revokeObjectURL(current);
        current = asset ? URL.createObjectURL(asset.blob) : null;
        setUrl(current);
        setError("");
      },
      error: () =>
        setError("Não foi possível acessar as imagens salvas neste navegador."),
    });
    return () => {
      subscription.unsubscribe();
      if (current) URL.revokeObjectURL(current);
    };
  }, [kind]);
  useEffect(() => {
    if (kind !== "avatar") return;
    void syncAvatarFromCloud().catch((reason: unknown) => {
      setError(
        reason instanceof Error
          ? `Falha ao sincronizar a foto: ${reason.message}`
          : "NÃ£o foi possÃ­vel sincronizar a foto da conta.",
      );
    });
    return subscribeToAvatarChanges((message) => {
      setError(`Falha ao atualizar a foto da conta: ${message}`);
    });
  }, [kind]);
  return { url, error, name };
}
