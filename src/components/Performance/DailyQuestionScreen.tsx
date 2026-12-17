import { useMemo, useState, type FormEvent } from "react";
import {
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  CalendarDays,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Check,
  Pencil,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { dateKey } from "../../lib/time";
import { useStudyStore } from "../../store/useStudyStore";
import { GlassButton } from "../Glass/Glass";
import styles from "./PerformancePanel.module.css";
import { useShallow } from "zustand/react/shallow";

function recentDays(startDate: string, endDate: string) {
  const cursor = new Date(`${startDate}T12:00:00`);
  const end = new Date(`${endDate}T12:00:00`);
  if (Number.isNaN(cursor.getTime()) || Number.isNaN(end.getTime()) || cursor > end) return [];
  const days = [];
  while (cursor <= end) {
    days.push({
      key: dateKey(cursor),
      label: cursor.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" }),
    });
    cursor.setDate(cursor.getDate() + 1);
  }
  return days;
}

function defaultStartDate() {
  const date = new Date();
  date.setDate(date.getDate() - 6);
  return dateKey(date);
}

function calendarGrid(month: Date) {
  const firstDay = new Date(month.getFullYear(), month.getMonth(), 1, 12);
  const gridStart = new Date(firstDay);
  gridStart.setDate(1 - firstDay.getDay());
  return Array.from({ length: 42 }, (_, index) => {
    const day = new Date(gridStart);
    day.setDate(gridStart.getDate() + index);
    return day;
  });
}

function moveMonth(month: Date, amount: number) {
  return new Date(month.getFullYear(), month.getMonth() + amount, 1, 12);
}

export default function DailyQuestionScreen() {
  const {
    subjects,
    sessions,
    mockExams,
    dailyQuestionRecords,
    addDailyQuestionRecord,
    updateDailyQuestionRecord,
    removeDailyQuestionRecord,
  } = useStudyStore(
    useShallow((state) => ({
      subjects: state.subjects,
      sessions: state.sessions,
      mockExams: state.mockExams,
      dailyQuestionRecords: state.dailyQuestionRecords,
      addDailyQuestionRecord: state.addDailyQuestionRecord,
      updateDailyQuestionRecord: state.updateDailyQuestionRecord,
      removeDailyQuestionRecord: state.removeDailyQuestionRecord,
    })),
  );
  const today = dateKey(new Date());
  const [rangeStart, setRangeStart] = useState(defaultStartDate);
  const [rangeEnd, setRangeEnd] = useState(today);
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [calendarMonth, setCalendarMonth] = useState(() => {
    const current = new Date();
    return new Date(current.getFullYear(), current.getMonth(), 1, 12);
  });
  const [selectedPreset, setSelectedPreset] = useState("7");
  const [selectingRangeEnd, setSelectingRangeEnd] = useState(false);
  const days = useMemo(() => recentDays(rangeStart, rangeEnd), [rangeStart, rangeEnd]);
  const [subjectId, setSubjectId] = useState(subjects[0]?.id ?? "");
  const [date, setDate] = useState(dateKey(new Date()));
  const [questions, setQuestions] = useState("");
  const [correct, setCorrect] = useState("");
  const [feedback, setFeedback] = useState("");
  const [questionFormOpen, setQuestionFormOpen] = useState(false);
  const [savedQuestionsOpen, setSavedQuestionsOpen] = useState(false);
  const [editingRecordId, setEditingRecordId] = useState<string | null>(null);
  const [recordDraft, setRecordDraft] = useState({ questions: "", correct: "" });
  const rangeRecords = dailyQuestionRecords.filter(
    (record) => record.date >= rangeStart && record.date <= rangeEnd,
  );
  const rangeSessions = sessions.filter(
    (session) => session.date >= rangeStart && session.date <= rangeEnd,
  );
  const rangeExams = mockExams.filter((exam) => {
    const examDate = dateKey(new Date(exam.completedAt));
    return examDate >= rangeStart && examDate <= rangeEnd;
  });
  const rangeQuestions =
    rangeRecords.reduce((sum, record) => sum + record.questions, 0) +
    rangeSessions.reduce((sum, session) => sum + session.questions, 0) +
    rangeExams.reduce((sum, exam) => sum + exam.total, 0);
  const rangeCorrect =
    rangeRecords.reduce((sum, record) => sum + record.correct, 0) +
    rangeSessions.reduce((sum, session) => sum + session.correct, 0) +
    rangeExams.reduce((sum, exam) => sum + exam.correct, 0);
  const firstRecordedDate = [
    ...dailyQuestionRecords.map((record) => record.date),
    ...sessions.map((session) => session.date),
    ...mockExams.map((exam) => dateKey(new Date(exam.completedAt))),
  ].sort()[0] ?? today;
  const secondCalendarMonth = moveMonth(calendarMonth, 1);

  function setQuickRange(days: number | null) {
    if (days === null) {
      setRangeStart(firstRecordedDate);
    } else {
      const start = new Date(`${today}T12:00:00`);
      start.setDate(start.getDate() - (days - 1));
      setRangeStart(dateKey(start));
    }
    setRangeEnd(today);
    setSelectedPreset(days === null ? "all" : String(days));
  }

  function selectCalendarDate(day: Date) {
    const selectedDate = dateKey(day);
    if (!selectingRangeEnd || selectedDate < rangeStart) {
      setRangeStart(selectedDate);
      setRangeEnd(selectedDate);
      setSelectingRangeEnd(true);
      setSelectedPreset("custom");
      return;
    }
    setRangeEnd(selectedDate);
    setSelectingRangeEnd(false);
    setSelectedPreset("custom");
  }
  const chartData = days.map((day) => {
    const dayRecords = dailyQuestionRecords.filter((record) => record.date === day.key);
    const daySessions = sessions.filter((session) => session.date === day.key);
    const dayExams = mockExams.filter(
      (exam) => dateKey(new Date(exam.completedAt)) === day.key,
    );
    const questions =
      dayRecords.reduce((sum, record) => sum + record.questions, 0) +
      daySessions.reduce((sum, session) => sum + session.questions, 0) +
      dayExams.reduce((sum, exam) => sum + exam.total, 0);
    const correct =
      dayRecords.reduce((sum, record) => sum + record.correct, 0) +
      daySessions.reduce((sum, session) => sum + session.correct, 0) +
      dayExams.reduce((sum, exam) => sum + exam.correct, 0);
    return { ...day, questions, correct, errors: questions - correct };
  });
  const subjectPerformance = subjects.map((subject) => {
    const records = rangeRecords.filter((record) => record.subjectId === subject.id);
    const subjectSessions = rangeSessions.filter(
      (session) => session.subjectId === subject.id,
    );
    const total =
      records.reduce((sum, record) => sum + record.questions, 0) +
      subjectSessions.reduce((sum, session) => sum + session.questions, 0);
    const correctCount =
      records.reduce((sum, record) => sum + record.correct, 0) +
      subjectSessions.reduce((sum, session) => sum + session.correct, 0);
    return {
      id: subject.id,
      name: subject.name,
      total,
      correct: correctCount,
      errors: total - correctCount,
      accuracy: total ? Math.round((correctCount / total) * 100) : 0,
    };
  }).filter((subject) => subject.total > 0)
    .sort((left, right) => right.total - left.total);

  function saveQuestions(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const saved = addDailyQuestionRecord({
      subjectId,
      date,
      questions: Number(questions),
      correct: Number(correct),
    });
    if (!saved) {
      setFeedback("Confira a matéria, a data e a quantidade de acertos.");
      return;
    }
    setQuestions("");
    setCorrect("");
    setDate(today);
    setQuestionFormOpen(false);
    setFeedback("Questões registradas.");
  }

  function saveRecordEdit(recordId: string) {
    const saved = updateDailyQuestionRecord(recordId, {
      questions: Number(recordDraft.questions),
      correct: Number(recordDraft.correct),
    });
    if (!saved) {
      setFeedback("Confira a quantidade de questões e acertos.");
      return;
    }
    setEditingRecordId(null);
    setFeedback("Registro atualizado.");
  }

  return (
    <section
      id="daily-question-screen"
      className={styles.questionScreen}
      aria-labelledby="daily-question-title"
    >
      <header className={styles.metricScreenHeading}>
        <div>
          <span>QUESTÕES</span>
          <h2 id="daily-question-title">Seu ritmo de resolução</h2>
        </div>
        <div className={styles.questionDateFilter}>
          <div className={styles.questionRangeToolbar}>
            {[
              { id: "1", label: "Hoje", days: 1 },
              { id: "7", label: "7 dias", days: 7 },
              { id: "15", label: "15 dias", days: 15 },
              { id: "30", label: "30 dias", days: 30 },
              { id: "all", label: "Desde o início", days: null },
            ].map((preset) => (
              <button
                key={preset.id}
                id={`daily-question-range-${preset.id}`}
                type="button"
                aria-pressed={selectedPreset === preset.id}
                onClick={() => setQuickRange(preset.days)}
              >
                {preset.label}
              </button>
            ))}
            <button
              id="daily-question-calendar-toggle"
              className={styles.questionCalendarButton}
              type="button"
              aria-label="Abrir calendário para escolher datas"
              aria-expanded={calendarOpen}
              aria-controls="daily-question-date-range"
              onClick={() => setCalendarOpen((open) => !open)}
            >
              <CalendarDays size={17} />
            </button>
          </div>
          {calendarOpen && (
            <div id="daily-question-date-range" className={styles.questionDateRange}>
              <div className={styles.questionCalendarMonths}>
                {[calendarMonth, secondCalendarMonth].map((month, monthIndex) => (
                  <section key={month.toISOString()} className={styles.questionCalendarMonth}>
                    <header>
                      {monthIndex === 0 && (
                        <button
                          id="daily-question-calendar-previous"
                          type="button"
                          aria-label="Mês anterior"
                          onClick={() => setCalendarMonth((current) => moveMonth(current, -1))}
                        >
                          <ChevronLeft size={16} />
                        </button>
                      )}
                      <strong>{month.toLocaleDateString("pt-BR", { month: "long", year: "numeric" })}</strong>
                      {monthIndex === 1 && (
                        <button
                          id="daily-question-calendar-next"
                          type="button"
                          aria-label="Próximo mês"
                          onClick={() => setCalendarMonth((current) => moveMonth(current, 1))}
                        >
                          <ChevronRight size={16} />
                        </button>
                      )}
                    </header>
                    <div className={styles.questionCalendarGrid}>
                      {["dom", "seg", "ter", "qua", "qui", "sex", "sáb"].map((weekday) => (
                        <span key={weekday}>{weekday}</span>
                      ))}
                      {calendarGrid(month).map((day) => {
                        const key = dateKey(day);
                        return (
                          <button
                            key={key}
                            type="button"
                            data-outside-month={day.getMonth() !== month.getMonth()}
                            data-in-range={key >= rangeStart && key <= rangeEnd}
                            data-range-edge={key === rangeStart || key === rangeEnd}
                            disabled={key > today}
                            aria-label={day.toLocaleDateString("pt-BR")}
                            aria-pressed={key >= rangeStart && key <= rangeEnd}
                            onClick={() => selectCalendarDate(day)}
                          >
                            {day.getDate()}
                          </button>
                        );
                      })}
                    </div>
                  </section>
                ))}
              </div>
              <p>{selectingRangeEnd ? "Selecione a data final" : "Selecione uma data ou o início do período"}</p>
            </div>
          )}
        </div>
      </header>
      <div className={styles.questionSummary}>
        <span className={styles.questionSummaryPrimary}>
          <span>
            <strong>{rangeQuestions.toLocaleString("pt-BR")}</strong> feitas
          </span>
          <button
            id="daily-question-add-toggle"
            className={styles.questionAddToggle}
            type="button"
            aria-label={questionFormOpen ? "Fechar registro de questões" : "Adicionar questões"}
            aria-expanded={questionFormOpen}
            aria-controls="daily-question-form"
            onClick={() => setQuestionFormOpen((open) => !open)}
          >
            {questionFormOpen ? <X size={18} /> : <Plus size={18} />}
          </button>
        </span>
        <span>
          <strong>{rangeCorrect.toLocaleString("pt-BR")}</strong> corretas
        </span>
        <span>
          <strong>
            {rangeQuestions
              ? Math.round((rangeCorrect / rangeQuestions) * 100)
              : 0}%
          </strong>{" "}
          de aproveitamento
        </span>
      </div>
      <section className={styles.questionAnalytics} aria-label="Análise de questões no período">
        <div className={styles.questionChartGrid}>
          <article className={styles.questionChartCard}>
            <header>
              <h3>Questões resolvidas por dia</h3>
              <p>Evolução da prática no período selecionado.</p>
            </header>
            <div className={styles.questionTrendChart} role="img" aria-label="Gráfico diário de questões feitas, acertos e erros">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData} margin={{ top: 8, right: 8, bottom: 0, left: -20 }}>
                  <CartesianGrid stroke="var(--separator)" vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 9, fill: "var(--muted)" }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 9, fill: "var(--muted)" }} />
                  <Tooltip />
                  <Line type="monotone" dataKey="correct" name="Acertos" stroke="#168f4e" strokeWidth={2.5} dot={false} activeDot={{ r: 4 }} />
                  <Line type="monotone" dataKey="errors" name="Erros" stroke="#e5484d" strokeWidth={2.5} dot={false} activeDot={{ r: 4 }} />
                  <Line type="monotone" dataKey="questions" name="Feitas" stroke="#087cff" strokeWidth={2.5} dot={false} activeDot={{ r: 4 }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
            <div className={styles.questionChartLegend} aria-label="Legenda do gráfico">
              <span><i data-series="correct" />Acertos</span>
              <span><i data-series="errors" />Erros</span>
              <span><i data-series="questions" />Feitas</span>
            </div>
          </article>
          <article className={styles.questionChartCard}>
            <header>
              <h3>Distribuição</h3>
              <p>Acertos e erros no período selecionado.</p>
            </header>
            <div className={styles.questionDonut}>
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={[
                      { name: "Certas", value: rangeCorrect },
                      { name: "Erradas", value: Math.max(0, rangeQuestions - rangeCorrect) },
                    ]}
                    dataKey="value"
                    nameKey="name"
                    innerRadius="62%"
                    outerRadius="84%"
                    paddingAngle={1}
                    stroke="none"
                  >
                    <Cell fill="#168f4e" />
                    <Cell fill="#c62828" />
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
              <div className={styles.questionDonutCenter}>
                <strong>{rangeQuestions.toLocaleString("pt-BR")}</strong>
                <span>Questões</span>
              </div>
            </div>
            <div className={styles.questionChartLegend}>
              <span><i data-series="correct" />{rangeCorrect.toLocaleString("pt-BR")} certas</span>
              <span><i data-series="errors" />{Math.max(0, rangeQuestions - rangeCorrect).toLocaleString("pt-BR")} erradas</span>
            </div>
          </article>
        </div>
        <article className={styles.questionSubjectCard}>
          <header>
            <h3>Desempenho por matéria</h3>
            <p>Dados consolidados no período selecionado.</p>
          </header>
          {subjectPerformance.length > 0 ? (
            <div className={styles.questionSubjectTableWrap}>
              <table className={styles.questionSubjectTable}>
                <thead>
                  <tr><th>Matéria</th><th>Feitas</th><th>Acertos</th><th>Erros</th><th>Aproveitamento</th></tr>
                </thead>
                <tbody>
                  {subjectPerformance.map((subject) => (
                    <tr key={subject.id}>
                      <th scope="row">{subject.name}</th>
                      <td>{subject.total}</td>
                      <td>{subject.correct}</td>
                      <td>{subject.errors}</td>
                      <td>{subject.accuracy}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className={styles.questionSubjectEmpty}>Ainda não há questões registradas por matéria neste período.</p>
          )}
        </article>
      </section>
      {questionFormOpen && <form
        id="daily-question-form"
        className={styles.questionForm}
        onSubmit={saveQuestions}
      >
        <label>
          Matéria
          <select
            id="daily-question-subject"
            required
            value={subjectId}
            onChange={(event) => setSubjectId(event.target.value)}
          >
            <option value="" disabled>Selecione uma matéria</option>
            {subjects.map((subject) => (
              <option key={subject.id} value={subject.id}>{subject.name}</option>
            ))}
          </select>
        </label>
        <label>
          Dia
          <input
            id="daily-question-date"
            type="date"
            max={today}
            required
            value={date}
            onChange={(event) => setDate(event.target.value)}
          />
        </label>
        <label>
          Feitas
          <input
            id="daily-question-count"
            type="number"
            min="1"
            step="1"
            required
            value={questions}
            onChange={(event) => setQuestions(event.target.value)}
          />
        </label>
        <label>
          Acertos
          <input
            id="daily-question-correct"
            type="number"
            min="0"
            max={questions || undefined}
            step="1"
            required
            value={correct}
            onChange={(event) => setCorrect(event.target.value)}
          />
        </label>
        <GlassButton id="daily-question-save" type="submit" variant="primary">
          Registrar questões
        </GlassButton>
      </form>}
      {feedback && <p className={styles.questionFeedback} role="status">{feedback}</p>}
      <section id="daily-question-saved-records" className={styles.questionRecords}>
        <button
          id="daily-question-saved-records-toggle"
          className={styles.questionRecordsToggle}
          type="button"
          aria-expanded={savedQuestionsOpen}
          aria-controls="daily-question-saved-records-table"
          onClick={() => setSavedQuestionsOpen((open) => !open)}
        >
          <span>
            <strong>Questões salvas</strong>
            <small>{dailyQuestionRecords.length} lançamentos registrados</small>
          </span>
          <ChevronDown size={17} aria-hidden="true" />
        </button>
        {savedQuestionsOpen && (
          dailyQuestionRecords.length > 0 ? (
            <div id="daily-question-saved-records-table" className={styles.questionSubjectTableWrap}>
              <table className={styles.questionSubjectTable}>
                <thead>
                  <tr>
                    <th>Matéria</th>
                    <th>Dia</th>
                    <th>Feitas</th>
                    <th>Acertos</th>
                    <th>Erros</th>
                    <th>Ações</th>
                  </tr>
                </thead>
                <tbody>
                  {dailyQuestionRecords
                    .slice()
                    .sort((left, right) => right.date.localeCompare(left.date) || right.recordedAt - left.recordedAt)
                    .map((record) => {
                      const editing = editingRecordId === record.id;
                      const subjectName = subjects.find((subject) => subject.id === record.subjectId)?.name ?? "Matéria removida";
                      return (
                        <tr key={record.id}>
                          <th scope="row">{subjectName}</th>
                          <td>{new Date(`${record.date}T12:00:00`).toLocaleDateString("pt-BR")}</td>
                          <td>
                            {editing ? (
                              <input
                                id={`daily-question-edit-count-${record.id}`}
                                className={styles.questionRecordInput}
                                type="number"
                                min="1"
                                step="1"
                                aria-label={`Questões feitas em ${record.date}`}
                                value={recordDraft.questions}
                                onChange={(event) => setRecordDraft((draft) => ({ ...draft, questions: event.target.value }))}
                              />
                            ) : record.questions}
                          </td>
                          <td>
                            {editing ? (
                              <input
                                id={`daily-question-edit-correct-${record.id}`}
                                className={styles.questionRecordInput}
                                type="number"
                                min="0"
                                max={recordDraft.questions || undefined}
                                step="1"
                                aria-label={`Acertos em ${record.date}`}
                                value={recordDraft.correct}
                                onChange={(event) => setRecordDraft((draft) => ({ ...draft, correct: event.target.value }))}
                              />
                            ) : record.correct}
                          </td>
                          <td>{editing ? Math.max(0, Number(recordDraft.questions) - Number(recordDraft.correct)) : record.questions - record.correct}</td>
                          <td>
                            <div className={styles.questionRecordActions}>
                              {editing ? (
                                <>
                                  <button
                                    id={`daily-question-save-edit-${record.id}`}
                                    type="button"
                                    aria-label="Salvar edição do registro"
                                    title="Salvar edição"
                                    onClick={() => saveRecordEdit(record.id)}
                                  ><Check size={14} /></button>
                                  <button
                                    id={`daily-question-cancel-edit-${record.id}`}
                                    type="button"
                                    aria-label="Cancelar edição"
                                    title="Cancelar edição"
                                    onClick={() => setEditingRecordId(null)}
                                  ><X size={14} /></button>
                                </>
                              ) : (
                                <>
                                  <button
                                    id={`daily-question-edit-${record.id}`}
                                    type="button"
                                    aria-label={`Editar questões do dia ${record.date}`}
                                    title="Editar quantidade"
                                    onClick={() => {
                                      setEditingRecordId(record.id);
                                      setRecordDraft({ questions: String(record.questions), correct: String(record.correct) });
                                    }}
                                  ><Pencil size={14} /></button>
                                  <button
                                    id={`daily-question-delete-${record.id}`}
                                    type="button"
                                    aria-label={`Apagar registro do dia ${record.date}`}
                                    title="Apagar registro"
                                    onClick={() => removeDailyQuestionRecord(record.id)}
                                  ><Trash2 size={14} /></button>
                                </>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                </tbody>
              </table>
            </div>
          ) : (
            <p className={styles.questionSubjectEmpty}>Seus lançamentos diários vão aparecer aqui.</p>
          )
        )}
      </section>
    </section>
  );
}
