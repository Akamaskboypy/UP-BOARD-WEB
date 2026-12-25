export interface Chapter {
  name: string;
}

export interface SubjectData {
  sec?: string;
  unit?: string;
  title?: string;
  marks?: number;
  branch?: 'Physical' | 'Inorganic' | 'Organic';
  /** How this part is asked in the board paper, shown under the unit title. */
  note?: string;
  /** Short secondary text for a chapter (author, topics), keyed by chapter name. */
  details?: Record<string, string>;
  /** Only one of the chapters has to be studied (e.g. the khandkavya set for your district). */
  pickOne?: boolean;
  chapters: string[];
}

export type SubjectCode = 'phy' | 'chem' | 'math' | 'eng' | 'hin';

/**
 * Chapter progress by key. true (or 1) = done, 2 = revised, 3 = practised previous-year questions;
 * false or missing = not done. Stages are numbers so older app versions still read them as done.
 */
export interface ProgressState {
  [key: string]: boolean | number;
}

export type TimerMode = 'pomodoro' | 'stopwatch';
export type PomodoroPhase = 'focus' | 'shortBreak' | 'longBreak';
export type PomodoroPresetId = '25-5' | '50-10' | '90-15' | 'custom';
export type ThemeMode = 'light' | 'dark' | 'pitch';
export type ColorTheme = 'winter' | 'aurora' | 'sakura' | 'night' | 'forest' | 'ocean' | 'phoenix' | 'classic' | 'lavender' | 'rose' | 'sand' | 'graphite';

export interface StudySessionLog {
  id: string;
  date: string; // YYYY-MM-DD in local time
  subjectId: SubjectCode;
  chapter?: string;
  durationSeconds: number;
  mode: TimerMode | 'manual';
  completedAt: string; // ISO timestamp
}

export interface SharedSubjectSummary {
  done: number;
  total: number;
  pct: number;
  earnedMarks: number;
  totalMarks: number;
}

export interface SharedProgressDocument {
  ownerId: string;
  updatedAt: string;
  overallReadiness: {
    doneChapters: number;
    totalChapters: number;
    pct: number;
    earnedMarks: number;
    totalMarks: number;
  };
  subjectProgress: Record<string, SharedSubjectSummary>;
  dailyStudyMinutes: Record<string, number>;
  state: ProgressState;
  studyLogs: StudySessionLog[];
}
