import type { StudySession } from "../types";
import { dateKey } from "./time";

/** Consecutive local dates with completed study time; yesterday keeps today's streak open. */
export function getStudyMotivation(sessions: StudySession[], now = new Date()) {
  const today = dateKey(now);
  const studiedDays = new Set(
    sessions
      .filter((session) => session.duration > 0 && session.date <= today)
      .map((session) => session.date),
  );
  const cursor = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12);
  if (!studiedDays.has(today)) cursor.setDate(cursor.getDate() - 1);
  let streak = 0;
  while (studiedDays.has(dateKey(cursor))) {
    streak++;
    cursor.setDate(cursor.getDate() - 1);
  }
  return {
    streak,
    todaySeconds: sessions
      .filter((session) => session.date === today)
      .reduce((total, session) => total + Math.max(0, session.duration), 0),
  };
}
