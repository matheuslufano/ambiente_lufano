import { useState } from "react";
import { ImagePlus, Trash2, UserRound } from "lucide-react";
import { useVisualAsset } from "../../hooks/useVisualAsset";
import { removeVisualAsset, saveVisualAsset } from "../../lib/visualAssets";
import type { VisualAssetKind } from "../../types";
import { GlassButton } from "../Glass/Glass";
import styles from "./ImageSettings.module.css";
import { useStudyStore } from "../../store/useStudyStore";
import AvatarCropper from "./AvatarCropper";
export default function ImageSettings({
  kind,
  idPrefix = "settings",
}: {
  kind: Exclude<VisualAssetKind, "emblem">;
  idPrefix?: string;
}) {
  const { url, error } = useVisualAsset(kind);
  const mode = useStudyStore((state) => state.preferences.wallpaper);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [cropFile, setCropFile] = useState<File | null>(null);
  const avatar = kind === "avatar";
  async function saveImage(file: File): Promise<{ success: boolean; message?: string }> {
    setBusy(true);
    setMessage("");
    try {
      const persistence = await saveVisualAsset(kind, file);
      setMessage(
        avatar && persistence === "synced"
          ? "Foto salva no Storage e vinculada ao perfil da sua conta."
          : avatar
            ? "Foto salva somente neste dispositivo. Entre na sua conta para sincronizá-la."
            : "Imagem salva neste dispositivo.",
      );
      if (avatar) setCropFile(null);
      return { success: true };
    } catch (reason) {
      const errorMessage = reason instanceof Error ? reason.message : "Não foi possível salvar.";
      setMessage(errorMessage);
      return { success: false, message: errorMessage };
    } finally {
      setBusy(false);
    }
  }
  return (
    <section
      id={`${idPrefix}-image-${kind}`}
      className={styles.imageSettings}
      aria-label={avatar ? "Foto de perfil" : "Imagem de fundo"}
    >
      <div className={styles.preview} data-kind={kind}>
        {url ? (
          <img
            src={url}
            alt={avatar ? "Sua foto de perfil" : "Prévia do seu plano de fundo"}
          />
        ) : avatar ? (
          <UserRound size={28} />
        ) : mode === "desk" ? (
          <img
            src="/images/study-desk-wallpaper.jpg"
            alt="Plano de fundo padrão de mesa de estudos"
          />
        ) : (
          <ImagePlus size={28} />
        )}
      </div>
      <div className={styles.actions}>
        <label className={styles.upload} aria-disabled={busy}>
          <ImagePlus size={14} />
          {busy
            ? "Salvando…"
            : avatar
              ? "Adicionar foto"
              : "Adicionar plano de fundo"}
          <input
            id={`${idPrefix}-upload-${kind}`}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            disabled={busy}
            onChange={async (e) => {
              const input = e.currentTarget;
              const file = input.files?.[0];
              if (!file) return;
              if (avatar) setCropFile(file);
              else await saveImage(file);
              input.value = "";
            }}
          />
        </label>
        {url && (
          <GlassButton
            id={`${idPrefix}-remove-${kind}`}
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                await removeVisualAsset(kind);
                setMessage(
                  avatar ? "Foto removida." : "Fundo personalizado removido.",
                );
              } catch {
                setMessage("Não foi possível remover a imagem.");
              } finally {
                setBusy(false);
              }
            }}
          >
            <Trash2 size={12} /> Remover
          </GlassButton>
        )}
        <p>JPG, PNG ou WebP · até 10 MB</p>
      </div>
      {(message || error) && (
        <p className={styles.message} role="status">
          {message || error}
        </p>
      )}
      {cropFile && avatar && (
        <AvatarCropper
          file={cropFile}
          idPrefix={idPrefix}
          busy={busy}
          onCancel={() => !busy && setCropFile(null)}
          onConfirm={saveImage}
        />
      )}
    </section>
  );
}
