import { useState } from "react";
import {
  BookOpen,
  Database,
  FileText,
  Globe,
  Monitor,
  Sun,
  UserRound,
} from "lucide-react";
import { useStudyStore } from "../../store/useStudyStore";
import GoalEditor from "../Goals/GoalEditor";
import StudyShortcuts from "../Goals/StudyShortcuts";
import { GlassButton, GlassModal } from "../Glass/Glass";
import SettingsPanel from "./SettingsPanel";
import styles from "./SiteSettingsMenu.module.css";

type SettingsSection =
  "objective" | "shortcuts" | "profile" | "appearance" | "study" | "data";

const settingsSections: {
  id: SettingsSection;
  label: string;
  icon: typeof FileText;
  group: "edital" | "site";
}[] = [
  {
    id: "objective",
    label: "Edital e matérias",
    icon: FileText,
    group: "edital",
  },
  { id: "shortcuts", label: "Atalhos de estudo", icon: Globe, group: "edital" },
  { id: "profile", label: "Perfil e conta", icon: UserRound, group: "site" },
  { id: "appearance", label: "Aparência", icon: Monitor, group: "site" },
  { id: "study", label: "Ritmo de estudo", icon: Sun, group: "site" },
  { id: "data", label: "Dados e backup", icon: Database, group: "site" },
];

export default function SiteSettingsMenu({ onClose }: { onClose: () => void }) {
  const { goal, subjectGroups, subjects } = useStudyStore();
  const [section, setSection] = useState<SettingsSection>("objective");
  const [goalEditorOpen, setGoalEditorOpen] = useState(false);

  const navigation = (
    <nav
      id="site-settings-navigation"
      className={styles.navigation}
      aria-label="Seções de configuração do site"
    >
      <h3 id="site-settings-edital-heading">Meu edital</h3>
      {settingsSections
        .filter((item) => item.group === "edital")
        .map(({ id, label, icon: Icon }) => (
          <button
            id={`site-settings-nav-${id}`}
            key={id}
            type="button"
            aria-pressed={section === id}
            onClick={() => setSection(id)}
          >
            <Icon size={16} /> {label}
          </button>
        ))}
      <h3 id="site-settings-site-heading">Configurações do site</h3>
      {settingsSections
        .filter((item) => item.group === "site")
        .map(({ id, label, icon: Icon }) => (
          <button
            id={`site-settings-nav-${id}`}
            key={id}
            type="button"
            aria-pressed={section === id}
            onClick={() => setSection(id)}
          >
            <Icon size={16} /> {label}
          </button>
        ))}
    </nav>
  );

  return (
    <>
      <GlassModal
        id="site-settings-menu"
        title="Menu Edital e configurações"
        description="Gerencie seu edital, perfil, aparência, rotina de estudo e dados do Espaço Lufano."
        open
        onClose={onClose}
        navigation={navigation}
      >
        <div id="site-settings-content" className={styles.content}>
          {section === "objective" && (
            <section
              id="site-settings-objective-section"
              className={styles.objective}
              aria-labelledby="site-settings-objective-title"
            >
              <h2 id="site-settings-objective-title">Edital e matérias</h2>
              <p>
                Configure seu concurso, organize grupos e matérias e revise os
                tópicos que orientam seu plano de estudos.
              </p>
              <div className={styles.objectiveSummary}>
                <strong>
                  {goal.title || "Objetivo ainda não configurado"}
                </strong>
                <span>{goal.institution}</span>
                <span>
                  {subjectGroups.length} grupos · {subjects.length} matérias
                </span>
              </div>
              <GlassButton
                id="site-settings-edit-objective"
                variant="primary"
                onClick={() => setGoalEditorOpen(true)}
              >
                <BookOpen size={15} /> Editar edital e matérias
              </GlassButton>
            </section>
          )}
          {section === "shortcuts" && <StudyShortcuts />}
          {(section === "profile" ||
            section === "appearance" ||
            section === "study" ||
            section === "data") && (
            <SettingsPanel
              key={section}
              section={section}
              idPrefix={`site-settings-${section}`}
            />
          )}
        </div>
      </GlassModal>
      {goalEditorOpen && (
        <GoalEditor onClose={() => setGoalEditorOpen(false)} />
      )}
    </>
  );
}
