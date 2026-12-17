import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { Crop, Minus, Plus } from "lucide-react";
import { GlassButton, GlassModal } from "../Glass/Glass";
import styles from "./AvatarCropper.module.css";

export default function AvatarCropper({
  file,
  idPrefix,
  busy,
  onCancel,
  onConfirm,
}: {
  file: File;
  idPrefix: string;
  busy: boolean;
  onCancel: () => void;
  onConfirm: (image: File) => Promise<{ success: boolean; message?: string }>;
}) {
  const cropArea = useRef<HTMLDivElement>(null);
  const dragStart = useRef<{ x: number; y: number; left: number; top: number } | null>(null);
  const [imageUrl, setImageUrl] = useState("");
  const [imageSize, setImageSize] = useState({ width: 0, height: 0 });
  const [cropSize, setCropSize] = useState(320);
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [error, setError] = useState("");
  const baseScale = useMemo(() => {
    if (!imageSize.width || !imageSize.height) return 1;
    return Math.max(cropSize / imageSize.width, cropSize / imageSize.height);
  }, [cropSize, imageSize]);
  const renderedWidth = imageSize.width * baseScale * zoom;
  const renderedHeight = imageSize.height * baseScale * zoom;

  useEffect(() => {
    const limitX = Math.max(0, (renderedWidth - cropSize) / 2);
    const limitY = Math.max(0, (renderedHeight - cropSize) / 2);
    setOffset((current) => ({
      x: Math.max(-limitX, Math.min(limitX, current.x)),
      y: Math.max(-limitY, Math.min(limitY, current.y)),
    }));
  }, [renderedWidth, renderedHeight, cropSize]);

  useEffect(() => {
    const url = URL.createObjectURL(file);
    setImageUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  useEffect(() => {
    const element = cropArea.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => {
      setCropSize(entry.contentRect.width);
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  function moveCrop(event: ReactPointerEvent<HTMLDivElement>) {
    if (!dragStart.current) return;
    const start = dragStart.current;
    const limitX = Math.max(0, (renderedWidth - cropSize) / 2);
    const limitY = Math.max(0, (renderedHeight - cropSize) / 2);
    setOffset({
      x: Math.max(-limitX, Math.min(limitX, start.left + event.clientX - start.x)),
      y: Math.max(-limitY, Math.min(limitY, start.top + event.clientY - start.y)),
    });
  }

  async function confirmCrop() {
    const image = new Image();
    image.src = imageUrl;
    await image.decode();
    const sourceSide = cropSize / (baseScale * zoom);
    const sourceX = image.naturalWidth / 2 - offset.x / (baseScale * zoom) - sourceSide / 2;
    const sourceY = image.naturalHeight / 2 - offset.y / (baseScale * zoom) - sourceSide / 2;
    const canvas = document.createElement("canvas");
    canvas.width = 1024;
    canvas.height = 1024;
    const context = canvas.getContext("2d");
    if (!context) {
      setError("Não foi possível preparar o recorte. Tente outra imagem.");
      return;
    }
    context.drawImage(image, sourceX, sourceY, sourceSide, sourceSide, 0, 0, 1024, 1024);
    const cropped = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
    if (!cropped) {
      setError("Não foi possível gerar o recorte. Tente novamente.");
      return;
    }
    const baseName = file.name.replace(/\.[^.]+$/, "");
    const result = await onConfirm(
      new File([cropped], `${baseName}-recortada.png`, { type: "image/png" }),
    );
    if (!result.success)
      setError(result.message || "Não foi possível salvar a foto. Tente novamente.");
  }

  return (
    <GlassModal
      id={`${idPrefix}-avatar-crop-dialog`}
      title="Ajustar foto de perfil"
      description="Arraste a imagem para posicioná-la e ajuste o zoom até o enquadramento ficar como você quer."
      open
      onClose={() => !busy && onCancel()}
    >
      <div id={`${idPrefix}-avatar-crop-workspace`} className={styles.workspace}>
        <div
          ref={cropArea}
          id={`${idPrefix}-avatar-crop-area`}
          className={styles.cropArea}
          onPointerDown={(event) => {
            event.currentTarget.setPointerCapture(event.pointerId);
            dragStart.current = { x: event.clientX, y: event.clientY, left: offset.x, top: offset.y };
          }}
          onPointerMove={moveCrop}
          onPointerUp={() => { dragStart.current = null; }}
          onPointerCancel={() => { dragStart.current = null; }}
          aria-label="Área interativa para posicionar a foto"
        >
          {imageUrl && (
            <img
              className={styles.cropImage}
              src={imageUrl}
              alt="Prévia do recorte da foto de perfil"
              draggable={false}
              onLoad={(event) => setImageSize({
                width: event.currentTarget.naturalWidth,
                height: event.currentTarget.naturalHeight,
              })}
              style={{
                width: imageSize.width * baseScale,
                height: imageSize.height * baseScale,
                transform: `translate(-50%, -50%) translate(${offset.x}px, ${offset.y}px) scale(${zoom})`,
              }}
            />
          )}
          <div className={styles.cropMask} aria-hidden="true" />
        </div>
        <label className={styles.zoomControl} htmlFor={`${idPrefix}-avatar-crop-zoom`}>
          <Minus size={16} aria-hidden="true" />
          <input
            id={`${idPrefix}-avatar-crop-zoom`}
            type="range"
            min="1"
            max="3"
            step="0.01"
            value={zoom}
            onChange={(event) => setZoom(Number(event.target.value))}
            aria-label="Zoom da foto"
          />
          <Plus size={16} aria-hidden="true" />
        </label>
        <p className={styles.cropHint}><Crop size={15} /> Arraste a foto para escolher o enquadramento.</p>
        {error && <p className={styles.cropError} role="alert">{error}</p>}
        <div className={styles.actions}>
          <GlassButton type="button" disabled={busy} onClick={onCancel}>Cancelar</GlassButton>
          <GlassButton
            id={`${idPrefix}-avatar-crop-save`}
            type="button"
            variant="primary"
            disabled={busy || !imageSize.width}
            onClick={() => void confirmCrop().catch(() => setError("Não foi possível recortar a imagem."))}
          >
            {busy ? "Salvando…" : "Usar esta foto"}
          </GlassButton>
        </div>
      </div>
    </GlassModal>
  );
}
