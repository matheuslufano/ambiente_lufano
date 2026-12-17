import { describe, expect, it } from "vitest";
import { getStudyMotivation } from "./studyMotivation";
import type { StudySession } from "../types";
const session = (date: string, duration = 600) =>
  ({ date, duration }) as StudySession;
describe("real study motivation", () => {
  const now = new Date(2026, 10, 16, 12);
  it("does not invent progress without sessions", () => {
    expect(getStudyMotivation([], now)).toEqual({ streak: 0, todaySeconds: 0 });
  });
  it("counts dates once and keeps yesterday's streak open", () => {
    expect(
      getStudyMotivation(
        [session("2026-11-15"), session("2026-11-15"), session("2026-11-14")],
        now,
      ).streak,
    ).toBe(2);
  });
  it("sums today's real time and ignores future and zero-time sessions for streaks", () => {
    expect(
      getStudyMotivation(
        [
          session("2026-11-16"),
          session("2026-11-16", 300),
          session("2026-11-15", 0),
          session("2026-11-17"),
        ],
        now,
      ),
    ).toEqual({ streak: 1, todaySeconds: 900 });
  });
  it("resets after a missing day and crosses month boundaries", () => {
    expect(getStudyMotivation([session("2026-11-14")], now).streak).toBe(0);
    expect(
      getStudyMotivation(
        [session("2026-11-01"), session("2026-10-31")],
        new Date(2026, 10, 1, 12),
      ).streak,
    ).toBe(2);
  });
});
