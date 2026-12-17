import type {
  LevelGoals,
  MockExam,
  DailyQuestionRecord,
  ProfileFrame,
  StudySession,
} from "../types";

export const defaultLevelGoals: LevelGoals = {
  questions: 100,
  studyHours: 10,
  exams: 2,
};

export interface ProfileFrameTier {
  id: ProfileFrame;
  name: string;
  level: number;
  multiplier: number;
  imageUrl: string;
}

const summonerBorderLevels = [
  1, 30, 50, 75, 100, 125, 150, 175, 200, 225, 250, 275, 300, 325, 350, 375,
  400, 425, 450, 475, 500,
];

export const profileFrameTiers: ProfileFrameTier[] = summonerBorderLevels.map(
  (level, index) => ({
    id: `level-${level}`,
    name: `Nível ${index + 1}`,
    level: index + 1,
    multiplier: index,
    imageUrl: `https://wiki.leagueoflegends.com/en-us/images/Level_${level}_Summoner_Icon_Border.png`,
  }),
);

export function getProfileMetrics(
  sessions: StudySession[],
  exams: MockExam[],
  dailyQuestionRecords: DailyQuestionRecord[] = [],
) {
  const sessionQuestions = sessions.reduce(
    (sum, session) => sum + session.questions,
    0,
  );
  const examQuestions = exams.reduce((sum, exam) => sum + exam.total, 0);
  const correct =
    sessions.reduce((sum, session) => sum + session.correct, 0) +
    exams.reduce((sum, exam) => sum + exam.correct, 0) +
    dailyQuestionRecords.reduce((sum, record) => sum + record.correct, 0);
  const questions =
    sessionQuestions +
    examQuestions +
    dailyQuestionRecords.reduce((sum, record) => sum + record.questions, 0);
  return {
    questions,
    correct,
    incorrect: questions - correct,
    studyHours:
      sessions.reduce((sum, session) => sum + session.duration, 0) / 3600,
    exams: exams.length,
  };
}

/** Each complete set of all three goals advances one study level. */
export function getProfileLevelProgress(
  metrics: LevelGoals,
  goals: LevelGoals,
) {
  const keys = ["questions", "studyHours", "exams"] as const;
  const normalizedGoals = Object.fromEntries(
    keys.map((key) => [
      key,
      Number.isSafeInteger(goals[key]) && goals[key] >= 1
        ? goals[key]
        : defaultLevelGoals[key],
    ]),
  ) as unknown as LevelGoals;
  const completedGoals = Math.floor(
    Math.min(
      ...keys.map(
        (key) =>
          (Number.isFinite(metrics[key]) ? Math.max(0, metrics[key]) : 0) /
          normalizedGoals[key],
      ),
    ),
  );
  const level = completedGoals + 1;
  return {
    level,
    nextGoals: {
      questions: normalizedGoals.questions * level,
      studyHours: normalizedGoals.studyHours * level,
      exams: normalizedGoals.exams * level,
    },
    unlockedFrames: profileFrameTiers
      .filter((tier) => tier.level <= level)
      .map((tier) => tier.id),
  };
}

export function getUnlockedProfileFrames(
  metrics: LevelGoals,
  goals: LevelGoals,
) {
  return getProfileLevelProgress(metrics, goals).unlockedFrames;
}
