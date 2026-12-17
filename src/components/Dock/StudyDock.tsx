import {
  createAudioRecorder,
  finalizeAudioRecorder,
} from "../../lib/audioRecording";
import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { createPortal } from "react-dom";
import {
  BookOpen,
  Check,
  ChevronDown,
  ChevronLeft,
  Headphones,
  Layers,
  PawPrint,
  Mic,
  Pause,
  Play,
  Settings,
  Square,
  Timer,
} from "lucide-react";
import { useStudyStore } from "../../store/useStudyStore";
import { elapsedSeconds, formatDuration } from "../../lib/time";
import { db } from "../../lib/db";
import { useShallow } from "zustand/react/shallow";
import { currentUserId } from "../../lib/visualAssets";
import { GlassButton, GlassIconButton, GlassModal } from "../Glass/Glass";
import styles from "./StudyDock.module.css";
function TomatoDockIcon({ size = 24 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
      <path
        fill="currentColor"
        d="M23 12C7 9 3 24 6 34c4 15 32 15 36 0 3-10-1-25-17-22l-1-7-3 1z"
      />
      <path
        d="m13 11 9 3 3-8 2 8 9-3-6 7"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
      />
    </svg>
  );
}
export type Tool =
  "audio" | "pomodoro" | "notebooks" | "flashcards" | "pet" | "settings" | null;
export default function StudyDock({
  tool,
  onTool,
  homePage,
  startRequest = 0,
  requestedSubject,
}: {
  tool: Tool;
  onTool: (tool: Tool) => void;
  homePage: boolean;
  startRequest?: number;
  requestedSubject?: string;
}) {
  const { subjects, active, start, togglePause, finish } = useStudyStore(
    useShallow((state) => ({
      subjects: state.subjects,
      active: state.active,
      start: state.start,
      togglePause: state.togglePause,
      finish: state.finish,
    })),
  );
  const [mode, setMode] = useState<"dock" | "start" | "session">("dock");
  const [subject, setSubject] = useState(subjects[0]?.id || "");
  const [topic, setTopic] = useState(subjects[0]?.topics[0] || "Estudo geral");
  const [openPicker, setOpenPicker] = useState<"subject" | "topic" | null>(
    null,
  );
  const [finishOpen, setFinishOpen] = useState(false);

  const [now, setNow] = useState(Date.now());
  const [questions, setQuestions] = useState(0);
  const [correct, setCorrect] = useState(0);
  const latestAudio = useRef<Blob | null>(null);
  const savingAudio = useRef(false);
  const audioFinalized = useRef<Promise<void>>(Promise.resolve());
  const [saving, setSaving] = useState(false);
  const [sessionAudio, setSessionAudio] = useState<Blob | null>(null);
  const [audioRecording, setAudioRecording] = useState(false);
  const [islandMessage, setIslandMessage] = useState("");
  const [islandPortalTarget, setIslandPortalTarget] =
    useState<HTMLElement | null>(null);
  const handledRequest = useRef(0);
  const finishRecorder = useRef<MediaRecorder | null>(null);
  const finishStream = useRef<MediaStream | null>(null);
  useEffect(() => {
    const targetId = homePage
      ? "active-study-goal-slot"
      : "active-study-route-slot";
    setIslandPortalTarget(document.getElementById(targetId));
  }, [homePage]);
  useEffect(() => {
    if (startRequest !== handledRequest.current) {
      handledRequest.current = startRequest;
      if (
        requestedSubject &&
        subjects.some((item) => item.id === requestedSubject)
      )
        setSubject(requestedSubject);
      setMode(active ? "session" : "start");
    }
  }, [startRequest, active, requestedSubject, subjects]);
  useEffect(() => {
    const i = setInterval(() => setNow(Date.now()), 1000);
    return () => {
      clearInterval(i);
      if (finishRecorder.current?.state !== "inactive")
        finishRecorder.current?.stop();
      finishStream.current?.getTracks().forEach((track) => track.stop());
    };
  }, []);
  useEffect(() => {
    if (!subjects.some((s) => s.id === subject))
      setSubject(subjects[0]?.id || "");
  }, [subjects, subject]);
  useEffect(() => {
    const availableTopics =
      subjects.find((item) => item.id === subject)?.topics ?? [];
    if (!availableTopics.includes(topic))
      setTopic(availableTopics[0] || "Estudo geral");
  }, [subjects, subject, topic]);
  async function toggleSessionAudioRecording() {
    if (finishRecorder.current?.state === "recording") {
      finishRecorder.current.stop();
      return;
    }
    try {
      if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder)
        throw new Error("Este navegador não oferece gravação de áudio.");
      const media = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = createAudioRecorder(media);
      const chunks: BlobPart[] = [];
      finishStream.current = media;
      finishRecorder.current = recorder;
      setSessionAudio(null);
      latestAudio.current = null;
      setIslandMessage("");
      recorder.ondataavailable = (event) => {
        if (event.data.size) chunks.push(event.data);
      };
      let resolveFinalized: () => void = () => {};
      audioFinalized.current = new Promise<void>((resolve) => {
        resolveFinalized = resolve;
      });
      recorder.onstop = () => {
        media.getTracks().forEach((track) => track.stop());
        finishStream.current = null;
        const recording = new Blob(chunks, {
          type: recorder.mimeType || "audio/webm",
        });
        latestAudio.current = recording.size ? recording : null;
        if (recording.size) setSessionAudio(recording);
        else
          setIslandMessage(
            "A grava\u00e7\u00e3o ficou vazia. Verifique o microfone e tente novamente.",
          );
        setAudioRecording(false);
        resolveFinalized();
      };
      recorder.start(250);
      setAudioRecording(true);
    } catch (error) {
      setIslandMessage(
        error instanceof Error
          ? error.message
          : "Não foi possível acessar o microfone.",
      );
    }
  }
  const tools = [
    {
      id: "start",
      label: active ? "Sessão em andamento" : "Iniciar estudo",
      icon: Play,
      action: () => setMode(active ? "session" : "start"),
    },
    {
      id: "pomodoro",
      label: "Pomodoro",
      icon: TomatoDockIcon,
      action: () => onTool(tool === "pomodoro" ? null : "pomodoro"),
    },
    {
      id: "audio",
      label: "Biblioteca de áudios",
      icon: Headphones,
      action: () => onTool(tool === "audio" ? null : "audio"),
    },
    {
      id: "notebooks",
      label: "Cadernos",
      icon: BookOpen,
      action: () => onTool(tool === "notebooks" ? null : "notebooks"),
    },
    {
      id: "flashcards",
      label: "Flashcards",
      icon: Layers,
      action: () => onTool(tool === "flashcards" ? null : "flashcards"),
    },
    {
      id: "pet",
      label: "Pet",
      icon: PawPrint,
      action: () => onTool(tool === "pet" ? null : "pet"),
    },
    {
      id: "settings",
      label: "Configurações",
      icon: Settings,
      action: () => onTool(tool === "settings" ? null : "settings"),
    },
  ];
  return (
    <>
      {active && islandPortalTarget &&
        createPortal(
          <AnimatePresence>
            <motion.div
              id="active-study-island"
              className={styles.activeIsland}
              data-running={active.runningSince !== null}
              role="group"
              aria-label="Sess�o de estudo ativa"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 8 }}
            >
              <div className={styles.activeIslandIdentity}>
                <span
                  className={styles.pulse}
                  data-paused={active.runningSince === null}
                />
                <div className={styles.activeIslandDetails}>
                  <strong>
                    {subjects.find((s) => s.id === active.subjectId)?.name ||
                      "Disciplina arquivada"}
                  </strong>
                  <time
                    id="active-study-island-timer"
                    className={styles.activeIslandTimer}
                    aria-label="Tempo decorrido"
                  >
                    {formatDuration(elapsedSeconds(active, now))}
                  </time>
                </div>
              </div>

              <div className={styles.activeIslandActions}>
                <GlassIconButton
                  id="session-pause"
                  aria-label={
                    active.runningSince === null
                      ? "Retomar estudo"
                      : "Pausar estudo"
                  }
                  onClick={togglePause}
                >
                  {active.runningSince === null ? (
                    <Play size={14} />
                  ) : (
                    <Pause size={14} />
                  )}
                </GlassIconButton>
                <GlassIconButton
                  id="session-finish"
                  aria-label="Encerrar estudo"
                  onClick={() => {
                    setIslandMessage("");
                    if (active.runningSince !== null) togglePause();
                    setFinishOpen(true);
                  }}
                >
                  <Square size={12} />
                </GlassIconButton>
              </div>
              {islandMessage && (
                <span className={styles.islandMessage} role="alert">
                  {islandMessage}
                </span>
              )}
            </motion.div>
          </AnimatePresence>,
          islandPortalTarget,
        )}
      <div id="study-dock-area" className={styles.dockArea}>
        <motion.nav
          layout
          id="study-dynamic-dock"
          className={styles.dock}
          aria-label="Ferramentas de estudo"
          transition={{ type: "spring", stiffness: 260, damping: 27 }}
        >
          {mode === "session" && active ? (
            <div
              id="dock-active-session-controls"
              className={styles.sessionControls}
            >
              <GlassIconButton
                id="dock-active-session-back"
                aria-label="Voltar às ferramentas"
                onClick={() => setMode("dock")}
              >
                <ChevronLeft size={17} />
              </GlassIconButton>
              <div>
                <strong>
                  {subjects.find((s) => s.id === active.subjectId)?.name ||
                    "Disciplina arquivada"}
                </strong>
                <span>{active.topic}</span>
                <time>{formatDuration(elapsedSeconds(active, now))}</time>
              </div>
              <GlassIconButton
                id="dock-active-session-pause"
                aria-label={
                  active.runningSince === null
                    ? "Retomar estudo"
                    : "Pausar estudo"
                }
                onClick={togglePause}
              >
                {active.runningSince === null ? (
                  <Play size={16} />
                ) : (
                  <Pause size={16} />
                )}
              </GlassIconButton>
              <GlassButton
                id="dock-active-session-finish"
                onClick={() => {
                  setIslandMessage("");
                  setMode("dock");
                  if (active.runningSince !== null) togglePause();
                  setFinishOpen(true);
                }}
              >
                <Square size={13} /> Encerrar
              </GlassButton>
            </div>
          ) : mode === "start" ? (
            <motion.form
              key="start"
              className={styles.startForm}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              onKeyDown={(event) => {
                if (event.key === "Escape") {
                  setOpenPicker(null);
                  setMode("dock");
                }
              }}
              onSubmit={(e) => {
                e.preventDefault();
                start(subject, topic);
                setOpenPicker(null);
                setMode("dock");
              }}
            >
              <GlassIconButton
                id="dock-cancel-start"
                aria-label="Voltar"
                type="button"
                onClick={() => setMode("dock")}
              >
                <ChevronLeft size={17} />
              </GlassIconButton>
              <div className={styles.startPicker}>
                <span className={styles.startPickerLabel}>DISCIPLINA</span>
                <button
                  id="session-subject-select"
                  className={styles.startPickerTrigger}
                  type="button"
                  aria-haspopup="listbox"
                  aria-expanded={openPicker === "subject"}
                  onClick={() =>
                    setOpenPicker(openPicker === "subject" ? null : "subject")
                  }
                >
                  <span>
                    {subjects.find((item) => item.id === subject)?.name ||
                      "Selecione uma disciplina"}
                  </span>
                  <ChevronDown size={15} />
                </button>
                {openPicker === "subject" && (
                  <div
                    className={styles.startPickerMenu}
                    role="listbox"
                    aria-label="Disciplinas disponíveis"
                  >
                    {subjects.map((item) => (
                      <button
                        id={`session-subject-option-${item.id}`}
                        key={item.id}
                        type="button"
                        role="option"
                        aria-selected={item.id === subject}
                        className={styles.startPickerOption}
                        onClick={() => {
                          setSubject(item.id);
                          setTopic(item.topics[0] || "Estudo geral");
                          setOpenPicker(null);
                        }}
                      >
                        <span>{item.name}</span>
                        {item.id === subject && <Check size={15} />}
                      </button>
                    ))}
                    {!subjects.length && (
                      <p className={styles.startPickerEmpty}>
                        Adicione matérias ao seu objetivo.
                      </p>
                    )}
                  </div>
                )}
              </div>
              <div className={styles.startPicker}>
                <span className={styles.startPickerLabel}>ASSUNTO</span>
                <button
                  id="session-topic-select"
                  className={styles.startPickerTrigger}
                  type="button"
                  aria-haspopup="listbox"
                  aria-expanded={openPicker === "topic"}
                  onClick={() =>
                    setOpenPicker(openPicker === "topic" ? null : "topic")
                  }
                  disabled={!subjects.some((item) => item.id === subject)}
                >
                  <span>{topic}</span>
                  <ChevronDown size={15} />
                </button>
                {openPicker === "topic" && (
                  <div
                    className={styles.startPickerMenu}
                    role="listbox"
                    aria-label="Assuntos da disciplina"
                  >
                    {(subjects.find((item) => item.id === subject)?.topics
                      .length
                      ? subjects.find((item) => item.id === subject)!.topics
                      : ["Estudo geral — sem tópicos cadastrados"]
                    ).map((item) => (
                      <button
                        id={`session-topic-option-${(item || "geral").toLowerCase().replace(/[^a-z0-9]+/g, "-")}`}
                        key={item}
                        type="button"
                        role="option"
                        aria-selected={
                          item === topic ||
                          (item.startsWith("Estudo geral") &&
                            topic === "Estudo geral")
                        }
                        className={styles.startPickerOption}
                        onClick={() => {
                          setTopic(
                            item.startsWith("Estudo geral")
                              ? "Estudo geral"
                              : item,
                          );
                          setOpenPicker(null);
                        }}
                      >
                        <span>{item}</span>
                        {(item === topic ||
                          (item.startsWith("Estudo geral") &&
                            topic === "Estudo geral")) && <Check size={15} />}
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <GlassButton
                id="session-start-button"
                variant="primary"
                type="submit"
                disabled={!subjects.some((s) => s.id === subject)}
              >
                <Play size={14} /> Iniciar
              </GlassButton>
            </motion.form>
          ) : (
            <div className={styles.tools}>
              {tools.map(({ id, label, icon: Icon, action }) => (
                <button
                  id={`dock-${id}`}
                  key={id}
                  aria-label={label}
                  aria-pressed={id === tool}
                  onClick={action}
                  className={styles.dockButton}
                >
                  <span className={styles.tooltip}>{label}</span>
                  <span className={styles.dockLabel}>
                    {id === "start"
                      ? "Estudar"
                      : id === "audio"
                        ? "Áudio"
                        : id === "settings"
                          ? "Ajustes"
                          : label}
                  </span>
                  <span className={styles.appIcon} data-tool={id}>
                    <Icon size={24} strokeWidth={1.7} />
                  </span>
                  {(id === tool || (id === "start" && !!active)) && (
                    <span className={styles.activeDot} />
                  )}
                </button>
              ))}
            </div>
          )}
        </motion.nav>
      </div>
      <GlassModal
        id="session-finish-modal"
        title="Mais um passo dado."
        description="Escreva um resumo ou grave uma nota de voz. Você pode informar zero questões."
        open={finishOpen && !!active}
        onClose={() => {
          if (!saving) setFinishOpen(false);
        }}
      >
        <form
          className="form-stack"
          onSubmit={(e) => {
            e.preventDefault();
            const data = new FormData(e.currentTarget);
            const summary = String(data.get("summary") || "").trim();
            if (savingAudio.current) return;
            savingAudio.current = true;
            setSaving(true);
            void (async () => {
              try {
                const completedSession = active;
                if (!completedSession) return;
                if (finishRecorder.current)
                  await finalizeAudioRecorder(finishRecorder.current);
                await audioFinalized.current;
                const recording = latestAudio.current;
                if (!summary && !recording)
                  throw new Error(
                    "Escreva um resumo ou grave um audio antes de salvar.",
                  );
                if (recording) {
                  await db.audioNotes.put({
                    id: `session-audio-${completedSession.startedAt}`,
                    ownerId: (await currentUserId()) ?? "guest",
                    title: `Resumo em audio - ${subjects.find((item) => item.id === completedSession.subjectId)?.name || "Estudo"}`,
                    subjectId: completedSession.subjectId,
                    sessionStartedAt: completedSession.startedAt,
                    date: new Date().toISOString(),
                    blob: recording,
                  });
                }
                finish(
                  summary ||
                    "Resumo gravado em áudio na biblioteca de estudos.",
                  questions,
                  correct,
                );
                setFinishOpen(false);
                setQuestions(0);
                setCorrect(0);
                setSessionAudio(null);
                latestAudio.current = null;
                setIslandMessage("");
              } catch (error) {
                setIslandMessage(
                  error instanceof Error
                    ? error.message
                    : "Nao foi possivel salvar o audio. A gravacao foi mantida para tentar novamente.",
                );
              } finally {
                savingAudio.current = false;
                setSaving(false);
              }
            })();
          }}
        >
          {islandMessage && (
            <p id="session-recording-feedback" role="alert">
              {islandMessage}
            </p>
          )}
          <div className={styles.sessionSummary}>
            <ClockIcon />
            <span>Tempo dedicado</span>
            <strong>
              {active
                ? formatDuration(elapsedSeconds(active, now))
                : "00:00:00"}
            </strong>
          </div>
          <div className={styles.summaryEntry}>
            <label htmlFor="session-learning-summary">
              O que você aprendeu?
              <textarea
                id="session-learning-summary"
                name="summary"
                rows={4}
                placeholder="Escreva um resumo ou grave uma nota de voz…"
                onChange={() => setIslandMessage("")}
              />
            </label>
            <GlassIconButton
              id="session-audio-record-button"
              disabled={saving}
              type="button"
              aria-label={
                audioRecording
                  ? "Parar gravação de áudio"
                  : "Gravar resumo em áudio"
              }
              aria-pressed={audioRecording}
              data-recording={audioRecording}
              onClick={() => void toggleSessionAudioRecording()}
            >
              {audioRecording ? <Square size={17} /> : <Mic size={18} />}
            </GlassIconButton>
          </div>
          <p className={styles.summaryAudioHint} role="status">
            {audioRecording
              ? "Gravando… toque no microfone para finalizar."
              : sessionAudio
                ? "Áudio gravado e pronto para salvar com a sessão."
                : "Você pode escrever um resumo ou gravar uma nota de voz."}
          </p>
          <div className="form-row">
            <label>
              Questões realizadas
              <input
                id="session-questions"
                type="number"
                min="0"
                required
                value={questions}
                onChange={(e) => {
                  const n = Math.max(0, Number(e.target.value));
                  setQuestions(n);
                  setCorrect(Math.min(correct, n));
                }}
              />
            </label>
            <label>
              Acertos
              <input
                id="session-correct"
                type="number"
                min="0"
                max={questions}
                required
                value={correct}
                onChange={(e) => setCorrect(Number(e.target.value))}
              />
            </label>
          </div>
          <p className="form-hint">
            {questions - correct} erros ·{" "}
            {questions ? Math.round((correct / questions) * 100) : 0}% de
            aproveitamento
          </p>
          <GlassButton
            id="session-delete-from-finish"
            disabled={saving || audioRecording}
            type="button"
            onClick={() => {
              useStudyStore.setState({ active: null });
              setFinishOpen(false);
            }}
          >
            Excluir sessão
          </GlassButton>
          <GlassButton
            id="session-save-button"
            disabled={saving}
            type="submit"
            variant="primary"
          >
            Salvar sessão
          </GlassButton>
        </form>
      </GlassModal>
    </>
  );
}
function ClockIcon() {
  return <Timer size={20} />;
}
