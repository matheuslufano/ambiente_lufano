import { createAudioRecorder } from "../../lib/audioRecording";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { ChevronDown, Mic, Pause, Play, Square, Trash2 } from "lucide-react";
import { db } from "../../lib/db";
import type { AudioNote } from "../../types";
import { useStudyStore } from "../../store/useStudyStore";
import { GlassButton, GlassIconButton } from "../Glass/Glass";
import styles from "./Tools.module.css";
import { currentUserId } from "../../lib/visualAssets";
function AudioItem({
  note,
  onDelete,
  onRename,
}: {
  note: AudioNote;
  onDelete: () => void;
  onRename: () => Promise<void>;
}) {
  const [url, setUrl] = useState("");
  useEffect(() => {
    const next = URL.createObjectURL(note.blob);
    setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [note.blob]);
  return (
    <article className={styles.audioItem}>
      <div>
        <input
          aria-label="Nome da gravação"
          defaultValue={note.title}
          onBlur={(e) => {
            if (e.target.value.trim())
              void db.audioNotes
                .update(note.id, {
                  title: e.target.value.trim(),
                })
                .then(onRename);
          }}
        />
        <GlassIconButton
          id={`audio-delete-${note.id}`}
          aria-label="Excluir gravação"
          onClick={onDelete}
        >
          <Trash2 size={13} />
        </GlassIconButton>
      </div>
      <span>{new Date(note.date).toLocaleString("pt-BR")}</span>
      <audio controls src={url} preload="metadata" />
    </article>
  );
}
export default function AudioPanel() {
  const { subjects } = useStudyStore();
  const [notes, setNotes] = useState<AudioNote[]>([]);
  const [savedAudiosOpen, setSavedAudiosOpen] = useState(false);
  const [audioSubjectFilter, setAudioSubjectFilter] = useState("all");
  const [pendingAudio, setPendingAudio] = useState<Blob | null>(null);
  const [pendingSubject, setPendingSubject] = useState(subjects[0]?.id || "");
  const [savingRecording, setSavingRecording] = useState(false);
  const [state, setState] = useState<"idle" | "recording" | "paused">("idle");
  const [error, setError] = useState("");
  const recorder = useRef<MediaRecorder | null>(null);
  const stream = useRef<MediaStream | null>(null);
  const mounted = useRef(true);
  const subjectsWithSavedAudio = subjects.filter((item) =>
    notes.some((note) => note.subjectId === item.id),
  );
  const visibleNotes = notes.filter(
    (note) => audioSubjectFilter === "all" || note.subjectId === audioSubjectFilter,
  );
  async function refresh() {
    try {
      const ownerId = (await currentUserId()) ?? "guest";
      const result = await db.audioNotes.where("ownerId").equals(ownerId).toArray();
      if (mounted.current) setNotes(result.reverse());
    } catch {
      setError("Não foi possível acessar o armazenamento de áudios.");
    }
  }
  useEffect(() => {
    mounted.current = true;
    void refresh();
    return () => {
      mounted.current = false;
      recorder.current?.state !== "inactive" && recorder.current?.stop();
      stream.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);
  async function record() {
    try {
      setError("");
      if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder)
        throw new Error("Este navegador não oferece gravação de áudio.");
      const media = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.current = media;
      const rec = createAudioRecorder(media);
      recorder.current = rec;
      const chunks: BlobPart[] = [];
      rec.ondataavailable = (e) => {
        if (e.data.size) chunks.push(e.data);
      };
      rec.onstop = () => {
        media.getTracks().forEach((track) => track.stop());
        if (!chunks.length) {
          if (mounted.current) setError("A gravação ficou vazia. Verifique seu microfone.");
          return;
        }
        if (mounted.current) {
          setPendingAudio(new Blob(chunks, { type: rec.mimeType }));
          setState("idle");
        }
      };
      rec.start(250);
      setState("recording");
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "Não foi possível acessar o microfone.",
      );
    }
  }
  async function saveRecording(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!pendingAudio || !pendingSubject) return;
    setSavingRecording(true);
    setError("");
    try {
      await db.audioNotes.add({
        id: crypto.randomUUID(),
        ownerId: (await currentUserId()) ?? "guest",
        title: `Resumo · ${subjects.find((item) => item.id === pendingSubject)?.name || "Estudo"}`,
        subjectId: pendingSubject,
        date: new Date().toISOString(),
        blob: pendingAudio,
      });
      setPendingAudio(null);
      setSavedAudiosOpen(true);
      await refresh();
    } catch {
      setError("Não foi possível salvar a gravação.");
    } finally {
      setSavingRecording(false);
    }
  }
  return (
    <div id="audio-library-tool" className={styles.audioWorkspace}>
      <header className={styles.audioHeader}>
        <div className="tool-eyebrow">
          <Mic size={13} /> DÊ VOZ AO APRENDIZADO
        </div>
        <h2 className={`tool-title ${styles.audioTitle}`}>
          Suas ideias, em voz alta.
        </h2>
        <p className={`tool-description ${styles.audioDescription}`}>
          Grave resumos para ouvir no seu tempo.
        </p>
      </header>
      <div className={`form-stack ${styles.audioComposer}`}>

        <div className={styles.recordingControls}>
          {state === "idle" ? (
            <GlassButton
              id="audio-record"
              variant="primary"
              disabled={!!pendingAudio || savingRecording}
              onClick={() => void record()}
            >
              <Mic size={15} /> Nova gravação
            </GlassButton>
          ) : (
            <>
              <GlassButton
                id="audio-pause"
                onClick={() => {
                  if (state === "recording") {
                    recorder.current?.pause();
                    setState("paused");
                  } else {
                    recorder.current?.resume();
                    setState("recording");
                  }
                }}
              >
                {state === "recording" ? (
                  <Pause size={14} />
                ) : (
                  <Play size={14} />
                )}{" "}
                {state === "recording" ? "Pausar" : "Retomar"}
              </GlassButton>
              <GlassButton
                id="audio-stop"
                onClick={() => {
                  recorder.current?.stop();
                }}
              >
                <Square size={13} /> Concluir gravação
              </GlassButton>
            </>
          )}
        </div>
        {state !== "idle" && (
          <p role="status" className={styles.recordingStatus}>
            {state === "recording" ? "Gravando…" : "Gravação pausada"}
          </p>
        )}
        {pendingAudio && (
          <form id="audio-save-form" className={styles.audioSaveForm} onSubmit={saveRecording}>
            <label>
              Disciplina do áudio
              <select
                id="audio-save-subject"
                required
                value={pendingSubject}
                onChange={(event) => setPendingSubject(event.target.value)}
              >
                <option value="" disabled>Selecione uma disciplina</option>
                {subjects.map((item) => (
                  <option key={item.id} value={item.id}>{item.name}</option>
                ))}
              </select>
            </label>
            <div>
              <GlassButton id="audio-save-recording" type="submit" variant="primary" disabled={savingRecording}>
                Salvar áudio
              </GlassButton>
              <GlassButton id="audio-discard-recording" type="button" disabled={savingRecording} onClick={() => setPendingAudio(null)}>
                Descartar
              </GlassButton>
            </div>
          </form>
        )}
        {error && (
          <p className="error-message" role="alert">
            {error}
          </p>
        )}
      </div>
      <div className={styles.audioLibrary}>
        <button
          id="audio-view-saved-toggle"
          className={styles.audioLibraryToggle}
          type="button"
          aria-expanded={savedAudiosOpen}
          onClick={() => setSavedAudiosOpen((open) => !open)}
        >
          <span>{savedAudiosOpen ? "Ocultar" : "Ver todos os"} áudios gravados ({notes.length})</span>
          <ChevronDown size={15} aria-hidden="true" />
        </button>
        {savedAudiosOpen && (
          <div id="audio-saved-recordings" className={styles.audioList} aria-label="Todos os áudios gravados">
            {subjectsWithSavedAudio.length > 1 && (
              <label className={styles.audioFilter}>
                Disciplina
                <select
                  id="audio-discipline-filter"
                  value={audioSubjectFilter}
                  onChange={(event) => setAudioSubjectFilter(event.target.value)}
                >
                  <option value="all">Todas as disciplinas</option>
                  {subjectsWithSavedAudio.map((item) => (
                    <option key={item.id} value={item.id}>{item.name}</option>
                  ))}
                </select>
              </label>
            )}
            {visibleNotes.map((note) => (
              <AudioItem
                key={note.id}
                note={note}
                onDelete={() => void db.audioNotes.delete(note.id).then(refresh)}
                onRename={refresh}
              />
            ))}
            {!notes.length && (
              <div className={`empty-state ${styles.audioEmptyState}`}>
                <Mic size={30} />
                <strong>O que vocÃª aprendeu hoje?</strong>
                <p>Suas gravaÃ§Ãµes ficam salvas neste dispositivo.</p>
              </div>
            )}
            {notes.length > 0 && !visibleNotes.length && (
              <div className={`empty-state ${styles.audioEmptyState}`}>
                <Mic size={24} />
                <strong>Nenhum Ã¡udio salvo nesta disciplina</strong>
                <p>Escolha outra disciplina para ver suas gravaÃ§Ãµes.</p>
              </div>
            )}          </div>
        )}
      </div>
    </div>
  );
}
