import { useState } from "react";
import {
  Banknote,
  BriefcaseBusiness,
  Layers,
  Pencil,
  ScrollText,
} from "lucide-react";
import { GlassIconButton, GlassPanel } from "../Glass/Glass";
import SubjectGroups from "./SubjectGroups";
import GoalEditor from "./GoalEditor";
import styles from "./GoalsPanel.module.css";
import { useStudyStore } from "../../store/useStudyStore";
import InstitutionEmblem from "./InstitutionEmblem";
import StudyShortcuts from "./StudyShortcuts";
import StudyMotivation from "../Performance/StudyMotivation";
export default function GoalsPanel() {
  const goal = useStudyStore((state) => state.goal);
  const [edit, setEdit] = useState(false);
  return (
    <GlassPanel id="study-goals-panel" className={styles.panel}>
      <section
        id="study-goal-overview"
        className={styles.overview}
        aria-labelledby="study-goal-institution"
      >
        <GlassIconButton
          id="study-goal-edit"
          aria-label="Editar objetivo, grupos e matérias"
          onClick={() => setEdit(true)}
        >
          <Pencil size={16} />
        </GlassIconButton>
        <div className={styles.goalHeading}>
          <InstitutionEmblem goal={goal} />
          <h2 id="study-goal-institution">{goal.institution}</h2>
        </div>
        <div id="study-goal-details" className={styles.goalDetails}>
          <p>
            <ScrollText size={16} aria-hidden="true" /> Concurso: {goal.title}{" "}
            {goal.year}
          </p>
          <p>
            <BriefcaseBusiness size={16} aria-hidden="true" /> Cargo:{" "}
            {goal.role}
          </p>
          <p>
            <Layers size={16} aria-hidden="true" /> Banca: {goal.board}
          </p>
          <div className={styles.salaryRow}>
            <span>
              <Banknote size={17} aria-hidden="true" /> Salário inicial
            </span>
            <strong id="study-goal-salary">
              {goal.salary ? `R$ ${goal.salary}` : "A definir"}
            </strong>
          </div>
        </div>
      </section>
      <StudyMotivation />
      <div
        id="active-study-goal-slot"
        className={styles.activeStudySlot}
        aria-live="polite"
      />
      <SubjectGroups />
      <StudyShortcuts />
      {edit && <GoalEditor onClose={() => setEdit(false)} />}
    </GlassPanel>
  );
}
