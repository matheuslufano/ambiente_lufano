import { useProfileName } from "../../hooks/useProfileName";
import { useStudyStore } from "../../store/useStudyStore";
import { useVisualAsset } from "../../hooks/useVisualAsset";
import {
  defaultLevelGoals,
  getProfileMetrics,
  getProfileLevelProgress,
  profileFrameTiers,
} from "../../lib/profileFrames";

import styles from "./PerformancePanel.module.css";
import { useShallow } from "zustand/react/shallow";

export type ProfileMetric = "questions" | "time" | "exams" | "level";

export default function ProfileSummary({
  onSettings,
  selectedMetric = "time",
  onMetricChange = () => {},
}: {
  onSettings: () => void;
  selectedMetric?: ProfileMetric;
  onMetricChange?: (metric: ProfileMetric) => void;
}) {
  const { preferences, sessions, mockExams, dailyQuestionRecords } =
    useStudyStore(
      useShallow((state) => ({
        preferences: state.preferences,
        sessions: state.sessions,
        mockExams: state.mockExams,
        dailyQuestionRecords: state.dailyQuestionRecords,
      })),
    );
  const profileName = useProfileName();
  const { url: avatar } = useVisualAsset("avatar");
  const metrics = getProfileMetrics(sessions, mockExams, dailyQuestionRecords);
  const goals = preferences.levelGoals ?? defaultLevelGoals;
  const { level, unlockedFrames } = getProfileLevelProgress(metrics, goals);
  const levelProgress = Math.max(
    0,
    Math.min(
      1,
      Math.min(
        metrics.questions / (goals.questions * level),
        metrics.studyHours / (goals.studyHours * level),
        metrics.exams / (goals.exams * level),
      ) *
        level -
        (level - 1),
    ),
  );
  const selectedFrameId =
    preferences.profileFrame &&
    unlockedFrames.includes(preferences.profileFrame)
      ? preferences.profileFrame
      : (unlockedFrames.at(-1) ?? profileFrameTiers[0].id);
  const frame =
    profileFrameTiers.find((item) => item.id === selectedFrameId) ??
    profileFrameTiers[0];
  const questions = metrics.questions;
  const duration = sessions.reduce((sum, s) => sum + s.duration, 0);
  return (
    <>
      <div className={styles.profile}>
        <div
          className={styles.avatarFrame}
          data-rank={frame.id}
          aria-label={`Moldura de estudo nível ${frame.level}; nível de estudo ${level}`}
        >
          <button
            id="profile-avatar"
            aria-label="Personalizar perfil"
            onClick={onSettings}
            className={styles.avatar}
          >
            {avatar ? (
              <img src={avatar} alt={`Foto de ${profileName || "perfil"}`} />
            ) : (
              profileName
                .split(" ")
                .slice(0, 2)
                .map((n) => n[0])
                .join("")
            )}
          </button>
          <img
            className={styles.avatarFrameArtwork}
            src={frame.imageUrl}
            alt=""
            aria-hidden="true"
            referrerPolicy="no-referrer"
            fetchPriority="high"
          />
          <span className={styles.avatarLevel}>Nv. {level}</span>
        </div>
        <div className={styles.profileDetails}>
          <h2 id="profile-user-name">{profileName || "Seu perfil"}</h2>
          <div className={styles.profileProgress}>
            <progress
              id="profile-level-progress-bar"
              aria-label={`Progresso das metas para o nível ${level + 1}`}
              max={1}
              value={levelProgress}
            />
            <span>
              {Math.floor(levelProgress * 100)}% · Nv. {level + 1}
            </span>
          </div>
        </div>
      </div>
      <div className={styles.metrics}>
        <button
          id="profile-metric-questions"
          type="button"
          aria-pressed={selectedMetric === "questions"}
          onClick={() => onMetricChange("questions")}
        >
          <span>Questões</span>
          <strong>{questions.toLocaleString("pt-BR")}</strong>
        </button>
        <button
          id="profile-metric-time"
          type="button"
          aria-pressed={selectedMetric === "time"}
          onClick={() => onMetricChange("time")}
        >
          <span>Tempo</span>
          <strong>
            {(duration / 3600).toLocaleString("pt-BR", {
              maximumFractionDigits: 1,
            })}
            <small> h</small>
          </strong>
        </button>
        <button
          id="profile-metric-exams"
          type="button"
          aria-pressed={selectedMetric === "exams"}
          onClick={() => onMetricChange("exams")}
        >
          <span>Simulados</span>
          <strong>{mockExams.length}</strong>
        </button>
        <button
          id="profile-metric-level"
          type="button"
          aria-pressed={selectedMetric === "level"}
          aria-label="Abrir metas e molduras de nível"
          onClick={() => onMetricChange("level")}
        >
          <span>Nível</span>
          <strong>Nv. {level}</strong>
        </button>
      </div>
    </>
  );
}
