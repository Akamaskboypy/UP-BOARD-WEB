import { useState, useEffect, useCallback, useMemo, useRef, lazy, Suspense } from 'react';
import type { User } from 'firebase/auth';
import {
  BookOpen,
  ChartColumn,
  House,
  Check,
  ChevronsDownUp,
  ChevronsUpDown,
  Maximize2,
  Pause,
  Play,
  RotateCcw,
  Search,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Timer,
  X,
} from 'lucide-react';
import {
  SUBJECTS,
  Stage,
  chapterKey,
  daysUntil,
  migrateProgress,
  stageOf,
  stageValue,
  subjectStages,
  syllabusUnitCount,
  unitLabel,
  unitProgress,
} from './constants';
import {
  ColorTheme,
  PomodoroPhase,
  PomodoroPresetId,
  ProgressState,
  SharedProgressDocument,
  SharedSubjectSummary,
  StudySessionLog,
  SubjectCode,
  ThemeMode,
  TimerMode,
} from './types';
import { DEFAULT_COLOR_THEME, isColorTheme } from './themes';
import SubjectCard from './components/SubjectCard';
import SubjectSidePanel from './components/SubjectSidePanel';
import type { StudyTimerCalendarViewProps } from './components/StudyTimerCalendarView';
import { formatClockDigits, formatDurationHuman, getLocalDateString } from './time';
import ThemeSwitcher from './components/ThemeSwitcher';
import FocusTimerView from './components/FocusTimerView';
import { BackupData, backupFileName, describeMerge, makeBackupJson, mergeBackup, takeDailySnapshot } from './backup';
import HomeDashboard from './components/HomeDashboard';
import AppMark from './components/AppMark';
import firebaseConfig from '../firebase-applet-config.json';
import {
  applySystemBarsTheme,
  ensureNotificationPermission,
  hapticSuccess,
  hapticTap,
  isNativeApp,
  minimizeApp,
  saveTextFile,
  nativeGoogleIdToken,
  nativeGoogleSignOut,
  onAppResume,
  onBackButton,
  setFocusSystemUi,
  StudyApp,
  hideSplash,
} from './native';
import type { NativeAction, NativeTimerSnapshot } from './native';
import { formatDate } from './format';

// Screens that aren't on the first page load in the background after it has drawn
const loadStatsOverview = () => import('./components/StatsOverview');
const loadCalendarView = () => import('./components/StudyTimerCalendarView');
const StatsOverview = lazy(loadStatsOverview);
const StudyTimerCalendarView = lazy(loadCalendarView);
const FocusModeOverlay = lazy(() => import('./components/FocusModeOverlay'));
const AppSettingsModal = lazy(() => import('./components/AppSettingsModal'));
const ShareWithParentsModal = lazy(() => import('./components/ShareWithParentsModal'));

// Firebase is loaded on demand (see cloud.ts); with the placeholder config the app runs on local storage only
const isDummyConfig = firebaseConfig.apiKey === 'DUMMY_API_KEY';
type Cloud = typeof import('./cloud');
let cloud: Cloud | null = null;
let cloudPromise: Promise<Cloud> | null = null;
function loadCloud(): Promise<Cloud> {
  if (!cloudPromise) {
    cloudPromise = import('./cloud').then(
      (m) => (cloud = m),
      (e) => {
        cloudPromise = null; // let the next attempt try again
        throw e;
      }
    );
  }
  return cloudPromise;
}

// Who was signed in last time, so a returning student sees their saved data at once while Firebase
// checks the sign-in in the background (it asks Google's servers first, which can take seconds)
const SIGNED_IN_KEY = 'upboard_signed_in';
type CachedProfile = { name: string | null; photo: string | null };
function readCachedProfile(): CachedProfile | null {
  if (isDummyConfig) return null;
  try {
    const raw = localStorage.getItem(SIGNED_IN_KEY);
    if (!raw) return null;
    const v = JSON.parse(raw);
    return {
      name: typeof v?.name === 'string' ? v.name : null,
      photo: typeof v?.photo === 'string' && v.photo.startsWith('https://') ? v.photo : null,
    };
  } catch {
    return null;
  }
}

enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
    }[];
  };
}

function logFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
) {
  const currentUser = cloud?.auth.currentUser;
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: currentUser?.uid,
      emailVerified: currentUser?.emailVerified,
      isAnonymous: currentUser?.isAnonymous,
      tenantId: currentUser?.tenantId,
      providerInfo:
        currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
}

// Generate a cryptographically random 24-character alphanumeric token
function generateRandomShareToken(length = 24): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  const randomValues = new Uint8Array(length);
  window.crypto.getRandomValues(randomValues);
  let result = '';
  for (let i = 0; i < length; i++) {
    result += chars[randomValues[i] % chars.length];
  }
  return result;
}

// Build strictly anonymous SharedProgressDocument (Zero PII / Zero Email)
function buildSharedProgressPayload(
  ownerId: string,
  progressState: ProgressState,
  logs: StudySessionLog[]
): SharedProgressDocument {
  let doneChapters = 0;
  let totalChapters = 0;
  let totalEarnedMarks = 0;
  let totalAllMarks = 0;
  const subjectProgress: Record<string, SharedSubjectSummary> = {};

  SUBJECTS.forEach((subj) => {
    let sDone = 0;
    let sTotal = 0;
    let sEarnedMarks = 0;
    let sTotalMarks = 0;

    subj.data.forEach((unit) => {
      const { done: unitDone, total: unitTotal } = unitProgress(subj.id, unit, progressState);
      sTotal += unitTotal;
      sDone += unitDone;
      const m = unit.marks || 0;
      sTotalMarks += m;
      if (unitTotal > 0) {
        sEarnedMarks += (unitDone / unitTotal) * m;
      }
    });

    const sPct = sTotal > 0 ? Math.round((sDone / sTotal) * 100) : 0;
    subjectProgress[subj.id] = {
      done: sDone,
      total: sTotal,
      pct: sPct,
      earnedMarks: Math.round(sEarnedMarks),
      totalMarks: sTotalMarks,
    };

    doneChapters += sDone;
    totalChapters += sTotal;
    totalEarnedMarks += Math.round(sEarnedMarks);
    totalAllMarks += sTotalMarks;
  });

  const dailyStudyMinutes: Record<string, number> = {};
  const dailySecondsAccumulator: Record<string, number> = {};
  const sanitizedLogs: StudySessionLog[] = logs.slice(-2000).map((l) => {
    dailySecondsAccumulator[l.date] = (dailySecondsAccumulator[l.date] || 0) + l.durationSeconds;
    const cleanLog: StudySessionLog = {
      id: String(l.id),
      date: String(l.date),
      subjectId: l.subjectId,
      durationSeconds: Number(l.durationSeconds) || 0,
      mode: l.mode,
      completedAt: String(l.completedAt),
    };
    if (l.chapter) {
      cleanLog.chapter = String(l.chapter);
    }
    return cleanLog;
  });

  Object.entries(dailySecondsAccumulator).forEach(([dateKey, secs]) => {
    dailyStudyMinutes[dateKey] = Math.round(secs / 60);
  });

  return {
    ownerId,
    updatedAt: new Date().toISOString(),
    overallReadiness: {
      doneChapters,
      totalChapters,
      pct: totalChapters > 0 ? Math.round((doneChapters / totalChapters) * 100) : 0,
      earnedMarks: totalEarnedMarks,
      totalMarks: totalAllMarks,
    },
    subjectProgress,
    dailyStudyMinutes,
    state: progressState,
    studyLogs: sanitizedLogs,
  };
}

// Gentle Web Audio completion chime (no external audio files required)
function playCompletionChime() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const notes = [523.25, 659.25, 783.99]; // C5, E5, G5
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, ctx.currentTime + i * 0.14);
      gain.gain.setValueAtTime(0.12, ctx.currentTime + i * 0.14);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + i * 0.14 + 0.45);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + i * 0.14);
      osc.stop(ctx.currentTime + i * 0.14 + 0.45);
    });
  } catch {
    // Ignore audio context restrictions
  }
}

function getPresetDurations(
  preset: PomodoroPresetId,
  customFocus: number,
  customBreak: number
): { focus: number; shortBreak: number; longBreak: number } {
  switch (preset) {
    case '25-5':
      return { focus: 25 * 60, shortBreak: 5 * 60, longBreak: 15 * 60 };
    case '50-10':
      return { focus: 50 * 60, shortBreak: 10 * 60, longBreak: 20 * 60 };
    case '90-15':
      return { focus: 90 * 60, shortBreak: 15 * 60, longBreak: 30 * 60 };
    case 'custom':
      return {
        focus: Math.max(1, customFocus) * 60,
        shortBreak: Math.max(1, customBreak) * 60,
        longBreak: Math.max(5, customBreak * 2) * 60,
      };
  }
}

const ACTIVE_TIMER_STORAGE_KEY = 'upboard_active_timer';
const PENDING_CLOSE_LOG_KEY = 'upboard_pending_close_log';

interface PersistedTimerState {
  timerMode: TimerMode;
  pomodoroPhase: PomodoroPhase;
  presetId: PomodoroPresetId;
  customFocusMins: number;
  customBreakMins: number;
  timerSubject: SubjectCode;
  timerChapter: string;
  isRunning: boolean;
  accumulatedSeconds: number;
  runStartedAtMs: number | null;
  lastHeartbeatMs: number;
}

type PendingCloseLog = Omit<StudySessionLog, 'id'>;

function loadInitialTimerState(): PersistedTimerState & {
  pendingCloseLog: PendingCloseLog | null;
} {
  const defaults: PersistedTimerState & { pendingCloseLog: PendingCloseLog | null } = {
    timerMode: 'pomodoro',
    pomodoroPhase: 'focus',
    presetId: '25-5',
    customFocusMins: 25,
    customBreakMins: 5,
    timerSubject: 'phy',
    timerChapter: '',
    isRunning: false,
    accumulatedSeconds: 0,
    runStartedAtMs: null,
    lastHeartbeatMs: Date.now(),
    pendingCloseLog: null,
  };

  try {
    let pendingCloseLog: PendingCloseLog | null = null;
    const rawPending = localStorage.getItem(PENDING_CLOSE_LOG_KEY);
    if (rawPending) {
      const parsedPending = JSON.parse(rawPending) as Partial<PendingCloseLog>;
      if (
        parsedPending &&
        typeof parsedPending.date === 'string' &&
        typeof parsedPending.subjectId === 'string' &&
        typeof parsedPending.durationSeconds === 'number' &&
        parsedPending.durationSeconds >= 1 &&
        typeof parsedPending.completedAt === 'string'
      ) {
        pendingCloseLog = {
          date: parsedPending.date,
          subjectId: parsedPending.subjectId as SubjectCode,
          durationSeconds: Math.round(parsedPending.durationSeconds),
          mode:
            parsedPending.mode === 'stopwatch' || parsedPending.mode === 'pomodoro'
              ? parsedPending.mode
              : 'pomodoro',
          completedAt: parsedPending.completedAt,
          ...(typeof parsedPending.chapter === 'string' && parsedPending.chapter
            ? { chapter: parsedPending.chapter }
            : {}),
        };
      }
    }

    const raw = localStorage.getItem(ACTIVE_TIMER_STORAGE_KEY);
    if (!raw) {
      return { ...defaults, pendingCloseLog };
    }
    const parsed = JSON.parse(raw) as Partial<PersistedTimerState>;

    const timerMode: TimerMode =
      parsed.timerMode === 'stopwatch' || parsed.timerMode === 'pomodoro'
        ? parsed.timerMode
        : 'pomodoro';
    const pomodoroPhase: PomodoroPhase =
      parsed.pomodoroPhase === 'focus' ||
      parsed.pomodoroPhase === 'shortBreak' ||
      parsed.pomodoroPhase === 'longBreak'
        ? parsed.pomodoroPhase
        : 'focus';
    const presetId: PomodoroPresetId =
      parsed.presetId === '25-5' ||
      parsed.presetId === '50-10' ||
      parsed.presetId === '90-15' ||
      parsed.presetId === 'custom'
        ? parsed.presetId
        : '25-5';
    const customFocusMins =
      typeof parsed.customFocusMins === 'number' && parsed.customFocusMins >= 1
        ? Math.min(180, Math.round(parsed.customFocusMins))
        : 25;
    const customBreakMins =
      typeof parsed.customBreakMins === 'number' && parsed.customBreakMins >= 1
        ? Math.min(60, Math.round(parsed.customBreakMins))
        : 5;
    const validSubjects: SubjectCode[] = ['phy', 'chem', 'math', 'eng', 'hin'];
    const timerSubject: SubjectCode = validSubjects.includes(parsed.timerSubject as SubjectCode)
      ? (parsed.timerSubject as SubjectCode)
      : 'phy';
    const timerChapter = typeof parsed.timerChapter === 'string' ? parsed.timerChapter : '';
    const accumulatedSeconds =
      typeof parsed.accumulatedSeconds === 'number' && parsed.accumulatedSeconds >= 0
        ? Math.floor(parsed.accumulatedSeconds)
        : 0;
    const wasRunning = Boolean(parsed.isRunning);
    const runStartedAtMs =
      wasRunning && typeof parsed.runStartedAtMs === 'number' && parsed.runStartedAtMs > 0
        ? parsed.runStartedAtMs
        : null;
    const lastHeartbeatMs =
      typeof parsed.lastHeartbeatMs === 'number' && parsed.lastHeartbeatMs > 0
        ? parsed.lastHeartbeatMs
        : runStartedAtMs || Date.now();

    // Android app: the timer keeps running while the app is closed (native notification + alarm),
    // so restore it exactly as it was instead of stopping it.
    if (isNativeApp && !pendingCloseLog) {
      const restored: PersistedTimerState = {
        timerMode,
        pomodoroPhase,
        presetId,
        customFocusMins,
        customBreakMins,
        timerSubject,
        timerChapter,
        isRunning: runStartedAtMs !== null,
        accumulatedSeconds,
        runStartedAtMs,
        lastHeartbeatMs: Date.now(),
      };
      return { ...restored, pendingCloseLog: null };
    }

    // Fallback if app/PWA was force-killed without firing beforeunload/pagehide:
    // recover elapsed time only up to lastHeartbeatMs (never count time while app was closed)
    // and ensure the timer starts stopped on reopen.
    if (!pendingCloseLog && (wasRunning || accumulatedSeconds >= 1)) {
      let elapsedAtLastActive = accumulatedSeconds;
      if (wasRunning && runStartedAtMs) {
        elapsedAtLastActive += Math.max(0, Math.floor((lastHeartbeatMs - runStartedAtMs) / 1000));
      }
      if (timerMode === 'pomodoro' && pomodoroPhase === 'focus') {
        const focusCap = getPresetDurations(presetId, customFocusMins, customBreakMins).focus;
        elapsedAtLastActive = Math.min(focusCap, elapsedAtLastActive);
      }
      if ((timerMode === 'stopwatch' || pomodoroPhase === 'focus') && elapsedAtLastActive >= 1) {
        const closedDate = new Date(lastHeartbeatMs);
        pendingCloseLog = {
          date: getLocalDateString(closedDate),
          subjectId: timerSubject,
          ...(timerChapter ? { chapter: timerChapter } : {}),
          durationSeconds: elapsedAtLastActive,
          mode: timerMode,
          completedAt: closedDate.toISOString(),
        };
        localStorage.setItem(PENDING_CLOSE_LOG_KEY, JSON.stringify(pendingCloseLog));
      }
    }

    const stoppedState: PersistedTimerState = {
      timerMode,
      pomodoroPhase: 'focus',
      presetId,
      customFocusMins,
      customBreakMins,
      timerSubject,
      timerChapter,
      isRunning: false,
      accumulatedSeconds: 0,
      runStartedAtMs: null,
      lastHeartbeatMs: Date.now(),
    };
    localStorage.setItem(ACTIVE_TIMER_STORAGE_KEY, JSON.stringify(stoppedState));

    return {
      ...stoppedState,
      pendingCloseLog,
    };
  } catch {
    return defaults;
  }
}

export default function App() {
  // Detect /parent/[token] route
  const parentRouteToken = useMemo(() => {
    const match = window.location.pathname.match(/^\/parent\/([a-zA-Z0-9_-]+)\/?$/);
    if (match && match[1]) return match[1];
    const params = new URLSearchParams(window.location.search);
    return params.get('parent');
  }, []);

  const isParentView = Boolean(parentRouteToken);

  const [workspaceView, setWorkspaceView] = useState<'home' | 'curriculum' | 'timer' | 'stats'>('home');
  const [activeTab, setActiveTab] = useState<SubjectCode>('phy');

  const [progress, setProgress] = useState<ProgressState>(() => {
    if (isParentView) return {};
    try {
      const saved = localStorage.getItem('upboard_progress');
      return saved ? migrateProgress(JSON.parse(saved)) : {};
    } catch {
      return {};
    }
  });

  const [studyLogs, setStudyLogs] = useState<StudySessionLog[]>(() => {
    if (isParentView) return [];
    try {
      const saved = localStorage.getItem('upboard_study_logs');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  // Student's active Parent Share Token
  const [parentShareToken, setParentShareToken] = useState<string | null>(() => {
    if (isParentView) return null;
    return localStorage.getItem('upboard_parent_token') || null;
  });
  const [isShareModalOpen, setIsShareModalOpen] = useState(false);
  const [focusModeOpen, setFocusModeOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [isUpdatingShareLink, setIsUpdatingShareLink] = useState(false);

  // Parent View Loading / Not Found State
  const [parentViewLoading, setParentViewLoading] = useState<boolean>(isParentView);
  const [parentViewNotFound, setParentViewNotFound] = useState<boolean>(false);
  const [parentLastUpdated, setParentLastUpdated] = useState<string | null>(null);

  const [user, setUser] = useState<User | null>(null);
  const [isAuthReady, setIsAuthReady] = useState(isDummyConfig || isParentView);
  const [cachedProfile] = useState<CachedProfile | null>(() => (isParentView ? null : readCachedProfile()));
  // Signed in last time and Firebase hasn't answered yet: show the app from local data meanwhile
  const awaitingKnownUser = !isAuthReady && cachedProfile !== null;
  const showingLoader = (!isAuthReady && !awaitingKnownUser) || parentViewLoading;
  useEffect(() => {
    if (showingLoader) return;
    hideSplash();
    // Have the Stats screen ready before it's opened
    const t = setTimeout(() => {
      loadStatsOverview();
      loadCalendarView();
    }, 1500);
    return () => clearTimeout(t);
  }, [showingLoader]);
  const awaitingKnownUserRef = useRef(awaitingKnownUser);
  awaitingKnownUserRef.current = awaitingKnownUser;
  // Changes made in that window are merged into the cloud copy once it arrives
  const unsyncedLocalEditsRef = useRef(false);
  const saveWorkspaceRef = useRef<(p: ProgressState, l: StudySessionLog[]) => void>(() => {});
  const [authError, setAuthError] = useState<string | null>(null);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [syncStatus, setSyncStatus] = useState<{
    status: 'synced' | 'syncing' | 'connecting' | 'error';
    text: string;
  }>({
    status: isDummyConfig ? 'synced' : 'connecting',
    text: isDummyConfig ? 'Local Workspace' : 'Connecting...',
  });

  const [theme, setTheme] = useState<ThemeMode>(() => {
    try {
      const savedTheme = localStorage.getItem('upboard_theme');
      if (savedTheme === 'light' || savedTheme === 'dark' || savedTheme === 'pitch') {
        return savedTheme;
      }
      const legacyDark = localStorage.getItem('upboard_darkmode');
      if (legacyDark !== null) {
        return JSON.parse(legacyDark) ? 'dark' : 'light';
      }
    } catch {
      // Ignore storage errors
    }
    return 'light';
  });
  const isDark = theme !== 'light';
  const [colorTheme, setColorTheme] = useState<ColorTheme>(() => {
    try {
      const saved = localStorage.getItem('upboard_color_theme');
      if (isColorTheme(saved)) return saved;
    } catch {
      // Ignore storage errors
    }
    return DEFAULT_COLOR_THEME;
  });

  // Workspace UI Filters & State
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'completed'>('all');
  const [branchFilter, setBranchFilter] = useState<'all' | 'Physical' | 'Inorganic' | 'Organic'>('all');
  const [collapsedUnits, setCollapsedUnits] = useState<Record<string, boolean>>({});
  const [highlightedUnit, setHighlightedUnit] = useState<number | null>(null);
  const [confirmResetSubject, setConfirmResetSubject] = useState(false);

  // Persistent Drift-Free Timer Engine State (restored across reloads & closes)
  const [initialTimer] = useState(() => (isParentView ? null : loadInitialTimerState()));
  const [timerMode, setTimerMode] = useState<TimerMode>(initialTimer?.timerMode ?? 'pomodoro');
  const [pomodoroPhase, setPomodoroPhase] = useState<PomodoroPhase>(
    initialTimer?.pomodoroPhase ?? 'focus'
  );
  const [presetId, setPresetId] = useState<PomodoroPresetId>(initialTimer?.presetId ?? '25-5');
  const [customFocusMins, setCustomFocusMins] = useState<number>(
    initialTimer?.customFocusMins ?? 25
  );
  const [customBreakMins, setCustomBreakMins] = useState<number>(
    initialTimer?.customBreakMins ?? 5
  );
  const [timerSubject, setTimerSubject] = useState<SubjectCode>(
    initialTimer?.timerSubject ?? 'phy'
  );
  const [timerChapter, setTimerChapter] = useState<string>(initialTimer?.timerChapter ?? '');
  const [isRunning, setIsRunning] = useState<boolean>(initialTimer?.isRunning ?? false);
  const [accumulatedSeconds, setAccumulatedSeconds] = useState<number>(
    initialTimer?.accumulatedSeconds ?? 0
  );
  const [runStartedAtMs, setRunStartedAtMs] = useState<number | null>(
    initialTimer?.runStartedAtMs ?? null
  );
  const [tickNowMs, setTickNowMs] = useState<number>(() => Date.now());
  const [cloudHydrated, setCloudHydrated] = useState<boolean>(isDummyConfig || isParentView);
  const [timerRecoveryNotice, setTimerRecoveryNotice] = useState<string | null>(null);
  // Android app: wait until the native timer state is merged in before completing Pomodoros or syncing back
  const [nativeTimerReady, setNativeTimerReady] = useState<boolean>(!isNativeApp);
  const [pendingCloseLog, setPendingCloseLog] = useState<PendingCloseLog | null>(
    initialTimer?.pendingCloseLog ?? null
  );

  const durations = useMemo(
    () => getPresetDurations(presetId, customFocusMins, customBreakMins),
    [presetId, customFocusMins, customBreakMins]
  );

  const targetSeconds = useMemo(() => {
    if (timerMode === 'stopwatch') return 0;
    return durations[pomodoroPhase];
  }, [timerMode, durations, pomodoroPhase]);

  const totalElapsedSeconds = useMemo(() => {
    if (!isRunning || !runStartedAtMs) return accumulatedSeconds;
    const delta = Math.max(0, Math.floor((tickNowMs - runStartedAtMs) / 1000));
    return accumulatedSeconds + delta;
  }, [isRunning, runStartedAtMs, tickNowMs, accumulatedSeconds]);

  const displaySeconds = useMemo(() => {
    if (timerMode === 'stopwatch') {
      return totalElapsedSeconds;
    }
    return Math.max(0, targetSeconds - totalElapsedSeconds);
  }, [timerMode, totalElapsedSeconds, targetSeconds]);

  const elapsedFocusSeconds = useMemo(() => {
    if (timerMode === 'pomodoro' && pomodoroPhase !== 'focus') return 0;
    return totalElapsedSeconds;
  }, [timerMode, pomodoroPhase, totalElapsedSeconds]);

  // Keep latest state refs for cloud sync inside timer completion callbacks
  const progressRef = useRef(progress);
  progressRef.current = progress;
  const studyLogsRef = useRef(studyLogs);
  studyLogsRef.current = studyLogs;
  const parentShareTokenRef = useRef(parentShareToken);
  parentShareTokenRef.current = parentShareToken;

  // Sync theme classes ('dark', 'pitch'), the colour theme (data-theme) and the browser / Android bar colours
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark' || theme === 'pitch') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    if (theme === 'pitch') {
      root.classList.add('pitch');
    } else {
      root.classList.remove('pitch');
    }
    if (colorTheme === DEFAULT_COLOR_THEME) {
      delete root.dataset.theme;
    } else {
      root.dataset.theme = colorTheme;
    }

    try {
      localStorage.setItem('upboard_theme', theme);
      localStorage.setItem('upboard_darkmode', JSON.stringify(theme !== 'light'));
      localStorage.setItem('upboard_color_theme', colorTheme);
    } catch {
      // Ignore storage errors
    }

    // themes.css defines every page colour as #RRGGBB, so this is ready for Android and theme-color
    const pageColor = getComputedStyle(root).getPropertyValue('--bg-canvas').trim();
    applySystemBarsTheme(theme, pageColor);

    const metaThemeColor = document.querySelector('meta[name="theme-color"]');
    if (metaThemeColor && pageColor) {
      metaThemeColor.setAttribute('content', pageColor);
    }
  }, [theme, colorTheme]);

  const [avatarImgError, setAvatarImgError] = useState(false);

  // Initialize Auth (for student workspace)
  useEffect(() => {
    if (isDummyConfig || isParentView) return;
    let cancelled = false;
    let unsubscribe: (() => void) | undefined;
    loadCloud().then(
      ({ auth, onAuthStateChanged }) => {
        if (cancelled) return;
        unsubscribe = onAuthStateChanged(auth, (u) => {
          setUser(u);
          try {
            if (u) {
              const photo = u.photoURL || u.providerData?.[0]?.photoURL || null;
              localStorage.setItem(SIGNED_IN_KEY, JSON.stringify({ name: u.displayName || null, photo }));
            } else {
              localStorage.removeItem(SIGNED_IN_KEY);
            }
          } catch {
            // Storage full or blocked: the app just waits for Firebase next time
          }
          if (!u) {
            setCloudHydrated(false);
          }
          setAvatarImgError(false);
          setIsAuthReady(true);
        });
      },
      () => {
        // Firebase failed to load: show the sign-in screen, whose button tries again
        if (!cancelled) setIsAuthReady(true);
      }
    );
    return () => {
      cancelled = true;
      unsubscribe?.();
    };
  }, [isParentView]);

  // Subscribe to /shared_progress/{token} when in Parent View (no login required)
  useEffect(() => {
    if (!isParentView || !parentRouteToken) return;

    if (isDummyConfig) {
      // LocalStorage fallback when running in local/dummy Firebase config
      const savedShared = localStorage.getItem(`upboard_shared_${parentRouteToken}`);
      if (savedShared) {
        try {
          const parsed = JSON.parse(savedShared) as SharedProgressDocument;
          setProgress(migrateProgress(parsed.state || {}));
          setStudyLogs(Array.isArray(parsed.studyLogs) ? parsed.studyLogs : []);
          setParentLastUpdated(parsed.updatedAt || null);
          setParentViewNotFound(false);
        } catch {
          setParentViewNotFound(true);
        }
      } else {
        setParentViewNotFound(true);
      }
      setParentViewLoading(false);
      return;
    }

    setParentViewLoading(true);
    const sharedPath = `shared_progress/${parentRouteToken}`;
    let cancelled = false;
    let unsubscribe: (() => void) | undefined;
    loadCloud().then(({ db, doc, onSnapshot }) => {
      if (cancelled) return;
      unsubscribe = onSnapshot(
      doc(db, 'shared_progress', parentRouteToken),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as SharedProgressDocument;
          setProgress(migrateProgress(data.state || {}));
          setStudyLogs(Array.isArray(data.studyLogs) ? data.studyLogs : []);
          setParentLastUpdated(data.updatedAt || null);
          setParentViewNotFound(false);
        } else {
          setParentViewNotFound(true);
        }
        setParentViewLoading(false);
      },
      (error) => {
        logFirestoreError(error, OperationType.GET, sharedPath);
        setParentViewNotFound(true);
        setParentViewLoading(false);
      }
      );
    }, () => {
      if (cancelled) return;
      setParentViewNotFound(true);
      setParentViewLoading(false);
    });

    return () => {
      cancelled = true;
      unsubscribe?.();
    };
  }, [isParentView, parentRouteToken]);

  const handleGoogleSignIn = async () => {
    if (isSigningIn) return;
    setIsSigningIn(true);
    setAuthError(null);
    try {
      const { auth, GoogleAuthProvider, signInWithCredential, signInWithPopup } = await loadCloud();
      if (isNativeApp) {
        // Android app: native Google account picker, then hand the token to Firebase
        const idToken = await nativeGoogleIdToken(firebaseConfig.oAuthClientId);
        await signInWithCredential(auth, GoogleAuthProvider.credential(idToken));
      } else {
        const provider = new GoogleAuthProvider();
        await signInWithPopup(auth, provider);
      }
    } catch (error: unknown) {
      console.error('Error signing in with Google:', error);
      const errObj = error as { code?: string; message?: string };
      const msg = (errObj.message || '').toLowerCase();
      if (
        isNativeApp &&
        (msg.includes('developer') ||
          msg.includes('10:') ||
          msg.includes('[16]') ||
          msg.includes('reauth') ||
          msg.includes('no credential'))
      ) {
        // Google does not recognise this app (package name + signing SHA-1 not registered in Firebase)
        setAuthError(
          'Google sign-in is not set up for this app yet. In the Firebase console, add an Android app with package name io.github.akamaskboypy.upboard and this app\'s SHA-1 fingerprint, then try again.'
        );
      } else if (isNativeApp && msg.includes('cancel')) {
        setAuthError('Sign-in was cancelled. Please try again.');
      } else if (errObj.code === 'auth/popup-closed-by-user') {
        setAuthError('Sign-in popup was closed before completing. Please try again.');
      } else {
        setAuthError(errObj.message || 'Failed to sign in. Please try again.');
      }
    } finally {
      setIsSigningIn(false);
    }
  };

  // Sync student's private workspace (`state`, `studyLogs`, `parentShareToken`) with Firestore
  useEffect(() => {
    if (isDummyConfig || isParentView || !user || !isAuthReady) return;

    setSyncStatus({ status: 'syncing', text: 'Syncing...' });
    const docPath = `artifacts/upboard-checklist/users/${user.uid}/progress/upboard_5subj_tasks`;
    let cancelled = false;
    let unsubscribe: (() => void) | undefined;
    loadCloud().then(({ db, doc, onSnapshot }) => {
      if (cancelled) return;
      const docRef = doc(
      db,
      'artifacts',
      'upboard-checklist',
      'users',
      user.uid,
      'progress',
      'upboard_5subj_tasks'
    );

      unsubscribe = onSnapshot(
      docRef,
      (snap) => {
        if (unsyncedLocalEditsRef.current) {
          // Edits made while the sign-in was being checked: merge them into the cloud copy and save
          unsyncedLocalEditsRef.current = false;
          const data = snap.exists() ? snap.data() : {};
          const merged = mergeBackup(
            migrateProgress(data.state || {}),
            Array.isArray(data.studyLogs) ? data.studyLogs : [],
            { progress: progressRef.current, studyLogs: studyLogsRef.current }
          );
          if (typeof data.parentShareToken === 'string' && data.parentShareToken) {
            setParentShareToken(data.parentShareToken);
            localStorage.setItem('upboard_parent_token', data.parentShareToken);
          }
          setProgress(merged.progress);
          setStudyLogs(merged.studyLogs);
          saveWorkspaceRef.current(merged.progress, merged.studyLogs);
          setCloudHydrated(true);
          return;
        }
        if (snap.exists()) {
          const data = snap.data();
          if (data.state) {
            const migratedState = migrateProgress(data.state);
            setProgress(migratedState);
            localStorage.setItem('upboard_progress', JSON.stringify(migratedState));
          }
          if (Array.isArray(data.studyLogs)) {
            setStudyLogs(data.studyLogs);
            localStorage.setItem('upboard_study_logs', JSON.stringify(data.studyLogs));
          }
          if (typeof data.parentShareToken === 'string' && data.parentShareToken) {
            setParentShareToken(data.parentShareToken);
            localStorage.setItem('upboard_parent_token', data.parentShareToken);
          }
          setSyncStatus({
            status: 'synced',
            text: `Synced · ${formatDate(new Date(), { hour: '2-digit', minute: '2-digit' })}`,
          });
        } else {
          setSyncStatus({ status: 'synced', text: 'Cloud Ready' });
        }
        setCloudHydrated(true);
      },
      (error) => {
        logFirestoreError(error, OperationType.GET, docPath);
        setSyncStatus({ status: 'error', text: 'Sync failed' });
        setCloudHydrated(true);
      }
      );
    }, () => {
      if (!cancelled) setSyncStatus({ status: 'error', text: 'Sync failed' });
    });

    return () => {
      cancelled = true;
      unsubscribe?.();
    };
  }, [user, isAuthReady, isParentView]);

  // Background sync helper for shared_progress/{token}
  const syncSharedProgressInBackground = useCallback(
    async (
      activeToken: string | null,
      newProgress: ProgressState,
      newLogs: StudySessionLog[]
    ) => {
      if (!activeToken || isParentView) return;
      const ownerUid = user?.uid || 'local-user';
      const payload = buildSharedProgressPayload(ownerUid, newProgress, newLogs);

      localStorage.setItem(`upboard_shared_${activeToken}`, JSON.stringify(payload));

      if (isDummyConfig || !user || !isAuthReady) return;
      const sharedPath = `shared_progress/${activeToken}`;
      try {
        const { db, doc, setDoc } = await loadCloud();
        await setDoc(doc(db, 'shared_progress', activeToken), payload);
      } catch (e) {
        logFirestoreError(e, OperationType.WRITE, sharedPath);
      }
    },
    [user, isAuthReady, isParentView]
  );

  // Ensure existing parentShareToken document stays synced when student opens the app
  useEffect(() => {
    if (isParentView || !parentShareToken || !cloudHydrated) return;
    if (!isDummyConfig && (!user || !isAuthReady)) return;
    syncSharedProgressInBackground(parentShareToken, progress, studyLogs);
  }, [parentShareToken, user, isAuthReady, isParentView, cloudHydrated]);

  const saveWorkspaceToCloud = useCallback(
    async (
      newProgress: ProgressState,
      newLogs: StudySessionLog[],
      overrideShareToken?: string | null
    ) => {
      if (isParentView) return;
      const tokenToUse =
        overrideShareToken !== undefined ? overrideShareToken : parentShareTokenRef.current;

      localStorage.setItem('upboard_progress', JSON.stringify(newProgress));
      localStorage.setItem('upboard_study_logs', JSON.stringify(newLogs));

      const sanitizedLogs: StudySessionLog[] = newLogs.map((l) => ({
        id: String(l.id),
        date: String(l.date),
        subjectId: l.subjectId,
        durationSeconds: Math.max(1, Math.round(Number(l.durationSeconds) || 0)),
        mode: l.mode,
        completedAt: String(l.completedAt),
        ...(l.chapter ? { chapter: String(l.chapter) } : {}),
      }));

      if (isDummyConfig) {
        if (tokenToUse) {
          syncSharedProgressInBackground(tokenToUse, newProgress, sanitizedLogs);
        }
        setSyncStatus({
          status: 'synced',
          text: `Saved · ${formatDate(new Date(), { hour: '2-digit', minute: '2-digit' })}`,
        });
        return;
      }
      if (!user || !isAuthReady) {
        // Saved on this device; sent to the cloud once the sign-in check finishes
        if (awaitingKnownUserRef.current) unsyncedLocalEditsRef.current = true;
        return;
      }
      setSyncStatus({ status: 'syncing', text: 'Saving...' });
      const docPath = `artifacts/upboard-checklist/users/${user.uid}/progress/upboard_5subj_tasks`;
      try {
        const { db, doc, setDoc } = await loadCloud();
        const docRef = doc(
          db,
          'artifacts',
          'upboard-checklist',
          'users',
          user.uid,
          'progress',
          'upboard_5subj_tasks'
        );
        await setDoc(
          docRef,
          {
            state: newProgress,
            studyLogs: sanitizedLogs,
            ...(tokenToUse ? { parentShareToken: tokenToUse } : {}),
          },
          { merge: true }
        );
        // Update shared_progress/{token} only after the private workspace records the token:
        // Firestore rules only allow writing the share document whose token matches it.
        if (tokenToUse) {
          syncSharedProgressInBackground(tokenToUse, newProgress, sanitizedLogs);
        }
        setSyncStatus({
          status: 'synced',
          text: `Synced · ${formatDate(new Date(), { hour: '2-digit', minute: '2-digit' })}`,
        });
      } catch (e) {
        logFirestoreError(e, OperationType.WRITE, docPath);
        setSyncStatus({ status: 'error', text: 'Save error' });
      }
    },
    [user, isAuthReady, isParentView, syncSharedProgressInBackground]
  );
  saveWorkspaceRef.current = saveWorkspaceToCloud;

  // Generate a new secret parent link or reset/delete the existing one
  const handleGenerateOrResetParentLink = useCallback(async () => {
    if (isParentView || isUpdatingShareLink) return;
    setIsUpdatingShareLink(true);
    const oldToken = parentShareTokenRef.current;
    const newToken = generateRandomShareToken(24);

    try {
      // 1. Delete old shared_progress document so the old link immediately stops working
      if (oldToken) {
        localStorage.removeItem(`upboard_shared_${oldToken}`);
        if (!isDummyConfig && user) {
          const oldPath = `shared_progress/${oldToken}`;
          try {
            const { db, doc, deleteDoc } = await loadCloud();
            await deleteDoc(doc(db, 'shared_progress', oldToken));
          } catch (e) {
            logFirestoreError(e, OperationType.DELETE, oldPath);
          }
        }
      }

      // 2. Save new token and create new shared_progress/{newToken} document
      setParentShareToken(newToken);
      parentShareTokenRef.current = newToken;
      localStorage.setItem('upboard_parent_token', newToken);

      // saveWorkspaceToCloud records the new token privately first, then creates the shared document
      await saveWorkspaceToCloud(progressRef.current, studyLogsRef.current, newToken);
    } finally {
      setIsUpdatingShareLink(false);
    }
  }, [isParentView, isUpdatingShareLink, user, syncSharedProgressInBackground, saveWorkspaceToCloud]);

  // Automatically generate initial token when student opens "Share with Parents" modal for the first time
  const handleOpenShareModal = () => {
    setIsShareModalOpen(true);
    if (!parentShareToken && !isUpdatingShareLink) {
      handleGenerateOrResetParentLink();
    }
  };

  const appendStudyLog = useCallback(
    (entry: Omit<StudySessionLog, 'id' | 'completedAt'> & { completedAt?: string }) => {
      if (isParentView) return;
      const completedAtIso = entry.completedAt || new Date().toISOString();
      // Guard against duplicate logs (e.g. StrictMode double-effect on offline recovery)
      if (
        entry.completedAt &&
        studyLogsRef.current.some(
          (l) =>
            l.completedAt === completedAtIso &&
            l.subjectId === entry.subjectId &&
            l.mode === entry.mode
        )
      ) {
        return;
      }
      const newLog: StudySessionLog = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        date: entry.date,
        subjectId: entry.subjectId,
        durationSeconds: Math.max(1, Math.round(entry.durationSeconds)),
        mode: entry.mode,
        completedAt: completedAtIso,
        ...(entry.chapter ? { chapter: entry.chapter } : {}),
      };
      const updated = [...studyLogsRef.current, newLog];
      studyLogsRef.current = updated;
      setStudyLogs(updated);
      saveWorkspaceToCloud(progressRef.current, updated);
    },
    [saveWorkspaceToCloud, isParentView]
  );

  // The last deleted session, kept for a few seconds so it can be restored with Undo
  const [deletedLog, setDeletedLog] = useState<{ log: StudySessionLog; index: number } | null>(null);

  const handleDeleteStudyLog = useCallback(
    (id: string) => {
      if (isParentView) return;
      const index = studyLogsRef.current.findIndex((l) => l.id === id);
      if (index < 0) return;
      const removed = studyLogsRef.current[index];
      const updated = studyLogsRef.current.filter((l) => l.id !== id);
      studyLogsRef.current = updated;
      setStudyLogs(updated);
      saveWorkspaceToCloud(progressRef.current, updated);
      setDeletedLog({ log: removed, index });
    },
    [saveWorkspaceToCloud, isParentView]
  );

  const handleUndoDelete = useCallback(() => {
    if (!deletedLog || isParentView) return;
    const current = studyLogsRef.current;
    if (current.some((l) => l.id === deletedLog.log.id)) {
      setDeletedLog(null);
      return;
    }
    const restored = [...current];
    restored.splice(Math.min(deletedLog.index, restored.length), 0, deletedLog.log);
    studyLogsRef.current = restored;
    setStudyLogs(restored);
    saveWorkspaceToCloud(progressRef.current, restored);
    setDeletedLog(null);
  }, [deletedLog, isParentView, saveWorkspaceToCloud]);

  useEffect(() => {
    if (!deletedLog) return;
    const t = window.setTimeout(() => setDeletedLog(null), 10000);
    return () => window.clearTimeout(t);
  }, [deletedLog]);

  // Keep a synchronous ref of the active timer state so pagehide/beforeunload never lose progress
  const timerSnapshotRef = useRef<Omit<PersistedTimerState, 'lastHeartbeatMs'>>({
    timerMode,
    pomodoroPhase,
    presetId,
    customFocusMins,
    customBreakMins,
    timerSubject,
    timerChapter,
    isRunning,
    accumulatedSeconds,
    runStartedAtMs,
  });
  timerSnapshotRef.current = {
    timerMode,
    pomodoroPhase,
    presetId,
    customFocusMins,
    customBreakMins,
    timerSubject,
    timerChapter,
    isRunning,
    accumulatedSeconds,
    runStartedAtMs,
  };

  const persistActiveTimerNow = useCallback(() => {
    if (isParentView) return;
    try {
      const payload: PersistedTimerState = {
        ...timerSnapshotRef.current,
        lastHeartbeatMs: Date.now(),
      };
      localStorage.setItem(ACTIVE_TIMER_STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage quota errors
    }
  }, [isParentView]);

  // Persist active timer state whenever any timer setting or running state changes
  useEffect(() => {
    persistActiveTimerNow();
  }, [
    timerMode,
    pomodoroPhase,
    presetId,
    customFocusMins,
    customBreakMins,
    timerSubject,
    timerChapter,
    isRunning,
    accumulatedSeconds,
    runStartedAtMs,
    persistActiveTimerNow,
  ]);

  // Save elapsed study time and stop the timer when the app is closed (it will NOT keep running)
  const hasFlushedCloseRef = useRef(false);
  useEffect(() => {
    // In the Android app the timer keeps running while closed (native notification), so never stop it here
    if (isParentView || isNativeApp) return;

    const handleAppCloseSave = () => {
      if (hasFlushedCloseRef.current) return;
      hasFlushedCloseRef.current = true;

      const snap = timerSnapshotRef.current;
      const now = Date.now();
      let elapsedAtClose = snap.accumulatedSeconds;
      if (snap.isRunning && snap.runStartedAtMs) {
        elapsedAtClose += Math.max(0, Math.floor((now - snap.runStartedAtMs) / 1000));
      }

      if (snap.timerMode === 'pomodoro' && snap.pomodoroPhase === 'focus') {
        const focusCap = getPresetDurations(
          snap.presetId,
          snap.customFocusMins,
          snap.customBreakMins
        ).focus;
        elapsedAtClose = Math.min(focusCap, elapsedAtClose);
      }

      try {
        if ((snap.timerMode === 'stopwatch' || snap.pomodoroPhase === 'focus') && elapsedAtClose >= 1) {
          const closedDate = new Date(now);
          const pendingLog: PendingCloseLog = {
            date: getLocalDateString(closedDate),
            subjectId: snap.timerSubject,
            ...(snap.timerChapter ? { chapter: snap.timerChapter } : {}),
            durationSeconds: elapsedAtClose,
            mode: snap.timerMode,
            completedAt: closedDate.toISOString(),
          };
          localStorage.setItem(PENDING_CLOSE_LOG_KEY, JSON.stringify(pendingLog));
        }

        // Reset active timer to stopped so it never keeps counting after closing
        const stoppedPayload: PersistedTimerState = {
          ...snap,
          pomodoroPhase: 'focus',
          isRunning: false,
          accumulatedSeconds: 0,
          runStartedAtMs: null,
          lastHeartbeatMs: now,
        };
        localStorage.setItem(ACTIVE_TIMER_STORAGE_KEY, JSON.stringify(stoppedPayload));
      } catch {
        // Ignore storage errors on unload
      }

      timerSnapshotRef.current = {
        ...snap,
        pomodoroPhase: 'focus',
        isRunning: false,
        accumulatedSeconds: 0,
        runStartedAtMs: null,
      };
    };

    const handlePageShow = () => {
      hasFlushedCloseRef.current = false;
    };

    const handleVisibilityChange = () => {
      // Refresh heartbeat when switching tabs (without stopping the timer)
      persistActiveTimerNow();
    };

    window.addEventListener('pagehide', handleAppCloseSave);
    window.addEventListener('beforeunload', handleAppCloseSave);
    window.addEventListener('pageshow', handlePageShow);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    let heartbeatInterval: ReturnType<typeof setInterval> | null = null;
    if (isRunning) {
      heartbeatInterval = setInterval(persistActiveTimerNow, 2000);
    }

    return () => {
      window.removeEventListener('pagehide', handleAppCloseSave);
      window.removeEventListener('beforeunload', handleAppCloseSave);
      window.removeEventListener('pageshow', handlePageShow);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      if (heartbeatInterval) clearInterval(heartbeatInterval);
    };
  }, [isRunning, isParentView, persistActiveTimerNow]);

  // Flush any saved-on-close session into studyLogs + Firestore once cloud data has hydrated
  useEffect(() => {
    if (isParentView || !cloudHydrated || !pendingCloseLog) return;
    const logToCommit = pendingCloseLog;
    setPendingCloseLog(null);
    try {
      localStorage.removeItem(PENDING_CLOSE_LOG_KEY);
    } catch {
      // Ignore storage errors
    }

    appendStudyLog(logToCommit);
    const subjObj = SUBJECTS.find((s) => s.id === logToCommit.subjectId);
    setTimerRecoveryNotice(
      `Saved ${formatDurationHuman(logToCommit.durationSeconds)} ${
        logToCommit.mode === 'pomodoro' ? 'Pomodoro' : 'Stopwatch'
      } session (${subjObj?.name || logToCommit.subjectId.toUpperCase()}${
        logToCommit.chapter ? ` · ${logToCommit.chapter}` : ''
      }) when the app closed.`
    );
  }, [isParentView, cloudHydrated, pendingCloseLog, appendStudyLog]);

  // Wall-clock tick, timed to land just after each whole second of the run: the clock only shows
  // whole seconds, so re-rendering more often than once a second would only burn battery
  useEffect(() => {
    if (!isRunning || isParentView || !runStartedAtMs) return;
    let timeout: ReturnType<typeof setTimeout>;
    const schedule = () => {
      const intoSecond = (Date.now() - runStartedAtMs) % 1000;
      timeout = setTimeout(() => {
        setTickNowMs(Date.now());
        schedule();
      }, 1000 - intoSecond + 15);
    };
    schedule();
    return () => clearTimeout(timeout);
  }, [isRunning, isParentView, runStartedAtMs]);

  // Detect automatic Pomodoro countdown completion
  useEffect(() => {
    if (!isRunning || timerMode !== 'pomodoro' || isParentView || !nativeTimerReady) return;
    if (isNativeApp && document.visibilityState === 'hidden') return;
    if (totalElapsedSeconds >= targetSeconds && targetSeconds > 0) {
      playCompletionChime();
      setIsRunning(false);
      setRunStartedAtMs(null);
      setAccumulatedSeconds(0);

      if (pomodoroPhase === 'focus') {
        appendStudyLog({
          date: getLocalDateString(),
          subjectId: timerSubject,
          ...(timerChapter ? { chapter: timerChapter } : {}),
          durationSeconds: targetSeconds,
          mode: 'pomodoro',
        });
        setPomodoroPhase('shortBreak');
      } else {
        setPomodoroPhase('focus');
      }
    }
  }, [
    isRunning,
    timerMode,
    totalElapsedSeconds,
    targetSeconds,
    pomodoroPhase,
    timerSubject,
    timerChapter,
    appendStudyLog,
    isParentView,
    nativeTimerReady,
  ]);

  // Timer Control Handlers
  const handleStartPauseTimer = () => {
    if (isParentView) return;
    setTimerRecoveryNotice(null);
    if (isRunning) {
      const now = Date.now();
      const delta = runStartedAtMs ? Math.max(0, Math.floor((now - runStartedAtMs) / 1000)) : 0;
      setAccumulatedSeconds((prev) => prev + delta);
      setRunStartedAtMs(null);
      setIsRunning(false);
    } else {
      const now = Date.now();
      setTickNowMs(now);
      setRunStartedAtMs(now);
      setIsRunning(true);
    }
  };

  const handleResetTimer = () => {
    setTimerRecoveryNotice(null);
    setIsRunning(false);
    setRunStartedAtMs(null);
    setAccumulatedSeconds(0);
  };

  const handleFinishAndLogSession = () => {
    if (isParentView) return;
    const durationToLog = elapsedFocusSeconds;
    setTimerRecoveryNotice(null);
    setIsRunning(false);
    setRunStartedAtMs(null);
    setAccumulatedSeconds(0);

    if (durationToLog >= 1) {
      playCompletionChime();
      hapticSuccess();
      appendStudyLog({
        date: getLocalDateString(),
        subjectId: timerSubject,
        ...(timerChapter ? { chapter: timerChapter } : {}),
        durationSeconds: durationToLog,
        mode: timerMode,
      });
    }
  };

  const handleStartChapterFocusFromCard = (subj: SubjectCode, chapter: string) => {
    if (isParentView) return;
    setTimerRecoveryNotice(null);
    setTimerSubject(subj);
    setTimerChapter(chapter);
    if (timerMode === 'pomodoro' && pomodoroPhase !== 'focus') {
      setPomodoroPhase('focus');
    }
    setAccumulatedSeconds(0);
    const now = Date.now();
    setTickNowMs(now);
    setRunStartedAtMs(now);
    setIsRunning(true);
  };

  // ===============================================================
  // Android app bridge: notification controls, Pomodoro alarm, widget
  // ===============================================================
  const nativeActionRef = useRef<(a: NativeAction | { action: 'sync'; atMs: number; timer: NativeTimerSnapshot }) => void>(
    () => {}
  );
  nativeActionRef.current = (a) => {
    const snap = timerSnapshotRef.current;
    const t = a.timer;

    const completeFromNative = (timer: NativeTimerSnapshot, atMs: number) => {
      // Only if the web timer is still in that same Pomodoro phase (it may have completed it already)
      if (snap.timerMode !== 'pomodoro' || snap.pomodoroPhase !== timer.phase) return;
      if (!snap.isRunning && snap.accumulatedSeconds < 1) return;
      setIsRunning(false);
      setRunStartedAtMs(null);
      setAccumulatedSeconds(0);
      if (timer.phase === 'focus') {
        const focusSecs =
          timer.targetSec > 0
            ? timer.targetSec
            : getPresetDurations(snap.presetId, snap.customFocusMins, snap.customBreakMins).focus;
        appendStudyLog({
          date: getLocalDateString(new Date(atMs)),
          subjectId: snap.timerSubject,
          ...(snap.timerChapter ? { chapter: snap.timerChapter } : {}),
          durationSeconds: focusSecs,
          mode: 'pomodoro',
          completedAt: new Date(atMs).toISOString(),
        });
        setPomodoroPhase('shortBreak');
      } else {
        setPomodoroPhase('focus');
      }
    };

    switch (a.action) {
      case 'sync':
      case 'pause':
      case 'resume': {
        if (!t || !t.active) return;
        if (t.completed) {
          completeFromNative(t, a.atMs);
          return;
        }
        setAccumulatedSeconds(Math.floor(t.accumMs / 1000));
        if (t.running && t.startedAtMs > 0) {
          setTickNowMs(Date.now());
          setRunStartedAtMs(t.startedAtMs);
          setIsRunning(true);
        } else {
          setRunStartedAtMs(null);
          setIsRunning(false);
        }
        return;
      }
      case 'complete':
        if (t) completeFromNative(t, a.atMs);
        return;
      case 'finish': {
        const secs = t ? Math.floor(t.accumMs / 1000) : 0;
        const isFocusTime = snap.timerMode === 'stopwatch' || snap.pomodoroPhase === 'focus';
        setIsRunning(false);
        setRunStartedAtMs(null);
        setAccumulatedSeconds(0);
        if (snap.timerMode === 'pomodoro' && snap.pomodoroPhase !== 'focus') setPomodoroPhase('focus');
        if (isFocusTime && secs >= 1) {
          appendStudyLog({
            date: getLocalDateString(new Date(a.atMs)),
            subjectId: snap.timerSubject,
            ...(snap.timerChapter ? { chapter: snap.timerChapter } : {}),
            durationSeconds: secs,
            mode: snap.timerMode,
            completedAt: new Date(a.atMs).toISOString(),
          });
          hapticSuccess();
          setTimerRecoveryNotice(`Saved ${formatDurationHuman(secs)} study session from the notification.`);
        }
        return;
      }
      case 'open_timer':
        setWorkspaceView('timer');
        return;
      case 'start_focus': {
        setWorkspaceView('timer');
        if (snap.isRunning || snap.accumulatedSeconds > 0) return;
        if (snap.timerMode === 'pomodoro' && snap.pomodoroPhase !== 'focus') setPomodoroPhase('focus');
        const now = Date.now();
        setTimerRecoveryNotice(null);
        setTickNowMs(now);
        setRunStartedAtMs(now);
        setIsRunning(true);
        return;
      }
    }
  };

  // On launch: merge what happened while the app was closed, then listen for notification/widget taps
  useEffect(() => {
    if (!isNativeApp || isParentView) return;
    let cancelled = false;
    const listener = StudyApp.addListener('nativeAction', (a) => nativeActionRef.current(a));
    StudyApp.getTimerState()
      .then(({ timer, pending }) => {
        if (cancelled) return;
        let completedHandled = false;
        for (const a of pending) {
          if (a.action === 'complete') completedHandled = true;
          if (a.action === 'pause' || a.action === 'resume') continue; // final state comes from `timer`
          nativeActionRef.current(a);
        }
        if (timer.active && !(timer.completed && completedHandled)) {
          nativeActionRef.current({ action: 'sync', atMs: Date.now(), timer });
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setNativeTimerReady(true);
      });
    return () => {
      cancelled = true;
      listener.then((h) => h.remove()).catch(() => {});
    };
  }, [isParentView]);

  // Mirror the web timer into the native notification + alarm
  const askedNotificationPermissionRef = useRef(false);
  useEffect(() => {
    if (!isNativeApp || isParentView || !nativeTimerReady) return;
    if (isRunning && !askedNotificationPermissionRef.current) {
      askedNotificationPermissionRef.current = true;
      ensureNotificationPermission();
    }
    const subj = SUBJECTS.find((x) => x.id === timerSubject);
    StudyApp.updateTimer({
      active: isRunning || accumulatedSeconds > 0,
      running: isRunning,
      mode: timerMode,
      phase: pomodoroPhase,
      title: [subj?.name, timerChapter].filter(Boolean).join(' · '),
      accumMs: accumulatedSeconds * 1000,
      startedAtMs: runStartedAtMs ?? 0,
      targetSec: timerMode === 'pomodoro' ? targetSeconds : 0,
    }).catch(() => {});
  }, [
    isParentView,
    nativeTimerReady,
    isRunning,
    accumulatedSeconds,
    runStartedAtMs,
    timerMode,
    pomodoroPhase,
    timerSubject,
    timerChapter,
    targetSeconds,
  ]);

  // Re-check a Pomodoro that ended while the app was in the background, as soon as it is visible again
  useEffect(() => {
    return onAppResume(() => setTickNowMs(Date.now()));
  }, []);

  // Reset subject-specific filters when changing subject
  const handleSelectSubject = (subjId: SubjectCode) => {
    setWorkspaceView('curriculum');
    setActiveTab(subjId);
    setBranchFilter('all');
    setConfirmResetSubject(false);
  };

  const handleToggle = (key: string) => {
    if (isParentView) return;
    if (!progress[key]) hapticTap();
    const newState = { ...progress, [key]: !progress[key] };
    setProgress(newState);
    saveWorkspaceToCloud(newState, studyLogs);
  };

  // Revision stage of a done chapter: 1 done, 2 revised, 3 practised previous-year questions
  const handleSetStage = (key: string, stage: Stage) => {
    if (isParentView) return;
    if (stage > stageOf(progress[key])) hapticTap();
    const newState = { ...progress, [key]: stageValue(stage) };
    setProgress(newState);
    saveWorkspaceToCloud(newState, studyLogs);
  };

  const handleBulkToggle = (keys: string[], targetState: boolean) => {
    if (isParentView) return;
    const newState = { ...progress };
    keys.forEach((k) => {
      // Completing a unit keeps the revision stage of chapters that were already done
      newState[k] = targetState ? newState[k] || true : false;
    });
    setProgress(newState);
    saveWorkspaceToCloud(newState, studyLogs);
  };

  const getSubjectProgress = useCallback(
    (subjId: string) => {
      const subj = SUBJECTS.find((s) => s.id === subjId);
      if (!subj) return { n: 0, total: 0, pct: 0, earnedMarks: 0, totalMarks: 0 };

      let total = 0;
      let n = 0;
      let totalMarks = 0;
      let earnedMarks = 0;

      subj.data.forEach((d) => {
        const { done: unitDone, total: unitTotal } = unitProgress(subjId, d, progress);
        total += unitTotal;
        n += unitDone;
        const m = d.marks || 0;
        totalMarks += m;
        if (unitTotal > 0) {
          earnedMarks += (unitDone / unitTotal) * m;
        }
      });

      const pct = total ? Math.round((n / total) * 100) : 0;
      return { n, total, pct, earnedMarks: Math.round(earnedMarks), totalMarks };
    },
    [progress]
  );

  // Global stats across all 5 subjects
  const globalStats = useMemo(() => {
    let doneCh = 0;
    let totalCh = 0;
    let earnedMarks = 0;
    let totalMarks = 0;

    SUBJECTS.forEach((s) => {
      const st = getSubjectProgress(s.id);
      doneCh += st.n;
      totalCh += st.total;
      earnedMarks += st.earnedMarks;
      totalMarks += st.totalMarks;
    });

    const pct = totalCh > 0 ? Math.round((doneCh / totalCh) * 100) : 0;
    return { doneCh, totalCh, pct, earnedMarks, totalMarks };
  }, [getSubjectProgress]);

  // Compute today's total study seconds and per-chapter study seconds
  const { todayStudySeconds, chapterStudySeconds } = useMemo(() => {
    const todayStr = getLocalDateString();
    let todaySec = 0;
    const chapMap: Record<string, number> = {};

    studyLogs.forEach((log) => {
      if (log.date === todayStr) {
        todaySec += log.durationSeconds;
      }
      if (log.chapter) {
        const k = `${log.subjectId}::${log.chapter}`;
        chapMap[k] = (chapMap[k] || 0) + log.durationSeconds;
      }
    });

    return { todayStudySeconds: todaySec, chapterStudySeconds: chapMap };
  }, [studyLogs]);

  // Android home screen widget: today's minutes, streak and readiness
  useEffect(() => {
    if (!isNativeApp || isParentView || !cloudHydrated) return;
    const studiedDays = new Set(studyLogs.filter((l) => l.durationSeconds > 0).map((l) => l.date));
    const lastStudyDate = [...studiedDays].sort().pop() || '';
    let streakDays = 0;
    if (lastStudyDate) {
      const d = new Date(`${lastStudyDate}T12:00:00`);
      while (studiedDays.has(getLocalDateString(d))) {
        streakDays++;
        d.setDate(d.getDate() - 1);
      }
    }
    StudyApp.updateWidget({
      date: getLocalDateString(),
      todayMinutes: Math.round(todayStudySeconds / 60),
      streakDays,
      lastStudyDate,
      readinessPct: globalStats.pct,
      doneChapters: globalStats.doneCh,
      totalChapters: globalStats.totalCh,
    }).catch(() => {});
  }, [studyLogs, todayStudySeconds, globalStats, cloudHydrated, isParentView]);

  // Keep a copy of the data as it was at the start of each day (Settings → Backup can restore it).
  // Checked again whenever the app comes back to the front, in case it stayed open overnight.
  useEffect(() => {
    if (isParentView || !cloudHydrated) return;
    const snap = () => {
      if (document.visibilityState === 'visible') takeDailySnapshot(progressRef.current, studyLogsRef.current);
    };
    snap();
    document.addEventListener('visibilitychange', snap);
    return () => document.removeEventListener('visibilitychange', snap);
  }, [cloudHydrated, isParentView]);

  const handleSaveBackup = useCallback(
    () => saveTextFile(backupFileName(), makeBackupJson(progressRef.current, studyLogsRef.current)),
    []
  );

  /** Merges a backup into the current data and saves it; returns a message to show */
  const handleRestoreBackup = useCallback(
    (data: BackupData) => {
      const result = mergeBackup(progressRef.current, studyLogsRef.current, data);
      if (result.chaptersAdded > 0 || result.sessionsAdded > 0) {
        setProgress(result.progress);
        setStudyLogs(result.studyLogs);
        saveWorkspaceToCloud(result.progress, result.studyLogs);
        hapticSuccess();
      }
      return describeMerge(result);
    },
    [saveWorkspaceToCloud]
  );

  // Start each tab and subject at the top of the page
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [workspaceView, activeTab]);

  // Android Back button: close the top-most layer first, then go back to Home, then minimize
  const backHandlerRef = useRef<() => void>(() => {});
  backHandlerRef.current = () => {
    if (focusModeOpen) setFocusModeOpen(false);
    else if (settingsOpen) setSettingsOpen(false);
    else if (isShareModalOpen) setIsShareModalOpen(false);
    else if (workspaceView !== 'home') setWorkspaceView('home');
    else minimizeApp();
  };
  useEffect(() => onBackButton(() => backHandlerRef.current()), []);

  const currentSubject = useMemo(
    () => SUBJECTS.find((s) => s.id === activeTab) || SUBJECTS[0],
    [activeTab]
  );

  const currentSubjectStats = useMemo(
    () => getSubjectProgress(activeTab),
    [activeTab, getSubjectProgress]
  );

  const activeAccent = isDark ? currentSubject.darkAccent : currentSubject.lightAccent;
  const timerSubjConfig = useMemo(
    () => SUBJECTS.find((s) => s.id === timerSubject) || SUBJECTS[0],
    [timerSubject]
  );
  const timerSubjAccent = isDark ? timerSubjConfig.darkAccent : timerSubjConfig.lightAccent;

  // Compute filtered units and chapters for active subject
  const filteredUnits = useMemo(() => {
    let runningSection = '';
    const q = searchQuery.trim().toLowerCase();

    return currentSubject.data
      .map((unitData, idx) => {
        if (unitData.sec) {
          runningSection = unitData.sec;
        }
        const inheritedSection = runningSection;

        // Check branch filter for Chemistry
        if (activeTab === 'chem' && branchFilter !== 'all' && unitData.branch !== branchFilter) {
          return null;
        }

        const unitTitleMatch =
          (unitData.unit && unitData.unit.toLowerCase().includes(q)) ||
          (unitData.title && unitData.title.toLowerCase().includes(q)) ||
          (inheritedSection && inheritedSection.toLowerCase().includes(q));

        const visibleChapters = unitData.chapters.filter((ch) => {
          const isCompleted = Boolean(progress[chapterKey(activeTab, ch)]);

          if (statusFilter === 'completed' && !isCompleted) return false;
          if (statusFilter === 'pending' && isCompleted) return false;

          if (!q) return true;
          const detail = unitData.details?.[ch];
          return (
            unitTitleMatch ||
            ch.toLowerCase().includes(q) ||
            Boolean(detail && detail.toLowerCase().includes(q))
          );
        });

        if (visibleChapters.length === 0) return null;

        return {
          idx,
          unitData,
          visibleChapters,
          inheritedSection,
        };
      })
      .filter((item): item is NonNullable<typeof item> => item !== null);
  }, [currentSubject, activeTab, branchFilter, statusFilter, searchQuery, progress]);

  // Units that were already finished when the subject was opened start folded up
  // (worked out once per visit, so a unit doesn't fold away the moment its last chapter is ticked)
  const [autoCollapsed, setAutoCollapsed] = useState<Record<string, boolean>>({});
  useEffect(() => {
    const subj = SUBJECTS.find((s) => s.id === activeTab);
    if (!subj) return;
    const next: Record<string, boolean> = {};
    subj.data.forEach((unit, idx) => {
      const { done, total } = unitProgress(activeTab, unit, progressRef.current);
      if (total > 0 && done === total) next[`${activeTab}-${idx}`] = true;
    });
    setAutoCollapsed(next);
  }, [activeTab, workspaceView, cloudHydrated]);

  const isUnitCollapsed = (key: string) =>
    key in collapsedUnits
      ? collapsedUnits[key]
      : Boolean(autoCollapsed[key]) && !searchQuery && statusFilter === 'all';

  const currentStages = useMemo(() => subjectStages(currentSubject, progress), [currentSubject, progress]);

  // Expand or collapse all units in current subject
  const areAllCurrentCollapsed = currentSubject.data.every((_, idx) => isUnitCollapsed(`${activeTab}-${idx}`));

  const handleToggleAllUnits = () => {
    const nextState = !areAllCurrentCollapsed;
    const updated = { ...collapsedUnits };
    currentSubject.data.forEach((_, idx) => {
      updated[`${activeTab}-${idx}`] = nextState;
    });
    setCollapsedUnits(updated);
  };

  const handleResetActiveSubject = () => {
    if (isParentView) return;
    const allKeys: string[] = [];
    currentSubject.data.forEach((d) => {
      d.chapters.forEach((ch) => {
        allKeys.push(chapterKey(activeTab, ch));
      });
    });
    handleBulkToggle(allKeys, false);
    setConfirmResetSubject(false);
  };

  const handleJumpToUnit = (unitIdx: number, subjId: SubjectCode = activeTab) => {
    setWorkspaceView('curriculum');
    setActiveTab(subjId);
    if (statusFilter !== 'all' || branchFilter !== 'all' || searchQuery !== '') {
      setStatusFilter('all');
      setBranchFilter('all');
      setSearchQuery('');
    }
    setCollapsedUnits((prev) => ({
      ...prev,
      [`${subjId}-${unitIdx}`]: false,
    }));
    setHighlightedUnit(unitIdx);

    setTimeout(() => {
      const el = document.getElementById(`unit-card-${subjId}-${unitIdx}`);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }, 120);

    setTimeout(() => {
      setHighlightedUnit((prev) => (prev === unitIdx ? null : prev));
    }, 2000);
  };

  // Loading State
  if (showingLoader) {
    return (
      <div className="min-h-app bg-(--bg-canvas) flex flex-col items-center justify-center gap-3 p-6">
        <div className="w-6 h-6 border-2 border-slate-300 dark:border-slate-700 pitch:border-zinc-800 border-t-slate-900 dark:border-t-slate-100 rounded-full animate-spin" />
        <p className="text-xs font-mono text-slate-500 dark:text-slate-400">
          {isParentView ? 'Loading shared student progress...' : 'Initializing study workspace...'}
        </p>
      </div>
    );
  }

  // Invalid or Reset Parent Link Screen
  if (isParentView && parentViewNotFound) {
    return (
      <div className="min-h-app bg-(--bg-canvas) text-slate-900 dark:text-slate-100 flex flex-col items-center justify-center p-6">
        <div className="max-w-md w-full bg-white dark:bg-(--bg-surface) pitch:bg-(--bg-surface) border border-slate-200 dark:border-slate-800 pitch:border-zinc-800 rounded-xl p-6 md:p-8 text-center space-y-4">
          <div className="w-10 h-10 rounded-lg bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-900/60 text-red-600 dark:text-red-400 flex items-center justify-center mx-auto">
            <ShieldAlert className="w-5 h-5" />
          </div>
          <h1 className="font-display text-xl font-bold text-slate-900 dark:text-slate-100">
            Parent View Link Inactive
          </h1>
          <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
            This shared progress link has been reset by the student or does not exist. Please ask
            for the updated secret link to view live study progress.
          </p>
        </div>
      </div>
    );
  }

  // Academic SaaS Sign-In Gate (only for Student Workspace when Firebase Auth is active)
  if (!isParentView && !isDummyConfig && !user && !awaitingKnownUser) {
    return (
      <div className="min-h-app bg-(--bg-canvas) text-slate-900 dark:text-slate-100 flex flex-col justify-between p-6 md:p-10">
        {/* Top Bar */}
        <header className="flex items-center justify-between gap-4 max-w-6xl w-full mx-auto">
          <div className="flex items-center gap-2.5">
            <AppMark className="w-7 h-7 rounded-lg" />
            <span className="font-display font-bold text-base tracking-tight whitespace-nowrap shrink-0">
              UP Board Class 12
            </span>
          </div>
          <ThemeSwitcher theme={theme} onChangeTheme={setTheme} />
        </header>

        {/* Center Sign-In Card */}
        <main className="max-w-md w-full mx-auto my-12 bg-white dark:bg-(--bg-surface) pitch:bg-(--bg-surface) border border-slate-200 dark:border-slate-800 pitch:border-zinc-800 rounded-xl p-6 md:p-8">
          <div className="text-xs font-mono text-blue-600 dark:text-blue-400 mb-2">
            Academic Study Workspace · Class XII
          </div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100 mb-2">
            Sync your syllabus & daily study calendar
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed mb-6">
            Track chapter completion, log Pomodoro & Stopwatch study sessions into your daily
            calendar, and monitor exam mark weightage across all 5 subjects.
          </p>

          <button
            type="button"
            onClick={handleGoogleSignIn}
            disabled={isSigningIn}
            className="w-full py-2.5 px-4 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-950 font-medium text-sm hover:bg-slate-800 dark:hover:bg-slate-100 transition-colors flex items-center justify-center gap-3 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed whitespace-nowrap"
          >
            {isSigningIn ? (
              <div className="w-4 h-4 border-2 border-slate-400 border-t-white dark:border-t-slate-900 rounded-full animate-spin" />
            ) : (
              <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24">
                <path
                  d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                  fill="#4285F4"
                />
                <path
                  d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                  fill="#34A853"
                />
                <path
                  d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                  fill="#FBBC05"
                />
                <path
                  d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                  fill="#EA4335"
                />
              </svg>
            )}
            <span>{isSigningIn ? 'Authenticating...' : 'Continue with Google'}</span>
          </button>

          {authError && (
            <div className="mt-4 p-3 rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50/70 dark:bg-red-950/40 text-xs text-red-700 dark:text-red-300">
              {authError}
            </div>
          )}

          <div className="mt-6 pt-5 border-t border-slate-100 dark:border-slate-800/80 pitch:border-zinc-900 grid grid-cols-3 gap-2 text-center font-mono tabular-nums">
            <div>
              <div className="text-sm font-bold text-slate-900 dark:text-slate-100">5</div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">Core Subjects</div>
            </div>
            <div>
              <div className="text-sm font-bold text-slate-900 dark:text-slate-100">97</div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">Chapters & Topics</div>
            </div>
            <div>
              <div className="text-sm font-bold text-slate-900 dark:text-slate-100">25/5</div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">Pomodoro & Logs</div>
            </div>
          </div>
        </main>

        <footer className="max-w-6xl w-full mx-auto text-center text-xs text-slate-400 dark:text-slate-500">
          UP Board Class 12 Curriculum Tracker · Real-Time Cloud Sync
        </footer>
      </div>
    );
  }

  // Main navigation: a bottom tab bar on portrait tablets and phones, a side rail in landscape
  const navTabs: { id: typeof workspaceView; label: string; icon: typeof House }[] = [
    { id: 'home', label: 'Home', icon: House },
    { id: 'curriculum', label: 'Subjects', icon: BookOpen },
    ...(isParentView ? [] : [{ id: 'timer' as const, label: 'Timer', icon: Timer }]),
    { id: 'stats', label: 'Stats', icon: ChartColumn },
  ];
  const sessionActive = !isParentView && (isRunning || elapsedFocusSeconds >= 1);
  const pageTitle =
    workspaceView === 'home'
      ? 'UP Board Class 12'
      : workspaceView === 'curriculum'
      ? currentSubject.name
      : workspaceView === 'timer'
      ? 'Focus timer'
      : isParentView
      ? 'Study calendar'
      : 'Stats & calendar';
  const profileName = user ? user.displayName : awaitingKnownUser ? cachedProfile?.name : null;
  const avatarUrl =
    !isParentView && !avatarImgError
      ? (user ? user.photoURL || user.providerData?.[0]?.photoURL : awaitingKnownUser ? cachedProfile?.photo : '') || ''
      : '';
  const firstName = !isParentView ? (profileName || '').trim().split(/\s+/)[0] || null : null;

  const renderAvatar = (size: string) =>
    avatarUrl ? (
      <img
        src={avatarUrl}
        alt={profileName || 'Your profile'}
        referrerPolicy="no-referrer"
        onError={() => setAvatarImgError(true)}
        className={`${size} rounded-full object-cover border border-slate-200 dark:border-slate-700 pitch:border-zinc-800 shrink-0`}
      />
    ) : firstName ? (
      <div
        className={`${size} rounded-full bg-slate-900 dark:bg-white text-white dark:text-slate-950 flex items-center justify-center font-display font-bold text-sm shrink-0`}
      >
        {firstName.charAt(0).toUpperCase()}
      </div>
    ) : (
      <AppMark className={`${size} rounded-xl shrink-0`} />
    );

  const renderNavButton = (t: (typeof navTabs)[number]) => {
    const active = workspaceView === t.id;
    const Icon = t.icon;
    return (
      <button
        key={t.id}
        type="button"
        onClick={() => setWorkspaceView(t.id)}
        aria-current={active ? 'page' : undefined}
        className="w-full flex flex-col items-center gap-1 py-1.5 text-[11px] font-medium cursor-pointer group select-none press"
      >
        <span
          className={`relative w-14 h-8 rounded-full flex items-center justify-center transition-colors duration-200 ${
            active
              ? 'bg-(--nav-active-bg) text-(--nav-active-fg)'
              : 'text-slate-500 dark:text-slate-400 group-hover:bg-slate-100 dark:group-hover:bg-slate-800 pitch:group-hover:bg-zinc-900'
          }`}
        >
          <Icon className="w-5 h-5" />
          {t.id === 'timer' && sessionActive && (
            <span
              className={`absolute top-1 right-3 w-2 h-2 rounded-full ring-2 ring-white dark:ring-(--bg-chrome) pitch:ring-black ${
                isRunning ? 'bg-emerald-500 animate-pulse' : 'bg-amber-500'
              }`}
            />
          )}
        </span>
        <span className={active ? 'text-slate-900 dark:text-slate-100' : 'text-slate-500 dark:text-slate-400'}>
          {t.label}
        </span>
      </button>
    );
  };

  const timerViewProps: StudyTimerCalendarViewProps = {
    darkMode: isDark,
    timerMode,
    onChangeTimerMode: (mode) => {
      handleResetTimer();
      setTimerMode(mode);
    },
    pomodoroPhase,
    onChangePomodoroPhase: (phase) => {
      handleResetTimer();
      setPomodoroPhase(phase);
    },
    presetId,
    onChangePresetId: (preset) => {
      handleResetTimer();
      setPresetId(preset);
    },
    customFocusMins,
    customBreakMins,
    onChangeCustomTimes: (fMins, bMins) => {
      handleResetTimer();
      setCustomFocusMins(fMins);
      setCustomBreakMins(bMins);
    },
    selectedSubject: timerSubject,
    onChangeSelectedSubject: (subj) => {
      setTimerSubject(subj);
      setTimerChapter('');
    },
    selectedChapter: timerChapter,
    onChangeSelectedChapter: setTimerChapter,
    isRunning,
    displaySeconds,
    targetSeconds,
    elapsedFocusSeconds,
    onStartPause: handleStartPauseTimer,
    onResetTimer: handleResetTimer,
    onFinishAndLog: handleFinishAndLogSession,
    studyLogs,
    onAddManualLog: appendStudyLog,
    onDeleteLog: handleDeleteStudyLog,
    readOnly: isParentView,
  };

  return (
    <div className="min-h-app flex bg-(--bg-canvas) text-slate-900 dark:text-slate-100">
      {/* Side navigation rail (tablet landscape and desktop) */}
      <nav
        aria-label="Main"
        className="hidden lg:flex w-[88px] shrink-0 flex-col items-center gap-1 py-4 bg-white dark:bg-(--bg-surface) pitch:bg-(--bg-surface) border-r border-slate-200 dark:border-slate-800 pitch:border-zinc-800/90 h-app sticky top-safe"
      >
        <div className="mb-5">{renderAvatar('w-10 h-10')}</div>
        {navTabs.map(renderNavButton)}
        <div className="flex-1" />
        {!isParentView && (
          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            aria-label="Open settings"
            className="w-full flex flex-col items-center gap-1 py-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400 cursor-pointer group"
          >
            <span className="relative w-14 h-8 rounded-full flex items-center justify-center group-hover:bg-slate-100 dark:group-hover:bg-slate-800 pitch:group-hover:bg-zinc-900">
              <Settings className="w-5 h-5" />
              {syncStatus.status === 'error' && (
                <span className="absolute top-1 right-3 w-2 h-2 rounded-full bg-red-500" />
              )}
            </span>
            Settings
          </button>
        )}
      </nav>

      {/* Main Workspace */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top bar: page title on the left, timer, sharing and settings on the right */}
        <header className="sticky top-safe z-30 h-14 px-4 md:px-6 bg-white dark:bg-(--bg-chrome) pitch:bg-black border-b border-slate-200 dark:border-slate-800 pitch:border-zinc-800/90 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="lg:hidden">{renderAvatar('w-8 h-8')}</div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 min-w-0">
                <span className="font-display font-semibold text-sm md:text-base text-slate-900 dark:text-slate-100 truncate">
                  {pageTitle}
                </span>
                {workspaceView === 'curriculum' && (
                  <span className="hidden md:inline font-mono text-xs tabular-nums text-slate-400 dark:text-slate-500 whitespace-nowrap">
                    {currentSubject.code}
                  </span>
                )}
              </div>
              {isParentView && (
                <div className="flex items-center gap-1 text-[11px] font-medium text-emerald-700 dark:text-emerald-400 truncate">
                  <ShieldCheck className="w-3 h-3 shrink-0" />
                  <span className="truncate">
                    Parent view · read-only
                    {parentLastUpdated
                      ? ` · updated ${formatDate(new Date(parentLastUpdated), {
                          month: 'short',
                          day: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}`
                      : ''}
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Right Workspace Actions + Share with Parents + Theme Toggle */}
          <div className="flex items-center gap-2 shrink-0">
            {/* Persistent Mini Header Timer Control (Hidden in Read-Only Parent View and on the Timer tab) */}
            {!isParentView && workspaceView !== 'timer' && (
              <div className="flex items-center rounded-lg border border-slate-200 dark:border-slate-800 pitch:border-zinc-800 bg-slate-50 dark:bg-slate-900/90 pitch:bg-(--bg-inset) p-1 gap-1.5">
                <button
                  type="button"
                  onClick={() => setWorkspaceView('timer')}
                  title="Open Focus Timer & Study Calendar"
                  className="px-2 py-0.5 rounded flex items-center gap-1.5 text-xs hover:bg-slate-200/60 dark:hover:bg-slate-800 pitch:hover:bg-zinc-900 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Timer
                    className="w-3.5 h-3.5 shrink-0"
                    style={{ color: isRunning ? timerSubjAccent : undefined }}
                  />
                  <span className="hidden xl:inline font-medium text-slate-600 dark:text-slate-300 max-w-[120px] truncate">
                    {timerSubjConfig.name}
                    {timerChapter ? ` · ${timerChapter}` : ''}
                  </span>
                  <span className="font-mono tabular-nums font-bold text-slate-900 dark:text-slate-100">
                    {formatClockDigits(displaySeconds)}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={handleStartPauseTimer}
                  aria-label={isRunning ? 'Pause timer' : 'Start timer'}
                  className="p-1 rounded bg-white dark:bg-slate-800 pitch:bg-zinc-900 border border-slate-200 dark:border-slate-700 pitch:border-zinc-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 pitch:hover:bg-zinc-800 transition-colors cursor-pointer shrink-0"
                >
                  {isRunning ? (
                    <Pause className="w-3 h-3 fill-current" />
                  ) : (
                    <Play className="w-3 h-3 fill-current" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => setFocusModeOpen(true)}
                  aria-label="Open focus mode"
                  title="Focus mode (full screen)"
                  className="p-1 rounded text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-200/60 dark:hover:bg-slate-800 pitch:hover:bg-zinc-900 transition-colors cursor-pointer shrink-0"
                >
                  <Maximize2 className="w-3.5 h-3.5" />
                </button>

                {elapsedFocusSeconds >= 1 && (
                  <button
                    type="button"
                    onClick={handleFinishAndLogSession}
                    title="Finish & Log Session"
                    className="px-1.5 py-0.5 rounded bg-emerald-600 text-white text-[11px] font-medium hover:bg-emerald-700 transition-colors inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Check className="w-3 h-3" />
                    <span className="hidden sm:inline">Log</span>
                  </button>
                )}
              </div>
            )}

            {/* Reset Subject Button (Hidden in Read-Only Parent View) */}
            {!isParentView && workspaceView === 'curriculum' && currentSubjectStats.n > 0 && (
              <>
                {confirmResetSubject ? (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={handleResetActiveSubject}
                      className="px-2.5 py-1.5 rounded-lg bg-red-600 text-white text-xs font-medium hover:bg-red-700 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                    >
                      Confirm Reset
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmResetSubject(false)}
                      className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 pitch:border-zinc-800 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 pitch:hover:bg-zinc-900 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmResetSubject(true)}
                    className="hidden md:inline-flex px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 pitch:border-zinc-800 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 pitch:hover:bg-zinc-900 transition-colors items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span className="hidden lg:inline">Reset Subject</span>
                  </button>
                )}
              </>
            )}

            {/* Parents get the theme switcher here; students find it in Settings (the rail has its own button) */}
            {isParentView ? (
              <ThemeSwitcher theme={theme} onChangeTheme={setTheme} />
            ) : (
              <button
                type="button"
                onClick={() => setSettingsOpen(true)}
                aria-label="Open settings"
                className="lg:hidden p-2 rounded-lg border border-slate-200 dark:border-slate-800 pitch:border-zinc-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 pitch:hover:bg-zinc-900 cursor-pointer shrink-0"
              >
                <Settings className="w-4 h-4" />
              </button>
            )}
          </div>
        </header>

        {/* Full-screen Focus Mode + App Settings */}
        {!isParentView && (
          <Suspense fallback={null}>
            <FocusModeOverlay
              open={focusModeOpen}
              onClose={() => setFocusModeOpen(false)}
              clock={formatClockDigits(displaySeconds)}
              phaseLabel={
                timerMode === 'stopwatch'
                  ? 'Stopwatch'
                  : pomodoroPhase === 'focus'
                    ? 'Focus'
                    : pomodoroPhase === 'shortBreak'
                      ? 'Short break'
                      : 'Long break'
              }
              subjectName={timerSubjConfig.name}
              chapter={timerChapter}
              // Focus mode is always on a near-black background, so it uses the dark-mode subject colours
              accent={timerSubjConfig.darkAccent}
              ringColor={timerMode === 'pomodoro' && pomodoroPhase !== 'focus' ? '#34D399' : timerSubjConfig.darkAccent}
              isRunning={isRunning}
              started={totalElapsedSeconds > 0}
              canFinish={elapsedFocusSeconds >= 1}
              progress={
                timerMode === 'pomodoro'
                  ? targetSeconds > 0
                    ? totalElapsedSeconds / targetSeconds
                    : 0
                  : (totalElapsedSeconds % 3600) / 3600
              }
              todayLabel={`Today · ${formatDurationHuman(todayStudySeconds + elapsedFocusSeconds)}`}
              onStartPause={handleStartPauseTimer}
              onFinish={handleFinishAndLogSession}
            />
            <AppSettingsModal
              isOpen={settingsOpen}
              onClose={() => setSettingsOpen(false)}
              theme={theme}
              onChangeTheme={setTheme}
              colorTheme={colorTheme}
              onChangeColorTheme={setColorTheme}
              onOpenShare={() => {
                setSettingsOpen(false);
                handleOpenShareModal();
              }}
              backup={{ onSave: handleSaveBackup, onRestore: handleRestoreBackup }}
              account={{
                name: user?.displayName || null,
                email: isDummyConfig ? null : user?.email || null,
                syncStatus: syncStatus.status,
                syncText: syncStatus.text,
                onSignOut:
                  !isDummyConfig && user
                    ? () => {
                        setSettingsOpen(false);
                        nativeGoogleSignOut();
                        loadCloud().then(({ auth, signOut }) => signOut(auth));
                      }
                    : undefined,
              }}
            />
          </Suspense>
        )}

        {/* Share with Parents Popup Modal */}
        {!isParentView && (
          <Suspense fallback={null}>
            <ShareWithParentsModal
              isOpen={isShareModalOpen}
              onClose={() => setIsShareModalOpen(false)}
              shareToken={parentShareToken}
              isBusy={isUpdatingShareLink}
              onGenerateOrResetLink={handleGenerateOrResetParentLink}
            />
          </Suspense>
        )}

        {/* Subject switcher on the Subjects tab */}
        {workspaceView === 'curriculum' && (
          <nav
            aria-label="Subjects"
            className="sticky top-safe-14 z-20 bg-white dark:bg-(--bg-chrome) pitch:bg-black border-b border-slate-200 dark:border-slate-800 pitch:border-zinc-800/90"
          >
            <div className="flex items-center gap-2 px-4 md:px-6 lg:px-8 py-2.5 overflow-x-auto [scrollbar-width:none]">
              {SUBJECTS.map((subj) => {
                const st = getSubjectProgress(subj.id);
                const active = activeTab === subj.id;
                const accent = isDark ? subj.darkAccent : subj.lightAccent;
                return (
                  <button
                    key={subj.id}
                    type="button"
                    onClick={() => handleSelectSubject(subj.id)}
                    aria-pressed={active}
                    className={`shrink-0 inline-flex items-center gap-2 px-3.5 py-2 rounded-full border text-sm font-medium press cursor-pointer ${
                      active
                        ? 'bg-slate-900 dark:bg-white pitch:bg-zinc-100 text-white dark:text-slate-950 border-transparent'
                        : 'border-slate-200 dark:border-slate-800 pitch:border-zinc-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    <span className="w-2 h-2 rounded-full" style={{ backgroundColor: accent }} />
                    <span>{subj.name}</span>
                    <span className={`font-mono text-xs tabular-nums ${active ? 'opacity-70' : 'text-slate-400'}`}>
                      {st.pct}%
                    </span>
                  </button>
                );
              })}
            </div>
          </nav>
        )}

        <main
          key={workspaceView}
          className="flex-1 px-4 pt-4 md:px-6 md:pt-6 lg:p-8 pb-28 lg:pb-8 max-w-[1440px] w-full mx-auto space-y-6 animate-enter"
        >
          {/* Saved-on-Close Session Confirmation Banner */}
          {!isParentView && timerRecoveryNotice && (
            <div className="bg-white dark:bg-(--bg-surface) pitch:bg-(--bg-surface) border border-emerald-300/80 dark:border-emerald-800/60 rounded-lg px-4 py-3 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-200">
                  {timerRecoveryNotice}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setTimerRecoveryNotice(null)}
                aria-label="Dismiss notification"
                className="p-1 rounded text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {workspaceView === 'home' ? (
            <HomeDashboard
              readOnly={isParentView}
              isDark={isDark}
              firstName={firstName}
              progress={progress}
              studyLogs={studyLogs}
              todaySeconds={todayStudySeconds + (isParentView ? 0 : elapsedFocusSeconds)}
              globalStats={globalStats}
              getSubjectProgress={getSubjectProgress}
              session={{
                active: sessionActive,
                isRunning,
                clock: formatClockDigits(displaySeconds),
                label:
                  timerMode === 'stopwatch'
                    ? 'Stopwatch'
                    : pomodoroPhase === 'focus'
                    ? 'Focus'
                    : pomodoroPhase === 'shortBreak'
                    ? 'Short break'
                    : 'Long break',
                subject: timerSubjConfig,
                chapter: timerChapter,
              }}
              onStartPause={handleStartPauseTimer}
              onOpenFocusMode={() => setFocusModeOpen(true)}
              onOpenTimer={() => setWorkspaceView('timer')}
              onOpenStats={() => setWorkspaceView('stats')}
              onOpenSubject={handleSelectSubject}
              onJumpToUnit={(subj, idx) => handleJumpToUnit(idx, subj)}
              onStartChapterFocus={(subj, chapter) => {
                handleStartChapterFocusFromCard(subj, chapter);
                setFocusModeOpen(true);
              }}
            />
          ) : workspaceView === 'timer' && !isParentView ? (
            <FocusTimerView {...timerViewProps} progress={progress} onOpenFocusMode={() => setFocusModeOpen(true)} />
          ) : workspaceView === 'stats' ? (
            <Suspense fallback={<div className="min-h-[60vh]" />}>
              <div className="space-y-6">
                <StatsOverview
                  isDark={isDark}
                  studyLogs={studyLogs}
                  globalStats={globalStats}
                  getSubjectProgress={getSubjectProgress}
                  onOpenSubject={handleSelectSubject}
                />
                <StudyTimerCalendarView {...timerViewProps} section="stats" />
              </div>
            </Suspense>
          ) : (
            <>
              {/* Subject Header & Telemetry Summary */}
              <div className="flex flex-col xl:flex-row xl:items-end justify-between gap-4 pb-5 border-b border-slate-200 dark:border-slate-800 pitch:border-zinc-800/90">
                <div>
                  {/* Unboxed Kicker Metadata */}
                  <div className="flex flex-wrap items-center gap-2 text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400 mb-1">
                    <span>UP Board Class XII</span>
                    <span aria-hidden="true">·</span>
                    <span>{currentSubject.paperType}</span>
                    <span aria-hidden="true">·</span>
                    <span>{syllabusUnitCount(currentSubject.data)} Units</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-semibold" style={{ color: activeAccent }}>
                      Exam{' '}
                      {formatDate(new Date(`${currentSubject.examDate}T12:00:00`), {
                        weekday: 'short',
                        day: 'numeric',
                        month: 'short',
                        year: 'numeric',
                      })}
                      {(() => {
                        const d = daysUntil(currentSubject.examDate);
                        return d > 0 ? ` · ${d} ${d === 1 ? 'day' : 'days'} left` : d === 0 ? ' · today' : '';
                      })()}
                    </span>
                  </div>

                  <h1 className="font-display text-2xl md:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
                    {currentSubject.name} Curriculum
                  </h1>
                </div>

                {/* Right Quick Telemetry Figures */}
                <div className="flex flex-wrap items-center gap-x-6 gap-y-3 tabular-nums">
                  {[
                    { label: 'Done', value: currentStages.done, of: `/${currentStages.total}` },
                    { label: 'Marks', value: currentSubjectStats.earnedMarks, of: `/${currentSubjectStats.totalMarks}`, accent: true },
                    { label: 'Revised', value: currentStages.revised, of: `/${currentStages.total}` },
                    { label: 'PYQs practised', value: currentStages.practised, of: `/${currentStages.total}` },
                  ].map((f, i) => (
                    <div key={f.label} className="flex items-center gap-6">
                      {i > 0 && <div className="h-8 w-px bg-slate-200 dark:bg-slate-800 pitch:bg-zinc-800" />}
                      <div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">{f.label}</div>
                        <div
                          className="text-lg font-bold font-mono text-slate-900 dark:text-slate-100"
                          style={f.accent ? { color: activeAccent } : undefined}
                        >
                          {f.value}
                          <span className="text-sm font-normal text-slate-400 dark:text-slate-500">{f.of}</span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Workspace Toolbar: Search, Status Segmented Control, Chemistry Branch Filter, Collapse Toggle */}
              <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 flex-1">
                  {/* Live Search Input */}
                  <div className="relative flex-1 max-w-md">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder={`Search ${currentSubject.name} chapters or units...`}
                      className="w-full pl-9 pr-8 py-1.5 text-xs md:text-sm bg-white dark:bg-(--bg-surface) pitch:bg-(--bg-surface) border border-slate-200 dark:border-slate-800 pitch:border-zinc-800 rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-slate-400 dark:focus:border-slate-600 pitch:focus:border-zinc-600 transition-colors"
                    />
                    {searchQuery && (
                      <button
                        type="button"
                        onClick={() => setSearchQuery('')}
                        aria-label="Clear search"
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  {/* Status Segmented Filter Controls */}
                  <div className="inline-flex items-center p-1 bg-slate-200/70 dark:bg-slate-900 pitch:bg-zinc-900/90 border border-slate-200/80 dark:border-slate-800 pitch:border-zinc-800 rounded-lg self-start">
                    {(
                      [
                        { id: 'all', label: `All (${currentSubjectStats.total})` },
                        {
                          id: 'pending',
                          label: `Remaining (${currentSubjectStats.total - currentSubjectStats.n})`,
                        },
                        { id: 'completed', label: `Done (${currentSubjectStats.n})` },
                      ] as const
                    ).map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setStatusFilter(tab.id)}
                        className={`px-3 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 font-mono tabular-nums ${
                          statusFilter === tab.id
                            ? 'bg-white dark:bg-(--bg-surface) pitch:bg-(--bg-surface) text-slate-900 dark:text-slate-100 shadow-2xs'
                            : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>

                  {/* Chemistry Branch Filter */}
                  {activeTab === 'chem' && (
                    <div className="inline-flex items-center p-1 bg-slate-200/70 dark:bg-slate-900 pitch:bg-zinc-900/90 border border-slate-200/80 dark:border-slate-800 pitch:border-zinc-800 rounded-lg self-start">
                      {(['all', 'Physical', 'Inorganic', 'Organic'] as const).map((branch) => (
                        <button
                          key={branch}
                          type="button"
                          onClick={() => setBranchFilter(branch)}
                          className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                            branchFilter === branch
                              ? 'bg-white dark:bg-(--bg-surface) pitch:bg-(--bg-surface) text-slate-900 dark:text-slate-100 shadow-2xs'
                              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                          }`}
                        >
                          {branch === 'all' ? 'All Branches' : branch}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Expand / Collapse All Units Control */}
                <button
                  type="button"
                  onClick={handleToggleAllUnits}
                  className="self-start lg:self-auto px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 pitch:border-zinc-800 bg-white dark:bg-(--bg-surface) pitch:bg-(--bg-surface) text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 pitch:hover:bg-zinc-900 transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                >
                  {areAllCurrentCollapsed ? (
                    <>
                      <ChevronsUpDown className="w-3.5 h-3.5" />
                      <span>Expand All Units</span>
                    </>
                  ) : (
                    <>
                      <ChevronsDownUp className="w-3.5 h-3.5" />
                      <span>Collapse All Units</span>
                    </>
                  )}
                </button>
              </div>

              {/* Multi-Pane Grid: Primary Curriculum Grid (8 cols) + Right Analytics Inspector (4 cols) */}
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
                {/* Primary Curriculum Viewport */}
                <div className="xl:col-span-8 space-y-3">
                  {filteredUnits.length === 0 ? (
                    <div className="bg-white dark:bg-(--bg-surface) pitch:bg-(--bg-surface) border border-slate-200 dark:border-slate-800 pitch:border-zinc-800 rounded-lg p-10 text-center">
                      <p className="text-sm font-medium text-slate-800 dark:text-slate-200 mb-1">
                        No matching chapters found
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
                        Try adjusting your search query or switching the completion filter.
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setSearchQuery('');
                          setStatusFilter('all');
                          setBranchFilter('all');
                        }}
                        className="px-3.5 py-1.5 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-medium hover:bg-slate-800 dark:hover:bg-slate-100 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        Reset Filters
                      </button>
                    </div>
                  ) : (
                    filteredUnits.map(({ idx, unitData, visibleChapters, inheritedSection }) => {
                      const collapseKey = `${activeTab}-${idx}`;
                      const isCollapsed = isUnitCollapsed(collapseKey);

                      return (
                        <SubjectCard
                          key={collapseKey}
                          id={`unit-card-${activeTab}-${idx}`}
                          unitIndex={idx}
                          subj={activeTab}
                          data={unitData}
                          visibleChapters={visibleChapters}
                          progress={progress}
                          onToggle={handleToggle}
                          onSetStage={handleSetStage}
                          onBulkToggle={handleBulkToggle}
                          isCollapsed={isCollapsed}
                          onToggleCollapse={() =>
                            setCollapsedUnits((prev) => ({ ...prev, [collapseKey]: !isCollapsed }))
                          }
                          accentColor={activeAccent}
                          isHighlighted={highlightedUnit === idx}
                          inheritedSection={inheritedSection}
                          chapterStudySeconds={chapterStudySeconds}
                          onStartChapterFocus={handleStartChapterFocusFromCard}
                          readOnly={isParentView}
                        />
                      );
                    })
                  )}
                </div>

                {/* Side panel: this subject's exam plan and marks by section */}
                <div className="xl:col-span-4 xl:sticky xl:top-safe-36">
                  <SubjectSidePanel
                    subject={currentSubject}
                    progress={progress}
                    accentColor={activeAccent}
                    onJumpToUnit={handleJumpToUnit}
                  />
                </div>
              </div>
            </>
          )}
        </main>
      </div>

      {/* "Session deleted · Undo" toast */}
      {deletedLog && (
        <div
          role="status"
          className="fixed z-40 left-1/2 -translate-x-1/2 bottom-[calc(var(--sab)+5.5rem)] lg:bottom-[calc(var(--sab)+1.5rem)] w-max max-w-[calc(100vw-2rem)]"
        >
          <div className="flex items-center gap-3 pl-4 pr-2 py-2 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-950 shadow-lg text-sm">
            <span className="truncate">
              Deleted {formatDurationHuman(deletedLog.log.durationSeconds)} of{' '}
              {(SUBJECTS.find((s) => s.id === deletedLog.log.subjectId) || SUBJECTS[0]).name}
            </span>
            <button
              type="button"
              onClick={handleUndoDelete}
              className="px-3 py-1.5 rounded-lg font-semibold text-emerald-300 dark:text-emerald-700 hover:bg-white/10 dark:hover:bg-slate-900/10 cursor-pointer shrink-0"
            >
              Undo
            </button>
            <button
              type="button"
              onClick={() => setDeletedLog(null)}
              aria-label="Dismiss"
              className="p-1.5 rounded-lg text-slate-400 dark:text-slate-500 hover:bg-white/10 dark:hover:bg-slate-900/10 cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Bottom tab bar (portrait tablet and phones), placed just above the navigation bar strip */}
      <nav
        aria-label="Main"
        className="lg:hidden fixed z-30 bottom-safe inset-x-safe bg-white dark:bg-(--bg-chrome) pitch:bg-black border-t border-slate-200 dark:border-slate-800 pitch:border-zinc-800/90"
      >
        <div
          className="grid max-w-xl mx-auto px-2 pt-1.5 pb-1"
          style={{ gridTemplateColumns: `repeat(${navTabs.length}, minmax(0, 1fr))` }}
        >
          {navTabs.map(renderNavButton)}
        </div>
      </nav>
    </div>
  );
}
