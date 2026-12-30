import type { Skill, TestResult } from '@livelearn/shared';

interface Question {
  id: string;
  skill: Skill;
  answer: string;
  points: number;
}

const normalize = (s: string) => s.trim().replace(/\s+/g, ' ').toLowerCase();

export function grade(questions: Question[], answers: Record<string, string>) {
  const by = new Map<Skill, { score: number; max: number }>();
  for (const q of questions) {
    const row = by.get(q.skill) ?? { score: 0, max: 0 };
    row.max += q.points;
    if (normalize(answers[q.id] ?? '') === normalize(q.answer)) row.score += q.points;
    by.set(q.skill, row);
  }
  const scoreBySkill: TestResult['scoreBySkill'] = [...by].map(([skill, r]) => ({
    skill,
    ...r,
    pct: r.max ? Math.round((r.score / r.max) * 100) : 0,
  }));
  return {
    scoreBySkill,
    totalScore: scoreBySkill.reduce((a, s) => a + s.score, 0),
    maxScore: scoreBySkill.reduce((a, s) => a + s.max, 0),
  };
}

/** Lộ trình: ưu tiên kỹ năng yếu nhất; bỏ kỹ năng đã đạt từ 80% trở lên. */
export function buildPathOrder<T>(
  scores: TestResult['scoreBySkill'],
  lessons: { id: T; skill: Skill }[],
  limit = 8,
): T[] {
  return [...scores]
    .filter((s) => s.pct < 80)
    .sort((a, b) => a.pct - b.pct)
    .flatMap((s) => lessons.filter((l) => l.skill === s.skill))
    .slice(0, limit)
    .map((l) => l.id);
}
