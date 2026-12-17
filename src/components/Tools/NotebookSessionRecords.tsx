import { useEffect, useState } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";
import { liveQuery } from "dexie";
import { db } from "../../lib/db";
import { dateKey } from "../../lib/time";
import { useStudyStore } from "../../store/useStudyStore";
import type { AudioNote } from "../../types";
import SessionAudioPlayer from "./SessionAudioPlayer";
import styles from "./NotebookSessionRecords.module.css";
import { currentUserId } from "../../lib/visualAssets";

export default function NotebookSessionRecords({
  subjectId,
}: {
  subjectId: string;
}) {
  const sessions = useStudyStore((state) => state.sessions).filter(
    (session) => session.subjectId === subjectId,
  );
  const [audio, setAudio] = useState<AudioNote[]>([]);
  const [error, setError] = useState("");
  const [collapsedSessionIds, setCollapsedSessionIds] = useState<Set<string>>(
    () => new Set(),
  );

  useEffect(() => {
    setAudio([]);
    setError("");
    const subscription = liveQuery(async () => {
      const ownerId = (await currentUserId()) ?? "guest";
      return db.audioNotes
        .where("ownerId").equals(ownerId)
        .and((note) => note.subjectId === subjectId)
        .toArray();
    }).subscribe({
      next: setAudio,
      error: () =>
        setError("Não foi possível carregar os áudios deste dispositivo."),
    });
    return () => subscription.unsubscribe();
  }, [subjectId]);

  const audioDay = (note: AudioNote) =>
    dateKey(new Date(note.sessionStartedAt ?? note.date));
  const dates = [
    ...new Set([...sessions.map((session) => session.date), ...audio.map(audioDay)]),
  ]
    .sort()
    .reverse();

  return (
    <section
      id={`notebook-session-records-${subjectId}`}
      className={styles.records}
    >
      <h3>Resumos das sessões</h3>
      {error && <p role="alert">{error}</p>}
      {!dates.length && (
        <p>Seus resumos e áudios aparecerão aqui após salvar uma sessão.</p>
      )}
      {dates.map((date) => (
        <section key={date} className={styles.dateGroup} aria-label={date}>
          <h4>{new Date(date + "T12:00:00").toLocaleDateString("pt-BR")}</h4>
          {sessions
            .filter((session) => session.date === date)
            .sort((left, right) => left.startedAt - right.startedAt)
            .map((session) => {
              const collapsed = collapsedSessionIds.has(session.id);
              const sessionTitle = session.topic || "Estudo geral";
              const summaryId = `notebook-session-summary-${session.id}`;
              return (
                <article key={session.id}>
                  <header className={styles.sessionHeader}>
                    <div className={styles.sessionIdentity}>
                      <strong>{sessionTitle}</strong>
                      <small>
                        {Math.floor(session.duration / 60)} min · {session.correct}/
                        {session.questions} acertos
                      </small>
                    </div>
                    <button
                      id={`notebook-session-toggle-${session.id}`}
                      className={styles.sessionToggle}
                      type="button"
                      aria-label={`${collapsed ? "Expandir" : "Recolher"} resumo de ${sessionTitle}`}
                      aria-controls={summaryId}
                      aria-expanded={!collapsed}
                      onClick={() =>
                        setCollapsedSessionIds((current) => {
                          const next = new Set(current);
                          if (next.has(session.id)) next.delete(session.id);
                          else next.add(session.id);
                          return next;
                        })
                      }
                    >
                      {collapsed ? (
                        <ChevronDown size={17} aria-hidden="true" />
                      ) : (
                        <ChevronUp size={17} aria-hidden="true" />
                      )}
                    </button>
                  </header>
                  <div
                    id={summaryId}
                    className={styles.sessionSummaryBody}
                    hidden={collapsed}
                  >
                    {session.summary && <p>{session.summary}</p>}
                    {audio
                      .filter(
                        (note) => note.sessionStartedAt === session.startedAt,
                      )
                      .map((note) => (
                        <SessionAudioPlayer key={note.id} note={note} />
                      ))}
                  </div>
                </article>
              );
            })}
          {audio
            .filter(
              (note) =>
                audioDay(note) === date &&
                (!note.sessionStartedAt ||
                  !sessions.some(
                    (session) => session.startedAt === note.sessionStartedAt,
                  )),
            )
            .map((note) => (
              <article key={note.id}>
                <strong>{note.title}</strong>
                <small>
                  Áudio do dia · {new Date(note.date).toLocaleTimeString("pt-BR")}
                </small>
                <SessionAudioPlayer note={note} />
              </article>
            ))}
        </section>
      ))}
    </section>
  );
}
