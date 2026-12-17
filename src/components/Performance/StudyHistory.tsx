import { useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown, ChevronUp, Pencil, Plus, Trash2, X } from "lucide-react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useStudyStore } from "../../store/useStudyStore";
import { formatDuration } from "../../lib/time";
import { GlassIconButton } from "../Glass/Glass";
import styles from "./SidebarContent.module.css";
import { useShallow } from "zustand/react/shallow";

const defaultExamCoverColor = "#d8e5d3";
const safeExamCoverColor = (color?: string) =>
  color && /^#[\da-f]{6}$/i.test(color) ? color : defaultExamCoverColor;

export default function StudyHistory({
  subjectId = "",
  exams = false,
  idPrefix = "sidebar",
  onOpenNotebook,
}: {
  subjectId?: string;
  exams?: boolean;
  idPrefix?: string;
  onOpenNotebook?: (subjectId: string, destination: "records" | "notes") => void;
}) {
  const {
    sessions,
    subjects,
    mockExams,
    addMockExam,
    updateMockExam,
    removeMockExam,
  } = useStudyStore(
    useShallow((state) => ({
      sessions: state.sessions,
      subjects: state.subjects,
      mockExams: state.mockExams,
      addMockExam: state.addMockExam,
      updateMockExam: state.updateMockExam,
      removeMockExam: state.removeMockExam,
    })),
  );
  const [adding, setAdding] = useState(false);
  const [expandedSessionNotes, setExpandedSessionNotes] = useState<Set<string>>(
    () => new Set(),
  );
  const [editingExamId, setEditingExamId] = useState<string | null>(null);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const [deletePopoverPosition, setDeletePopoverPosition] = useState<{
    top: number;
    left: number;
    placement: "above" | "below";
  } | null>(null);
  const [examDraft, setExamDraft] = useState({
    title: "",
    total: "",
    correct: "",
    coverColor: defaultExamCoverColor,
  });
  const examFormOpen = adding || editingExamId !== null;
  const openDeleteConfirmation = (
    examId: string,
    button: HTMLButtonElement,
  ) => {
    const notebook = button.closest("article");
    if (!notebook) return;
    const bounds = notebook.getBoundingClientRect();
    const popoverWidth = Math.min(420, window.innerWidth - 24);
    const left = Math.max(
      12,
      Math.min(
        bounds.left + bounds.width / 2 - popoverWidth / 2,
        window.innerWidth - popoverWidth - 12,
      ),
    );
    const placement = bounds.top >= 220 ? "above" : "below";
    setDeletePopoverPosition({
      left,
      top: placement === "above" ? bounds.top - 10 : bounds.bottom + 10,
      placement,
    });
    setPendingDeleteId(examId);
  };
  const closeDeleteConfirmation = () => {
    setPendingDeleteId(null);
    setDeletePopoverPosition(null);
  };
  const timelineData = Object.entries(
    sessions
      .filter((session) => !subjectId || session.subjectId === subjectId)
      .reduce<Record<string, number>>((days, session) => {
        days[session.date] = (days[session.date] || 0) + session.duration;
        return days;
      }, {}),
  )
    .sort(([left], [right]) => left.localeCompare(right))
    .slice(-30)
    .map(([date, seconds]) => ({ date, minutes: Math.round(seconds / 60) }));
  return (
    <section
      id={`${idPrefix}-${exams ? "mock-exams" : "study-timeline"}`}
      className={styles.history}
    >
      {exams ? (
        <>
          {!examFormOpen && (
            <button
              id={`${idPrefix}-mock-exam-add`}
              className={styles.examAddButton}
              type="button"
              aria-label="Adicionar simulado"
              title="Adicionar simulado"
              onClick={() => {
                setExamDraft({
                  title: "",
                  total: "",
                  correct: "",
                  coverColor: defaultExamCoverColor,
                });
                setAdding(true);
                setEditingExamId(null);
              }}
            >
              <Plus size={19} aria-hidden="true" />
            </button>
          )}
          {examFormOpen && (
            <form
              className={`${styles.examForm} form-stack`}
              onSubmit={(e) => {
                e.preventDefault();
                const data = new FormData(e.currentTarget);
                const total = Number(data.get("total")),
                  correct = Number(data.get("correct"));
                if (correct > total) {
                  e.currentTarget
                    .querySelector<HTMLInputElement>("[name=correct]")
                    ?.setCustomValidity(
                      "Os acertos não podem exceder o total.",
                    );
                  e.currentTarget.reportValidity();
                  return;
                }
                const exam = {
                  title: String(data.get("title")).trim(),
                  total,
                  correct,
                  coverColor: String(data.get("coverColor")),
                };
                if (editingExamId) updateMockExam(editingExamId, exam);
                else addMockExam(exam);
                setAdding(false);
                setEditingExamId(null);
              }}
            >
              <label>
                {editingExamId ? "Editar simulado" : "Nome"}
                <input
                  id={`${idPrefix}-mock-exam-title`}
                  name="title"
                  required
                  value={examDraft.title}
                  onChange={(event) =>
                    setExamDraft((draft) => ({
                      ...draft,
                      title: event.target.value,
                    }))
                  }
                />
              </label>
              <div className="form-row">
                <label>
                  Questões
                  <input
                    id={`${idPrefix}-mock-exam-total`}
                    name="total"
                    type="number"
                    min="1"
                    required
                    value={examDraft.total}
                    onChange={(event) =>
                      setExamDraft((draft) => ({
                        ...draft,
                        total: event.target.value,
                      }))
                    }
                  />
                </label>
                <label>
                  Acertos
                  <input
                    id={`${idPrefix}-mock-exam-correct`}
                    name="correct"
                    type="number"
                    min="0"
                    required
                    value={examDraft.correct}
                    onChange={(event) => {
                      event.target.setCustomValidity("");
                      setExamDraft((draft) => ({
                        ...draft,
                        correct: event.target.value,
                      }));
                    }}
                  />
                </label>
              </div>
              <label className={styles.examCoverColorField}>
                Cor da capa
                <span>
                  <input
                    id={`${idPrefix}-mock-exam-cover-color`}
                    name="coverColor"
                    type="color"
                    value={examDraft.coverColor}
                    onChange={(event) =>
                      setExamDraft((draft) => ({
                        ...draft,
                        coverColor: event.target.value,
                      }))
                    }
                  />
                  <small>{examDraft.coverColor.toUpperCase()}</small>
                </span>
              </label>
              <div className={styles.examFormActions}>
                <GlassIconButton
                  id={`${idPrefix}-mock-exam-save`}
                  type="submit"
                  aria-label="Salvar simulado"
                  title="Salvar simulado"
                >
                  <Check size={16} />
                </GlassIconButton>
                <GlassIconButton
                  id={`${idPrefix}-mock-exam-cancel`}
                  type="button"
                  aria-label="Cancelar edição"
                  title="Cancelar edição"
                  onClick={() => {
                    setAdding(false);
                    setEditingExamId(null);
                  }}
                >
                  <X size={16} />
                </GlassIconButton>
              </div>
            </form>
          )}
          {mockExams.length > 0 && (
            <div className={styles.examGrid} aria-label="Lista de simulados">
              {mockExams
                .slice()
                .reverse()
                .map((exam) => (
                  <article
                    key={exam.id}
                    className={styles.examNotebook}
                    style={
                      {
                        "--notebook-cover-color": safeExamCoverColor(
                          exam.coverColor,
                        ),
                      } as CSSProperties
                    }
                  >
                    <div className={styles.historyRecordHeader}>
                      <strong>{exam.title}</strong>
                    </div>
                    <div className={styles.examNotebookStats}>
                      <span>
                        <strong>{exam.total}</strong> questões
                      </span>
                      <span>
                        <strong>{exam.correct}</strong> acertos
                      </span>
                      <span>
                        <strong>{exam.total - exam.correct}</strong> erros
                      </span>
                    </div>
                    <div className={styles.examNotebookFooter}>
                      <div className={styles.historyRecordActions}>
                        <GlassIconButton
                          id={`${idPrefix}-mock-exam-edit-${exam.id}`}
                          aria-label={`Editar ${exam.title}`}
                          title="Editar simulado"
                          onClick={() => {
                            setAdding(false);
                            setEditingExamId(exam.id);
                            setExamDraft({
                              title: exam.title,
                              total: String(exam.total),
                              correct: String(exam.correct),
                              coverColor: safeExamCoverColor(exam.coverColor),
                            });
                          }}
                        >
                          <Pencil size={14} />
                        </GlassIconButton>
                        <GlassIconButton
                          id={`${idPrefix}-mock-exam-delete-${exam.id}`}
                          aria-label={`Apagar ${exam.title}`}
                          title="Apagar simulado"
                          type="button"
                          onClick={(event) =>
                            openDeleteConfirmation(exam.id, event.currentTarget)
                          }
                        >
                          <Trash2 size={14} />
                        </GlassIconButton>
                      </div>
                    </div>
                  </article>
                ))}
            </div>
          )}
        </>
      ) : (
        <>
          {timelineData.length > 0 ? (
            <div id="sidebar-timeline-chart" className={styles.timelineChart}>
              <ResponsiveContainer width="100%" height="100%">
                <LineChart
                  data={timelineData}
                  margin={{ top: 8, right: 8, bottom: 4, left: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis
                    dataKey="date"
                    tick={{ fontSize: 9 }}
                    tickFormatter={(date) =>
                      new Date(`${date}T12:00:00`).toLocaleDateString("pt-BR", {
                        day: "2-digit",
                        month: "2-digit",
                      })
                    }
                  />
                  <YAxis unit=" min" tick={{ fontSize: 9 }} width={42} />
                  <Tooltip
                    labelFormatter={(date) =>
                      new Date(`${date}T12:00:00`).toLocaleDateString("pt-BR")
                    }
                    formatter={(value) => [`${value} min`, "Estudo"]}
                  />
                  <Line
                    type="monotone"
                    dataKey="minutes"
                    name="Estudo"
                    stroke="var(--accent)"
                    strokeWidth={2.5}
                    dot={{ r: 3 }}
                    activeDot={{ r: 5 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div
              id={`${idPrefix}-timeline-empty`}
              className={styles.timelineEmpty}
              role="status"
            >
              <p>Conclua seu primeiro estudo para acompanhar sua evolu??o.</p>
              <a href="#/planejamento">Planejar uma atividade</a>
            </div>
          )}
          {sessions
            .filter((s) => !subjectId || s.subjectId === subjectId)
            .slice()
            .reverse()
            .map((session) => {
              const subjectName =
                subjects.find((subject) => subject.id === session.subjectId)?.name ||
                "Disciplina arquivada";
              return (
              <article key={session.id}>
                <strong>{subjectName}</strong>
                <span>
                  {new Date(session.startedAt).toLocaleDateString("pt-BR")} ·{" "}
                  {formatDuration(session.duration)}
                </span>
                {session.summary && (
                  <div className={styles.historyNoteContainer}>
                    <button
                      id={`${idPrefix}-timeline-notes-${session.id}`}
                      className={`${styles.historyNotePreview} ${expandedSessionNotes.has(session.id) ? styles.historyNotePreviewExpanded : ""}`}
                      type="button"
                      aria-label={`Abrir anotações de ${subjectName} no caderno`}
                      onClick={() => onOpenNotebook?.(session.subjectId, "notes")}
                      disabled={!onOpenNotebook || !session.subjectId}
                    >
                      {session.summary}
                    </button>
                    <button
                      id={`${idPrefix}-timeline-expand-notes-${session.id}`}
                      className={styles.historyNoteExpand}
                      type="button"
                      aria-expanded={expandedSessionNotes.has(session.id)}
                      aria-label={`${expandedSessionNotes.has(session.id) ? "Recolher" : "Expandir"} anotação de ${subjectName}`}
                      onClick={() =>
                        setExpandedSessionNotes((current) => {
                          const next = new Set(current);
                          if (next.has(session.id)) next.delete(session.id);
                          else next.add(session.id);
                          return next;
                        })
                      }
                    >
                      {expandedSessionNotes.has(session.id) ? (
                        <><ChevronUp size={14} /> Recolher</>
                      ) : (
                        <><ChevronDown size={14} /> Expandir</>
                      )}
                    </button>
                  </div>
                )}
                <span>
                  {session.correct}/{session.questions} acertos
                </span>
              </article>
              );
            })}
        </>
      )}
      {exams && !mockExams.length && !examFormOpen && (
        <p className="form-hint">
          Os resultados aparecerão aqui quando você concluir um simulado.
        </p>
      )}
      {pendingDeleteId &&
        deletePopoverPosition &&
        createPortal(
        <div
          id={`${idPrefix}-mock-exam-delete-popover`}
          className={styles.examDeletePopover}
          data-placement={deletePopoverPosition.placement}
          role="alertdialog"
          aria-labelledby={`${idPrefix}-mock-exam-delete-title`}
          aria-describedby={`${idPrefix}-mock-exam-delete-description`}
          style={{
            top: deletePopoverPosition.top,
            left: deletePopoverPosition.left,
          }}
          onKeyDown={(event) => {
            if (event.key === "Escape") closeDeleteConfirmation();
          }}
        >
          <div className={styles.examDeleteHeader}>
            <strong id={`${idPrefix}-mock-exam-delete-title`}>
              Apagar simulado?
            </strong>
            <GlassIconButton
              id={`${idPrefix}-mock-exam-delete-close`}
              type="button"
              aria-label="Fechar confirmação"
              onClick={closeDeleteConfirmation}
            >
              <X size={16} />
            </GlassIconButton>
          </div>
          <p id={`${idPrefix}-mock-exam-delete-description`}>
            {mockExams.find((exam) => exam.id === pendingDeleteId)?.title}
          </p>
          <div className={styles.examDeleteActions}>
            <GlassIconButton
              id={`${idPrefix}-mock-exam-delete-cancel`}
              type="button"
              aria-label="Cancelar exclusão"
              title="Cancelar"
              onClick={closeDeleteConfirmation}
            >
              <X size={16} />
            </GlassIconButton>
            <GlassIconButton
              id={`${idPrefix}-mock-exam-delete-confirm`}
              type="button"
              aria-label="Confirmar exclusão do simulado"
              title="Apagar simulado"
              onClick={() => {
                removeMockExam(pendingDeleteId);
                closeDeleteConfirmation();
              }}
            >
              <Trash2 size={16} />
            </GlassIconButton>
          </div>
        </div>,
        document.body,
      )}
    </section>
  );
}
