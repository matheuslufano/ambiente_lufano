import { useMemo, useState } from "react";
import { Check, Clock3, Pencil, RotateCcw, X } from "lucide-react";
import { useShallow } from "zustand/react/shallow";
import { dateKey, formatDuration } from "../../lib/time";
import { useStudyStore } from "../../store/useStudyStore";
import type { DailyQuestionRecord, MockExam, StudySession } from "../../types";
import { GlassButton, GlassIconButton, GlassModal } from "../Glass/Glass";
import styles from "./StudyRecordsManager.module.css";

type DailyEntry =
  | { kind: "session"; id: string; date: string; title: string; session: StudySession }
  | { kind: "questions"; id: string; date: string; title: string; record: DailyQuestionRecord }
  | { kind: "exam"; id: string; date: string; title: string; exam: MockExam };

type DailyGroup = { date: string; entries: DailyEntry[]; questions: number; seconds: number };

export default function StudyRecordsManager({ idPrefix }: { idPrefix: string }) {
  const {
    sessions,
    dailyQuestionRecords,
    mockExams,
    subjects,
    updateSession,
    updateDailyQuestionRecord,
    updateMockExam,
    resetDailyQuestionAndTimeValues,
  } = useStudyStore(
    useShallow((state) => ({
      sessions: state.sessions,
      dailyQuestionRecords: state.dailyQuestionRecords,
      mockExams: state.mockExams,
      subjects: state.subjects,
      updateSession: state.updateSession,
      updateDailyQuestionRecord: state.updateDailyQuestionRecord,
      updateMockExam: state.updateMockExam,
      resetDailyQuestionAndTimeValues: state.resetDailyQuestionAndTimeValues,
    })),
  );
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState({ questions: "", correct: "", minutes: "" });
  const [confirmReset, setConfirmReset] = useState(false);
  const [message, setMessage] = useState("");

  const groups = useMemo(() => {
    const entries: DailyEntry[] = [
      ...sessions.map((session): DailyEntry => ({
        kind: "session",
        id: `session:${session.id}`,
        date: session.date,
        title: session.topic || subjects.find((subject) => subject.id === session.subjectId)?.name || "Sessão de estudo",
        session,
      })),
      ...dailyQuestionRecords.map((record): DailyEntry => ({
        kind: "questions",
        id: `questions:${record.id}`,
        date: record.date,
        title: subjects.find((subject) => subject.id === record.subjectId)?.name || "Questões registradas",
        record,
      })),
      ...mockExams.map((exam): DailyEntry => ({
        kind: "exam",
        id: `exam:${exam.id}`,
        date: dateKey(new Date(exam.completedAt)),
        title: exam.title,
        exam,
      })),
    ];
    const byDate = new Map<string, DailyEntry[]>();
    for (const entry of entries) {
      const dayEntries = byDate.get(entry.date) ?? [];
      dayEntries.push(entry);
      byDate.set(entry.date, dayEntries);
    }
    return [...byDate.entries()]
      .map(([date, dayEntries]): DailyGroup => ({
        date,
        entries: dayEntries.sort((left, right) => left.title.localeCompare(right.title, "pt-BR")),
        questions: dayEntries.reduce((sum, entry) => sum + (
          entry.kind === "session" ? entry.session.questions :
            entry.kind === "questions" ? entry.record.questions : entry.exam.total
        ), 0),
        seconds: dayEntries.reduce((sum, entry) => sum + (entry.kind === "session" ? entry.session.duration : 0), 0),
      }))
      .sort((left, right) => right.date.localeCompare(left.date));
  }, [sessions, dailyQuestionRecords, mockExams, subjects]);

  function beginEdit(entry: DailyEntry) {
    setEditingId(entry.id);
    if (entry.kind === "session") {
      setDraft({
        questions: String(entry.session.questions),
        correct: String(entry.session.correct),
        minutes: String(Math.round(entry.session.duration / 60 * 10) / 10),
      });
    } else if (entry.kind === "questions") {
      setDraft({ questions: String(entry.record.questions), correct: String(entry.record.correct), minutes: "" });
    } else {
      setDraft({ questions: String(entry.exam.total), correct: String(entry.exam.correct), minutes: "" });
    }
  }

  function saveEntry(entry: DailyEntry) {
    const questions = Number(draft.questions);
    const correct = Number(draft.correct);
    if (!Number.isSafeInteger(questions) || questions < 0 || !Number.isSafeInteger(correct) || correct < 0 || correct > questions) {
      setMessage("Informe números válidos; os acertos não podem superar as questões.");
      return;
    }
    let saved = true;
    if (entry.kind === "session") {
      const minutes = Number(draft.minutes);
      if (!Number.isFinite(minutes) || minutes < 0 || minutes > 1440) {
        setMessage("Informe o tempo entre 0 e 1.440 minutos.");
        return;
      }
      updateSession(entry.session.id, {
        summary: entry.session.summary,
        questions,
        correct,
        duration: Math.round(minutes * 60),
      });
    } else if (entry.kind === "questions") {
      saved = updateDailyQuestionRecord(entry.record.id, { questions, correct });
    } else {
      saved = updateMockExam(entry.exam.id, {
        title: entry.exam.title,
        total: questions,
        correct,
        coverColor: entry.exam.coverColor ?? "#d8e5d3",
      });
    }
    if (!saved) {
      setMessage("Não foi possível salvar. Confira os valores e tente novamente.");
      return;
    }
    setEditingId(null);
    setMessage("Registro atualizado.");
  }

  return (
    <section id={`${idPrefix}-daily-records`} className={styles.manager} aria-labelledby={`${idPrefix}-daily-records-title`}>
      <div className={styles.heading}>
        <div>
          <h4 id={`${idPrefix}-daily-records-title`}>Registros diários</h4>
          <p>Edite questões e tempo em cada registro salvo.</p>
        </div>
        <GlassButton
          id={`${idPrefix}-reset-daily-metrics`}
          type="button"
          variant="danger"
          onClick={() => setConfirmReset(true)}
        >
          <RotateCcw size={14} /> Zerar questões e tempo
        </GlassButton>
      </div>
      {message && <p className={styles.message} role="status">{message}</p>}
      {!groups.length ? (
        <p className={styles.empty}>Ainda não há questões ou tempo registrados.</p>
      ) : (
        <div className={styles.days}>
          {groups.map((group) => (
            <details key={group.date} className={styles.day}>
              <summary id={`${idPrefix}-daily-record-day-${group.date}`}>
                <strong>{new Date(`${group.date}T12:00:00`).toLocaleDateString("pt-BR", { dateStyle: "long" })}</strong>
                <span>{group.questions.toLocaleString("pt-BR")} questões</span>
                <span><Clock3 size={13} /> {formatDuration(group.seconds)}</span>
              </summary>
              <div className={styles.entries}>
                {group.entries.map((entry) => (
                  <article key={entry.id} className={styles.entry} data-entry-kind={entry.kind}>
                    <div className={styles.entryInfo}>
                      <strong>{entry.title}</strong>
                      <span>{entry.kind === "session" ? "Sessão de estudo" : entry.kind === "questions" ? "Questões do dia" : "Simulado"}</span>
                    </div>
                    {editingId === entry.id ? (
                      <div className={styles.editor}>
                        <label>
                          Questões
                          <input type="number" min="0" step="1" value={draft.questions} onChange={(event) => setDraft((current) => ({ ...current, questions: event.target.value }))} />
                        </label>
                        <label>
                          Acertos
                          <input type="number" min="0" max={draft.questions || undefined} step="1" value={draft.correct} onChange={(event) => setDraft((current) => ({ ...current, correct: event.target.value }))} />
                        </label>
                        {entry.kind === "session" && (
                          <label>
                            Tempo (minutos)
                            <input type="number" min="0" max="1440" step="0.1" value={draft.minutes} onChange={(event) => setDraft((current) => ({ ...current, minutes: event.target.value }))} />
                          </label>
                        )}
                        <div className={styles.entryActions}>
                          <GlassIconButton id={`${idPrefix}-daily-record-cancel-${entry.id}`} aria-label="Cancelar edição" onClick={() => setEditingId(null)}><X size={15} /></GlassIconButton>
                          <GlassIconButton id={`${idPrefix}-daily-record-save-${entry.id}`} aria-label="Salvar registro" onClick={() => saveEntry(entry)}><Check size={15} /></GlassIconButton>
                        </div>
                      </div>
                    ) : (
                      <div className={styles.entryValues}>
                        <span>{entry.kind === "session" ? entry.session.questions : entry.kind === "questions" ? entry.record.questions : entry.exam.total} questões</span>
                        <span>{entry.kind === "session" ? formatDuration(entry.session.duration) : `${entry.kind === "questions" ? entry.record.correct : entry.exam.correct} acertos`}</span>
                        <GlassIconButton id={`${idPrefix}-daily-record-edit-${entry.id}`} aria-label={`Editar registro: ${entry.title}`} onClick={() => beginEdit(entry)}><Pencil size={14} /></GlassIconButton>
                      </div>
                    )}
                  </article>
                ))}
              </div>
            </details>
          ))}
        </div>
      )}
      {confirmReset && (
        <GlassModal
          id={`${idPrefix}-reset-metrics-confirmation`}
          title="Zerar questões e tempo?"
          description="Os valores registrados em sessões, questões diárias e simulados serão zerados. Resumos, títulos, anotações e demais dados serão mantidos. Esta ação não pode ser desfeita."
          open
          onClose={() => setConfirmReset(false)}
        >
          <div className={styles.resetActions}>
            <GlassButton id={`${idPrefix}-reset-metrics-cancel`} onClick={() => setConfirmReset(false)}>Cancelar</GlassButton>
            <GlassButton
              id={`${idPrefix}-reset-metrics-confirm`}
              variant="danger"
              onClick={() => {
                resetDailyQuestionAndTimeValues();
                setConfirmReset(false);
                setEditingId(null);
                setMessage("Questões e tempo registrados foram zerados.");
              }}
            >
              <RotateCcw size={14} /> Zerar valores
            </GlassButton>
          </div>
        </GlassModal>
      )}
    </section>
  );
}
