import { SUBJECTS, SubjectConfig, daysUntil, subjectStages } from './constants';
import type { ProgressState } from './types';
import { formatDate } from './format';

/** New chapters should be finished this many days before each exam, leaving the rest for revision. */
export const REVISION_DAYS = 7;

export interface SubjectPlan {
  subject: SubjectConfig;
  /** Days until the exam (negative once it has passed) */
  daysLeft: number;
  /** Chapters not done yet */
  left: number;
  /** Chapters done but not revised yet */
  toRevise: number;
  total: number;
  /** The day new chapters should be finished by (a week before the exam) */
  finishBy: Date;
  /** Days from today until finishBy; 0 or less means it's revision week already */
  daysToFinish: number;
  /** Chapters a day needed to finish by then (0 when nothing is left) */
  perDay: number;
}

export function subjectPlan(subject: SubjectConfig, progress: ProgressState, today: Date = new Date()): SubjectPlan {
  const stages = subjectStages(subject, progress);
  const daysLeft = daysUntil(subject.examDate, today);
  const [y, m, d] = subject.examDate.split('-').map(Number);
  const finishBy = new Date(y, m - 1, d - REVISION_DAYS);
  const daysToFinish = daysLeft - REVISION_DAYS;
  const left = stages.total - stages.done;
  // If revision week has started, whatever is left has to fit in the days before the exam
  const span = daysToFinish > 0 ? daysToFinish : Math.max(1, daysLeft);
  return {
    subject,
    daysLeft,
    left,
    toRevise: stages.done - stages.revised,
    total: stages.total,
    finishBy,
    daysToFinish,
    perDay: left > 0 ? left / span : 0,
  };
}

/** Every subject's plan, in exam order */
export function examPlans(progress: ProgressState, today: Date = new Date()): SubjectPlan[] {
  return [...SUBJECTS]
    .sort((a, b) => (a.examDate < b.examDate ? -1 : 1))
    .map((s) => subjectPlan(s, progress, today));
}

/** "2 a day", "1.5 a day", "1 every 3 days" */
export function paceLabel(perDay: number): string {
  if (perDay <= 0) return '';
  if (perDay >= 0.95) {
    const r = Math.round(perDay * 2) / 2; // nearest half
    return `${Number.isInteger(r) ? r : r.toFixed(1)} a day`;
  }
  const every = Math.round(1 / perDay);
  return every <= 1 ? '1 a day' : `1 every ${every} days`;
}

export function shortDate(d: Date): string {
  return formatDate(d, { weekday: 'short', month: 'short', day: 'numeric' }, 'en-US');
}
