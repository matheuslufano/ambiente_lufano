import { useProfileName } from "../../hooks/useProfileName";
import { lazy, Suspense, useEffect, useState } from "react";
import { X } from "lucide-react";
import { useStudyStore } from "../../store/useStudyStore";
import { useStudyRewards } from "../../hooks/useStudyRewards";
import type { Tool } from "../Dock/StudyDock";
import {
  GlassButton,
  GlassIconButton,
  GlassModal,
  GlassPanel,
} from "../Glass/Glass";
import ProfileSummary, { type ProfileMetric } from "./ProfileSummary";
import styles from "./PerformancePanel.module.css";
import contentStyles from "./SidebarContent.module.css";
import type { LevelGoals, ProfileFrame } from "../../types";
import { useShallow } from "zustand/react/shallow";
import {
  defaultLevelGoals,
  getProfileMetrics,
  getProfileLevelProgress,
  getUnlockedProfileFrames,
  profileFrameTiers,
} from "../../lib/profileFrames";
const PetGame = lazy(() => import("../pet/PetGame"));
const StudyPerformance = lazy(() => import("./StudyPerformance"));
const StudyHistory = lazy(() => import("./StudyHistory"));
const DailyQuestionScreen = lazy(() => import("./DailyQuestionScreen"));
const tools = {
  pomodoro: lazy(() => import("../Pomodoro/PomodoroPanel")),
  audio: lazy(() => import("../Tools/AudioPanel")),
  notebooks: lazy(() => import("../Tools/NotebooksPanel")),
  flashcards: lazy(() => import("../Tools/FlashcardsPanel")),
  settings: lazy(() => import("../Tools/SettingsPanel")),
};
export default function PerformancePanel({
  onSettings,
  tool,
  onCloseTool,
  onStudy,
  onOpenNotebook,
}: {
  onSettings: () => void;
  tool: Tool;
  onCloseTool: () => void;
  onStudy: () => void;
  onOpenNotebook: (subjectId: string, destination: "records" | "notes") => void;
}) {
  const {
    preferences,
    sessions,
    mockExams,
    dailyQuestionRecords,
    setPreferences,
  } = useStudyStore(
    useShallow((state) => ({
      preferences: state.preferences,
      sessions: state.sessions,
      mockExams: state.mockExams,
      dailyQuestionRecords: state.dailyQuestionRecords,
      setPreferences: state.setPreferences,
    })),
  );
  const profileName = useProfileName();
  const [selectedMetric, setSelectedMetric] =
    useState<ProfileMetric>("questions");
  const [levelOpen, setLevelOpen] = useState(false);
  const [draftGoals, setDraftGoals] = useState({
    questions: String(defaultLevelGoals.questions),
    studyHours: String(defaultLevelGoals.studyHours),
    exams: String(defaultLevelGoals.exams),
  });
  const [draftFrame, setDraftFrame] = useState<ProfileFrame>(
    profileFrameTiers[0].id,
  );
  const metrics = getProfileMetrics(sessions, mockExams, dailyQuestionRecords);
  const goalNumbers: LevelGoals = {
    questions: Math.max(1, Number(draftGoals.questions) || 1),
    studyHours: Math.max(1, Number(draftGoals.studyHours) || 1),
    exams: Math.max(1, Number(draftGoals.exams) || 1),
  };
  const { level, nextGoals, unlockedFrames } = getProfileLevelProgress(
    metrics,
    goalNumbers,
  );
  const effectiveFrame = unlockedFrames.includes(draftFrame)
    ? draftFrame
    : (unlockedFrames.at(-1) ?? profileFrameTiers[0].id);
  const petOpen = tool === "pet";
  const [visited, setVisited] = useState<(keyof typeof tools)[]>([]);
  const rewardError = useStudyRewards();
  useEffect(() => {
    if (!levelOpen) return;
    const goals = preferences.levelGoals ?? defaultLevelGoals;
    setDraftGoals({
      questions: String(goals.questions),
      studyHours: String(goals.studyHours),
      exams: String(goals.exams),
    });
    const availableFrames = getUnlockedProfileFrames(metrics, goals);
    setDraftFrame(
      preferences.profileFrame &&
        availableFrames.includes(preferences.profileFrame)
        ? preferences.profileFrame
        : (availableFrames.at(-1) ?? profileFrameTiers[0].id),
    );
  }, [levelOpen, preferences.levelGoals, preferences.profileFrame]);
  function selectMetric(metric: ProfileMetric) {
    setSelectedMetric(metric);
    onCloseTool();
  }
  useEffect(() => {
    if (tool && tool !== "pet") {
      setVisited((current) =>
        current.includes(tool) ? current : [...current, tool],
      );
    }
  }, [tool]);
  return (
    <GlassPanel
      id="performance-panel"
      className={`${styles.panel} ${tool === "audio" || tool === "flashcards" ? styles.toolExpanded : ""}`}
    >
      <div hidden={petOpen || tool === "audio" || tool === "flashcards"}>
        <ProfileSummary
          onSettings={onSettings}
          selectedMetric={selectedMetric}
          onMetricChange={selectMetric}
        />
      </div>

      <div
        data-tool={tool || undefined}
        id="sidebar-white-content"
        className={contentStyles.content}
        data-chart-page={!petOpen && !tool}
        data-pet-expanded={petOpen}
        data-tool-expanded={tool === "audio" || tool === "flashcards"}
      >
        {petOpen && (
          <div className={contentStyles.petClose}>
            <GlassIconButton
              id="sidebar-close-pet"
              aria-label="Fechar Pet e voltar ao perfil"
              onClick={onCloseTool}
            >
              <X size={18} />
            </GlassIconButton>
          </div>
        )}
        <Suspense
          fallback={
            <p className="form-hint" role="status">
              Preparando seu espaço…
            </p>
          }
        >
          {petOpen && (
            <div id="pet-screen-viewport" className={contentStyles.petViewport}>
              <PetGame onStudy={onStudy} rewardError={rewardError} />
            </div>
          )}
          <div
            hidden={petOpen || !!tool}
          >
            {selectedMetric === "questions" ? (
                <DailyQuestionScreen />
              ) : selectedMetric === "level" ? (
                <section
                  id="profile-level-screen"
                  className={styles.levelScreen}
                  aria-labelledby="profile-level-screen-title"
                >
                  <header className={styles.metricScreenHeading}>
                    <div>
                      <span>NÍVEL {level}</span>
                      <h2 id="profile-level-screen-title">
                        Sua próxima conquista
                      </h2>
                    </div>
                    <strong>Nv. {level + 1}</strong>
                  </header>
                  <p>
                    Complete as três metas para liberar o próximo nível e novas
                    molduras.
                  </p>
                  <div className={styles.levelScreenGoals}>
                    <label>
                      <span>Questões</span>
                      <strong>
                        {metrics.questions.toLocaleString("pt-BR")} / {nextGoals.questions.toLocaleString("pt-BR")}
                      </strong>
                      <progress max={nextGoals.questions} value={Math.min(metrics.questions, nextGoals.questions)} />
                    </label>
                    <label>
                      <span>Horas estudadas</span>
                      <strong>
                        {metrics.studyHours.toLocaleString("pt-BR", { maximumFractionDigits: 1 })} / {nextGoals.studyHours} h
                      </strong>
                      <progress max={nextGoals.studyHours} value={Math.min(metrics.studyHours, nextGoals.studyHours)} />
                    </label>
                    <label>
                      <span>Simulados concluídos</span>
                      <strong>{metrics.exams} / {nextGoals.exams}</strong>
                      <progress max={nextGoals.exams} value={Math.min(metrics.exams, nextGoals.exams)} />
                    </label>
                  </div>
                  <GlassButton
                    id="profile-level-open-settings"
                    type="button"
                    onClick={() => setLevelOpen(true)}
                  >
                    Ajustar metas e moldura
                  </GlassButton>
                </section>
              ) : (
                <StudyPerformance
                  onStudy={onStudy}
                  mode={selectedMetric === "time" ? "time" : "performance"}
                  activeMetric={selectedMetric}
                />
              )}
            {selectedMetric === "exams" && (
              <StudyHistory exams />
            )}
            {selectedMetric === "time" && (
              <StudyHistory onOpenNotebook={onOpenNotebook} />
            )}
          </div>
          {visited.map((id) => {
            const Component = tools[id];
            return (
              <div
                hidden={tool !== id}
                key={id}
                className={`${contentStyles.toolPage} ${id === "audio" || id === "flashcards" ? contentStyles.fullHeightToolPage : ""}`}
              >
                <div className={contentStyles.toolHeading}>
                  <span>
                    {id === "pomodoro"
                      ? "Pomodoro"
                      : id === "audio"
                        ? "Biblioteca de áudio"
                        : id === "flashcards"
                          ? "Flashcards"
                          : "Ferramenta de estudo"}
                  </span>
                  <GlassIconButton
                    id={`sidebar-close-${id}`}
                    aria-label="Fechar ferramenta e voltar à aba"
                    onClick={onCloseTool}
                  >
                    <X size={17} />
                  </GlassIconButton>
                </div>
                <Component />
              </div>
            );
          })}
        </Suspense>
      </div>
      <GlassModal
        id="profile-level-modal"
        title="Nível e molduras"
        open={levelOpen}
        onClose={() => setLevelOpen(false)}
      >
        <form
          id="profile-level-form"
          className={styles.levelDialog}
          onSubmit={(event) => {
            event.preventDefault();
            const goals = {
              questions: Number(draftGoals.questions),
              studyHours: Number(draftGoals.studyHours),
              exams: Number(draftGoals.exams),
            };
            if (
              Object.values(goals).some(
                (value) => !Number.isSafeInteger(value) || value < 1,
              )
            )
              return;
            setPreferences({
              levelGoals: goals,
              profileFrame: unlockedFrames.includes(draftFrame)
                ? draftFrame
                : (unlockedFrames.at(-1) ?? profileFrameTiers[0].id),
            });
            setLevelOpen(false);
          }}
        >
          <p className="form-hint" role="status">
            Molduras de perfil são desbloqueadas ao atingir as metas de estudo.
          </p>
          <div className={styles.levelGoalGrid}>
            <label>
              Meta de questões
              <input
                id="level-goal-questions"
                type="number"
                min="1"
                step="1"
                required
                value={draftGoals.questions}
                onChange={(event) =>
                  setDraftGoals((current) => ({
                    ...current,
                    questions: event.target.value,
                  }))
                }
              />
            </label>
            <label>
              Meta de estudo (h)
              <input
                id="level-goal-hours"
                type="number"
                min="1"
                step="1"
                required
                value={draftGoals.studyHours}
                onChange={(event) =>
                  setDraftGoals((current) => ({
                    ...current,
                    studyHours: event.target.value,
                  }))
                }
              />
            </label>
            <label>
              Meta de simulados
              <input
                id="level-goal-exams"
                type="number"
                min="1"
                step="1"
                required
                value={draftGoals.exams}
                onChange={(event) =>
                  setDraftGoals((current) => ({
                    ...current,
                    exams: event.target.value,
                  }))
                }
              />
            </label>
          </div>
          <div
            id="profile-level-progress"
            className={styles.levelGoalProgress}
            aria-label="Progresso acumulado para o próximo nível"
          >
            <strong id="profile-current-level" aria-live="polite">
              Nível {level} · metas acumuladas para o nível {level + 1}
            </strong>
            <span>
              Questões: {metrics.questions.toLocaleString("pt-BR")} /{" "}
              {nextGoals.questions.toLocaleString("pt-BR")}
            </span>
            <progress
              id="profile-questions-progress"
              aria-label="Questões para o próximo nível"
              max={nextGoals.questions}
              value={Math.min(metrics.questions, nextGoals.questions)}
            />
            <span>
              Tempo:{" "}
              {metrics.studyHours.toLocaleString("pt-BR", {
                maximumFractionDigits: 1,
              })}{" "}
              / {nextGoals.studyHours} h
            </span>
            <progress
              id="profile-hours-progress"
              aria-label="Horas para o próximo nível"
              max={nextGoals.studyHours}
              value={Math.min(metrics.studyHours, nextGoals.studyHours)}
            />
            <span>
              Simulados: {metrics.exams} / {nextGoals.exams}
            </span>
            <progress
              id="profile-exams-progress"
              aria-label="Simulados para o próximo nível"
              max={nextGoals.exams}
              value={Math.min(metrics.exams, nextGoals.exams)}
            />
          </div>
          <div
            id="profile-frame-grid"
            className={styles.levelFrameGrid}
            aria-label="Molduras disponíveis"
          >
            {profileFrameTiers.map((frame) => {
              const isUnlocked = unlockedFrames.includes(frame.id);
              return (
                <button
                  key={frame.id}
                  id={`profile-frame-${frame.id}`}
                  className={styles.levelFrameChoice}
                  type="button"
                  data-rank={frame.id}
                  aria-pressed={effectiveFrame === frame.id}
                  disabled={!isUnlocked}
                  onClick={() => setDraftFrame(frame.id)}
                >
                  <span
                    className={styles.levelFramePreview}
                    data-rank={frame.id}
                    aria-hidden="true"
                  >
                    <span>{profileName.slice(0, 1).toUpperCase()}</span>
                    <img
                      src={frame.imageUrl}
                      alt=""
                      loading="lazy"
                      referrerPolicy="no-referrer"
                    />
                  </span>
                  <span className={styles.levelFrameInfo}>
                    <strong>{frame.name}</strong>
                    <small>{isUnlocked ? "Desbloqueada" : "Bloqueada"}</small>
                    <span
                      id={`profile-frame-requirements-${frame.id}`}
                      className={styles.levelFrameRequirements}
                    >
                      {frame.multiplier === 0 ? (
                        <span>Moldura inicial · sem metas</span>
                      ) : (
                        <>
                          <span>
                            {(
                              goalNumbers.questions * frame.multiplier
                            ).toLocaleString("pt-BR")}{" "}
                            questões
                          </span>
                          <span>
                            {(
                              goalNumbers.studyHours * frame.multiplier
                            ).toLocaleString("pt-BR")}{" "}
                            h de estudo
                          </span>
                          <span>
                            {(
                              goalNumbers.exams * frame.multiplier
                            ).toLocaleString("pt-BR")}{" "}
                            simulados
                          </span>
                        </>
                      )}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
          <div className={styles.levelDialogActions}>
            <GlassButton
              id="profile-level-cancel"
              type="button"
              onClick={() => setLevelOpen(false)}
            >
              Cancelar
            </GlassButton>
            <GlassButton
              id="profile-level-save"
              type="submit"
              variant="primary"
            >
              Salvar metas e moldura
            </GlassButton>
          </div>
        </form>
      </GlassModal>
    </GlassPanel>
  );
}
