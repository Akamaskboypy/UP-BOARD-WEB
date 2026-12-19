// Backup files and automatic daily copies of the student's chapters and study sessions.
// Restoring always merges: a chapter keeps whichever stage is further along and sessions are
// combined by id, so restoring never removes anything.
import { SUBJECTS, Stage, chapterKey, migrateProgress, stageOf, stageValue } from './constants';
import type { ProgressState, StudySessionLog } from './types';

export interface BackupData {
  progress: ProgressState;
  studyLogs: StudySessionLog[];
}

interface BackupFile extends BackupData {
  app: 'upboard';
  kind: 'backup';
  version: 1;
  exportedAt: string;
}

export interface Snapshot extends BackupData {
  /** Local day the copy was taken, YYYY-MM-DD */
  date: string;
  savedAt: string;
}

const SNAPSHOTS_KEY = 'upboard_snapshots';
const SNAPSHOT_DAYS = 5;
/** Firestore allows at most this many sessions in the workspace document */
const MAX_LOGS = 10000;

const VALID_SUBJECTS = new Set<string>(SUBJECTS.map((s) => s.id));
const VALID_MODES = new Set(['pomodoro', 'stopwatch', 'manual']);
const VALID_KEYS = new Set(SUBJECTS.flatMap((s) => s.data.flatMap((d) => d.chapters.map((c) => chapterKey(s.id, c)))));

export function localDay(d: Date = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function backupFileName(d: Date = new Date()): string {
  return `upboard-backup-${localDay(d)}.json`;
}

export function makeBackupJson(progress: ProgressState, studyLogs: StudySessionLog[]): string {
  const file: BackupFile = {
    app: 'upboard',
    kind: 'backup',
    version: 1,
    exportedAt: new Date().toISOString(),
    progress,
    studyLogs,
  };
  return JSON.stringify(file);
}

/** Keeps only chapters that exist in the current syllabus, with a valid stage */
function cleanProgress(raw: unknown): ProgressState {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const migrated = migrateProgress(raw as ProgressState);
  const out: ProgressState = {};
  Object.entries(migrated).forEach(([k, v]) => {
    if (!VALID_KEYS.has(k) || (typeof v !== 'boolean' && typeof v !== 'number')) return;
    const stage = stageOf(v);
    if (stage > 0) out[k] = stageValue(stage);
  });
  return out;
}

function cleanLogs(raw: unknown): StudySessionLog[] {
  if (!Array.isArray(raw)) return [];
  const out: StudySessionLog[] = [];
  raw.forEach((l) => {
    if (!l || typeof l !== 'object') return;
    const r = l as Record<string, unknown>;
    const seconds = Math.round(Number(r.durationSeconds));
    if (
      typeof r.id !== 'string' ||
      !r.id ||
      r.id.length > 100 ||
      typeof r.date !== 'string' ||
      !/^\d{4}-\d{2}-\d{2}$/.test(r.date) ||
      typeof r.subjectId !== 'string' ||
      !VALID_SUBJECTS.has(r.subjectId) ||
      typeof r.mode !== 'string' ||
      !VALID_MODES.has(r.mode) ||
      typeof r.completedAt !== 'string' ||
      !Number.isFinite(seconds) ||
      seconds < 1 ||
      seconds > 24 * 3600
    )
      return;
    out.push({
      id: r.id,
      date: r.date,
      subjectId: r.subjectId as StudySessionLog['subjectId'],
      durationSeconds: seconds,
      mode: r.mode as StudySessionLog['mode'],
      completedAt: r.completedAt.slice(0, 40),
      ...(typeof r.chapter === 'string' && r.chapter ? { chapter: r.chapter.slice(0, 200) } : {}),
    });
  });
  return out;
}

/** Reads a backup file. Throws an Error with a message fit to show the student. */
export function parseBackup(text: string): BackupData {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error("That file isn't a backup from this app.");
  }
  const r = data as Record<string, unknown> | null;
  if (!r || typeof r !== 'object' || r.app !== 'upboard' || r.kind !== 'backup') {
    throw new Error("That file isn't a backup from this app.");
  }
  if (typeof r.version !== 'number' || r.version > 1) {
    throw new Error('This backup was made by a newer version of the app. Update the app and try again.');
  }
  return { progress: cleanProgress(r.progress), studyLogs: cleanLogs(r.studyLogs) };
}

export interface MergeResult extends BackupData {
  /** Chapters that moved further along (e.g. not done → done, or done → revised) */
  chaptersAdded: number;
  sessionsAdded: number;
}

export function mergeBackup(
  progress: ProgressState,
  studyLogs: StudySessionLog[],
  incoming: BackupData
): MergeResult {
  const nextProgress: ProgressState = { ...progress };
  let chaptersAdded = 0;
  Object.entries(incoming.progress).forEach(([k, v]) => {
    const theirs = stageOf(v);
    if (theirs > stageOf(progress[k])) {
      nextProgress[k] = stageValue(theirs as Stage);
      chaptersAdded++;
    }
  });

  const have = new Set(studyLogs.map((l) => l.id));
  const added = incoming.studyLogs.filter((l) => !have.has(l.id));
  let nextLogs = studyLogs;
  if (added.length > 0) {
    nextLogs = [...studyLogs, ...added].sort((a, b) => (a.completedAt < b.completedAt ? -1 : a.completedAt > b.completedAt ? 1 : 0));
    if (nextLogs.length > MAX_LOGS) nextLogs = nextLogs.slice(-MAX_LOGS);
  }
  return { progress: nextProgress, studyLogs: nextLogs, chaptersAdded, sessionsAdded: added.length };
}

/** "Added back 3 chapters and 12 sessions." */
export function describeMerge(r: MergeResult): string {
  if (r.chaptersAdded === 0 && r.sessionsAdded === 0) return 'Nothing to add: you already have everything in it.';
  const parts: string[] = [];
  if (r.chaptersAdded) parts.push(`${r.chaptersAdded} chapter${r.chaptersAdded === 1 ? '' : 's'}`);
  if (r.sessionsAdded) parts.push(`${r.sessionsAdded} session${r.sessionsAdded === 1 ? '' : 's'}`);
  return `Added back ${parts.join(' and ')}.`;
}

// ------------------------------------------------------------------ daily copies on this device

export function loadSnapshots(): Snapshot[] {
  try {
    const raw = JSON.parse(localStorage.getItem(SNAPSHOTS_KEY) || '[]');
    if (!Array.isArray(raw)) return [];
    return raw
      .filter((s) => s && typeof s.date === 'string' && typeof s.savedAt === 'string')
      .map((s) => ({ date: s.date, savedAt: s.savedAt, progress: cleanProgress(s.progress), studyLogs: cleanLogs(s.studyLogs) }));
  } catch {
    return [];
  }
}

function storeSnapshots(list: Snapshot[]) {
  // Drop the oldest copies if the browser runs out of room
  for (let keep = list.length; keep > 0; keep--) {
    try {
      localStorage.setItem(SNAPSHOTS_KEY, JSON.stringify(list.slice(0, keep)));
      return;
    } catch {
      /* try again with fewer copies */
    }
  }
}

/**
 * Takes today's copy if there isn't one yet. Called once the student's data has loaded, so the
 * copy holds what they had when they opened the app, before anything changed today.
 */
export function takeDailySnapshot(progress: ProgressState, studyLogs: StudySessionLog[]) {
  const hasData = studyLogs.length > 0 || Object.values(progress).some(Boolean);
  if (!hasData) return;
  const today = localDay();
  const list = loadSnapshots();
  if (list[0]?.date === today) return;
  storeSnapshots(
    [{ date: today, savedAt: new Date().toISOString(), progress, studyLogs }, ...list.filter((s) => s.date !== today)].slice(
      0,
      SNAPSHOT_DAYS
    )
  );
}
