import { useEffect, useState } from "react";
import { Flame, Target } from "lucide-react";
import { useStudyStore } from "../../store/useStudyStore";
import { usePet } from "../../hooks/usePet";
import { getStudyMotivation } from "../../lib/studyMotivation";
import {
  defaultLevelGoals,
  getProfileLevelProgress,
  getProfileMetrics,
  profileFrameTiers,
} from "../../lib/profileFrames";
import styles from "./StudyMotivation.module.css";

export default function StudyMotivation() {
  const { sessions, mockExams, dailyQuestionRecords, preferences } =
    useStudyStore();
  const { pet, error } = usePet();
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 60000);
    return () => window.clearInterval(timer);
  }, []);
  const { streak, todaySeconds } = getStudyMotivation(sessions, now);
  const metrics = getProfileMetrics(sessions, mockExams, dailyQuestionRecords);
  const { unlockedFrames } = getProfileLevelProgress(
    metrics,
    preferences.levelGoals ?? defaultLevelGoals,
  );
  const dailyTarget = Math.max(0, preferences.dailyHours * 60);
  const todayMinutes = Math.floor(todaySeconds / 60);
  const achievement = profileFrameTiers.find(
    (frame) => frame.id === unlockedFrames.at(-1),
  );
  return (
    <section
      id="study-motivation"
      className={styles.summary}
      aria-label="Sua evolução nos estudos"
    >
      <div className={styles.metric}>
        <div className={styles.heading}>
          <Flame size={17} aria-hidden="true" />
          <strong>Sequência</strong>
          <span>
            {streak} {streak === 1 ? "dia" : "dias"}
          </span>
        </div>
      </div>
      <div className={styles.metric}>
        <div className={styles.heading}>
          <Target size={17} aria-hidden="true" />
          <strong>Meta diária</strong>
          <span>
            {dailyTarget > 0
              ? `${Math.min(100, Math.floor((todayMinutes / dailyTarget) * 100))}%`
              : "Definir"}
          </span>
        </div>
        {dailyTarget > 0 ? (
          <progress
            id="study-daily-progress"
            aria-label="Meta diária de estudo"
            max={dailyTarget}
            value={Math.min(todayMinutes, dailyTarget)}
          />
        ) : (
          <small>Defina sua meta nas configurações.</small>
        )}
      </div>
      <details id="study-motivation-details">
        <summary>
          <span>Conquistas e XP</span>
        </summary>
        <p>
          Sequência de dias com estudos concluídos. Estude hoje para manter o
          ritmo.
        </p>
        <p>
          <strong>XP do pet:</strong>{" "}
          {error
            ? "indisponível"
            : pet
              ? pet.xp.toLocaleString("pt-BR")
              : "carregando…"}
        </p>
        <p>
          <strong>Moldura conquistada:</strong> {achievement?.name ?? "Nível 1"}
        </p>
        <small>
          O nível de estudo exige completar as três metas. O XP do pet tem sua
          própria progressão.
        </small>
      </details>
    </section>
  );
}
