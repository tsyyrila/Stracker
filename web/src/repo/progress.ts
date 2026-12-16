import { getDb } from '../db/connection';
import { todayLocal } from '../domain/dates';
import { unlockedXp, type Achievement } from '../domain/achievements';
import { computeProgress, levelForXp, sessionAward, type Progress } from '../domain/progress';
import { unlockedMilestoneXp, type Milestone } from '../domain/milestones';
import { getAchievements, getNewAchievements } from './achievements';
import { getMilestones, getNewMilestones } from './milestones';
import { finishedSessions, getNewQuests, getQuestXp } from './quests';
import { listSickDays } from './sickDays';

export function getProgress(): Progress {
  const bonusXp = unlockedXp(getAchievements()) + unlockedMilestoneXp(getMilestones()) + getQuestXp();
  return computeProgress(finishedSessions(), todayLocal(), bonusXp, listSickDays());
}

export interface SessionAward {
  xp: number;
  multiplier: number;
  /** The level after the workout's own XP, before its achievements. */
  level: number;
  leveledUp: boolean;
  /** What the session unlocked, lowest first, each with the level reached once its XP is added. */
  achievements: (Achievement & { level: number; leveledUp: boolean })[];
  /** Lifetime milestones the session crossed, after the achievements. */
  milestones: (Milestone & { level: number; leveledUp: boolean })[];
  /** Quests that are done with this session and were not without it, after the milestones. */
  quests: { text: string; xp: number; level: number; leveledUp: boolean }[];
  /** The level before this session's workout XP. */
  levelBefore: number;
  /** The level after everything the session earned. */
  levelAfter: number;
  /** Total XP before the session's workout XP. */
  xpBefore: number;
  /** Total XP after everything the session earned. */
  xpAfter: number;
}

export function getSessionAward(sessionId: number): SessionAward | null {
  const sessions = finishedSessions();
  const sickDays = listSickDays();
  const award = sessionAward(sessions, sessionId, sickDays);
  if (!award) return null;
  const lifts = getAchievements();
  const unlocked = getNewAchievements(sessionId);
  const newMilestones = getNewMilestones(sessionId);
  const newQuests = getNewQuests(sessionId);
  const bonusXp = unlockedXp(lifts) + unlockedMilestoneXp(getMilestones()) + getQuestXp();
  const { totalXp } = computeProgress(sessions, todayLocal(), bonusXp, sickDays);
  // Walk the toasts in the order they are shown: the workout, then achievements, milestones and quests.
  let xp = totalXp - award.xp - unlocked.reduce((sum, a) => sum + a.xp, 0)
    - newMilestones.reduce((sum, m) => sum + m.xp, 0) - newQuests.reduce((sum, d) => sum + d.quest.xp, 0);
  const xpBefore = xp;
  const levelBefore = levelForXp(xp);
  const step = (gain: number) => {
    const before = levelForXp(xp);
    xp += gain;
    const level = levelForXp(xp);
    return { level, leveledUp: level > before };
  };
  const workout = step(award.xp);
  const achievements = unlocked.map((a) => ({ ...a, ...step(a.xp) }));
  const milestones = newMilestones.map((m) => ({ ...m, ...step(m.xp) }));
  const quests = newQuests.map((d) => ({ text: d.quest.text, xp: d.quest.xp, ...step(d.quest.xp) }));
  return {
    ...award, ...workout, achievements, milestones, quests, levelBefore, levelAfter: levelForXp(xp), xpBefore, xpAfter: xp,
  };
}

export interface LastWorkoutXp extends SessionAward {
  sessionId: number;
  localDate: string;
  /** The workout's name, or Freestyle. */
  title: string;
}

/** The XP change of the most recently finished workout, for the Workout tab. */
export function getLastWorkoutXp(): LastWorkoutXp | null {
  const last = getDb().get<{ id: number; local_date: string; name: string | null }>(
    `SELECT w.id, w.local_date, t.name
       FROM workout_session w LEFT JOIN workout_template t ON t.id = w.template_id
      WHERE w.finished_at IS NOT NULL
      ORDER BY w.finished_at DESC, w.id DESC
      LIMIT 1`,
  );
  if (!last) return null;
  const award = getSessionAward(last.id);
  return award && { ...award, sessionId: last.id, localDate: last.local_date, title: last.name ?? 'Freestyle' };
}
