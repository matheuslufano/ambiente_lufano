import { describe, expect, it } from "vitest";
import {
  defaultLevelGoals,
  getProfileMetrics,
  getProfileLevelProgress,
  getUnlockedProfileFrames,
  profileFrameTiers,
} from "./profileFrames";

describe("profile frame milestones", () => {
  it("keeps only the base frame unlocked before reaching goals", () => {
    expect(
      getUnlockedProfileFrames(
        { questions: 99, studyHours: 10, exams: 2 },
        defaultLevelGoals,
      ),
    ).toEqual(["level-1"]);
  });

  it("unlocks the next tier only when every goal is reached", () => {
    expect(
      getUnlockedProfileFrames(
        { questions: 100, studyHours: 10, exams: 2 },
        defaultLevelGoals,
      ),
    ).toEqual(["level-1", "level-30"]);
  });

  it("unlocks higher tiers by meeting every goal multiplier", () => {
    expect(
      getUnlockedProfileFrames(
        { questions: 2000, studyHours: 200, exams: 40 },
        defaultLevelGoals,
      ),
    ).toEqual(profileFrameTiers.map((frame) => frame.id));
    expect(profileFrameTiers.map((frame) => frame.level)).toEqual(
      Array.from({ length: 21 }, (_, index) => index + 1),
    );
  });

  it("includes mock exam questions in profile totals and unlock goals", () => {
    const metrics = getProfileMetrics(
      [
        {
          id: "session-1",
          subjectId: "portugues",
          topic: "Revisão",
          startedAt: 1,
          duration: 3600,
          questions: 50,
          correct: 40,
          summary: "Estudo",
          date: "2026-11-11",
        },
      ],
      [
        {
          id: "exam-1",
          title: "Simulado",
          total: 25,
          correct: 20,
          completedAt: 1,
        },
      ],
      [
        {
          id: "daily-1",
          subjectId: "portugues",
          date: "2026-11-11",
          questions: 10,
          correct: 8,
          recordedAt: 1,
        },
      ],
    );

    expect(metrics).toMatchObject({
      questions: 85,
      correct: 68,
      incorrect: 17,
      studyHours: 1,
      exams: 1,
    });
    expect(
      getUnlockedProfileFrames(metrics, {
        questions: 85,
        studyHours: 1,
        exams: 1,
      }),
    ).toEqual(["level-1", "level-30"]);
  });
});

describe("study level progression", () => {
  it("uses the least completed goal and targets the next cumulative milestone", () => {
    expect(
      getProfileLevelProgress(
        { questions: 350, studyHours: 20, exams: 5 },
        defaultLevelGoals,
      ),
    ).toEqual({
      level: 3,
      nextGoals: { questions: 300, studyHours: 30, exams: 6 },
      unlockedFrames: ["level-1", "level-30", "level-50"],
    });
  });
  it("recalculates progression for custom goals", () => {
    expect(
      getProfileLevelProgress(
        { questions: 100, studyHours: 10, exams: 2 },
        { questions: 50, studyHours: 5, exams: 1 },
      ).level,
    ).toBe(3);
  });
  it("does not unlock everything for invalid saved goals", () => {
    expect(
      getProfileLevelProgress(
        { questions: 0, studyHours: 0, exams: 0 },
        { questions: 0, studyHours: NaN, exams: -1 },
      ).level,
    ).toBe(1);
  });
  it("continues levels after the last available frame", () => {
    const progress = getProfileLevelProgress(
      { questions: 2500, studyHours: 250, exams: 50 },
      defaultLevelGoals,
    );
    expect(progress.level).toBe(26);
    expect(progress.unlockedFrames).toHaveLength(21);
  });
});
