import { useEffect, useRef, useState } from 'react';
import { Bell, BellOff, Download, History, LayoutGrid, LogOut, Share2, Upload, X } from 'lucide-react';
import ThemeSwitcher from './ThemeSwitcher';
import ColorThemePicker from './ColorThemePicker';
import type { ColorTheme, ThemeMode } from '../types';
import { ensureNotificationPermission, isNativeApp, StudyApp } from '../native';
import { BackupData, Snapshot, loadSnapshots, localDay, parseBackup } from '../backup';
import { SUBJECTS, subjectStages } from '../constants';
import { formatDate } from '../format';

interface AppSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  theme: ThemeMode;
  onChangeTheme: (next: ThemeMode) => void;
  colorTheme: ColorTheme;
  onChangeColorTheme: (next: ColorTheme) => void;
  /** Moving scene effects (snow, stars, ...) */
  effectsOn: boolean;
  onChangeEffects: (next: boolean) => void;
  /** Opens the "Share with parents" dialog */
  onOpenShare: () => void;
  backup: {
    /** Saves a backup file; resolves false if the student cancelled */
    onSave: () => Promise<boolean>;
    /** Merges a backup in and returns a message describing what was added */
    onRestore: (data: BackupData) => string;
  };
  account: {
    name: string | null;
    email: string | null;
    syncStatus: 'synced' | 'syncing' | 'connecting' | 'error';
    syncText: string;
    onSignOut?: () => void;
  };
}

function pad(n: number) {
  return String(n).padStart(2, '0');
}

/** "Today, 9:14 AM", "Yesterday", "Mon, Dec 14" */
function snapshotLabel(s: Snapshot): string {
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  if (s.date === localDay()) {
    const t = new Date(s.savedAt);
    return `Today, ${formatDate(t, { hour: 'numeric', minute: '2-digit' })}`;
  }
  if (s.date === localDay(yesterday)) return 'Yesterday';
  return formatDate(new Date(`${s.date}T12:00:00`), { weekday: 'short', month: 'short', day: 'numeric' }, 'en-US');
}

function snapshotSummary(s: Snapshot): string {
  const done = SUBJECTS.reduce((n, subj) => n + subjectStages(subj, s.progress).done, 0);
  const sessions = s.studyLogs.length;
  return `${done} chapter${done === 1 ? '' : 's'} done · ${sessions} session${sessions === 1 ? '' : 's'}`;
}

/** Settings: account and sync, theme, and in the Android app the daily reminder, notifications and widget help. */
export default function AppSettingsModal({
  isOpen,
  onClose,
  theme,
  onChangeTheme,
  colorTheme,
  onChangeColorTheme,
  effectsOn,
  onChangeEffects,
  onOpenShare,
  backup,
  account,
}: AppSettingsModalProps) {
  const [reminderEnabled, setReminderEnabled] = useState(false);
  const [reminderTime, setReminderTime] = useState('18:00');
  const [notifState, setNotifState] = useState<PermissionState | 'unknown'>('unknown');
  const [saved, setSaved] = useState(false);
  const [liveUpdates, setLiveUpdates] = useState<{ supported: boolean; allowed: boolean } | null>(null);
  const [snapshots, setSnapshots] = useState<Snapshot[]>([]);
  const [backupMsg, setBackupMsg] = useState<{ text: string; error?: boolean } | null>(null);
  const [backupBusy, setBackupBusy] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    setSnapshots(loadSnapshots());
    setBackupMsg(null);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (!isOpen || !isNativeApp) return;
    StudyApp.getDailyReminder()
      .then((r) => {
        setReminderEnabled(r.enabled);
        setReminderTime(`${pad(r.hour)}:${pad(r.minute)}`);
      })
      .catch(() => {});
    // Re-checked when coming back from Android Settings
    const checkAccess = () => {
      if (document.visibilityState !== 'visible') return;
      StudyApp.checkPermissions()
        .then((p) => setNotifState(p.notifications))
        .catch(() => {});
      StudyApp.getLiveUpdateStatus()
        .then(setLiveUpdates)
        .catch(() => setLiveUpdates(null));
    };
    checkAccess();
    document.addEventListener('visibilitychange', checkAccess);
    return () => document.removeEventListener('visibilitychange', checkAccess);
  }, [isOpen]);

  if (!isOpen) return null;

  const saveReminder = async (enabled: boolean, time: string) => {
    const [h, m] = time.split(':').map((x) => parseInt(x, 10));
    if (enabled) {
      const ok = await ensureNotificationPermission();
      setNotifState(ok ? 'granted' : 'denied');
    }
    await StudyApp.setDailyReminder({
      enabled,
      hour: Number.isFinite(h) ? h : 18,
      minute: Number.isFinite(m) ? m : 0,
    }).catch(() => {});
    setSaved(true);
    setTimeout(() => setSaved(false), 1500);
  };

  const sectionTitle = 'text-xs font-semibold text-slate-500 dark:text-slate-400';
  const outlineButton =
  'press h-9 px-3.5 rounded-full border border-(--line) text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 cursor-pointer shrink-0 disabled:opacity-50';

  const saveBackup = async () => {
    setBackupBusy(true);
    setBackupMsg(null);
    try {
      const ok = await backup.onSave();
      if (ok) setBackupMsg({ text: isNativeApp ? 'Backup ready. Keep it somewhere safe, like Drive.' : 'Backup file saved.' });
    } catch {
      setBackupMsg({ text: "Couldn't save the backup. Try again.", error: true });
    } finally {
      setBackupBusy(false);
    }
  };

  const restoreFromFile = async (file: File | undefined) => {
    if (!file) return;
    setBackupMsg(null);
    if (file.size > 10 * 1024 * 1024) {
      setBackupMsg({ text: "That file is too big to be a backup from this app.", error: true });
      return;
    }
    try {
      const data = parseBackup(await file.text());
      setBackupMsg({ text: backup.onRestore(data) });
    } catch (e) {
      setBackupMsg({ text: (e as Error).message || "Couldn't read that file.", error: true });
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-slate-950/60 animate-fade-in" onClick={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="app-settings-title"
        className="relative z-10 w-full max-w-lg max-h-[90vh] overflow-y-auto overscroll-contain animate-pop-in bg-(--bg-surface) border border-(--line) rounded-[1.75rem] p-6 shadow-2xl space-y-6 [&>section]:border-t [&>section]:border-(--line) [&>section]:pt-6"
      >
        <div className="flex items-start justify-between gap-3">
          <h2
            id="app-settings-title"
            className="font-display text-lg font-bold text-slate-900 dark:text-slate-100 inline-flex items-center gap-2"
          >
            Settings
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="w-9 h-9 -m-1 rounded-full flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <section className="space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div className={sectionTitle}>Theme</div>
            <ThemeSwitcher theme={theme} onChangeTheme={onChangeTheme} showLabels />
          </div>
          <ColorThemePicker value={colorTheme} onChange={onChangeColorTheme} mode={theme} />
          <label className="flex items-center justify-between gap-4 cursor-pointer">
            <span className="min-w-0">
              <span className="block text-sm font-medium text-slate-800 dark:text-slate-100">Moving effects</span>
              <span className="block text-xs text-slate-500 dark:text-slate-400">
                Snow, petals, stars and sparks on scene themes. Turn off to save battery.
              </span>
            </span>
            <button
              type="button"
              role="switch"
              aria-checked={effectsOn}
              aria-label="Moving effects"
              onClick={() => onChangeEffects(!effectsOn)}
              className={`relative shrink-0 w-11 h-6 rounded-full transition-colors cursor-pointer ${ effectsOn ? 'bg-(--a)' : 'bg-slate-300 dark:bg-slate-700 pitch:bg-zinc-700' }`}
            >
              <span
                className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform ${ effectsOn ? 'translate-x-5' : '' }`}
              />
            </button>
          </label>
        </section>

        <section className="space-y-2">
          <div className={sectionTitle}>Account</div>
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              {account.name && (
                <div className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">{account.name}</div>
              )}
              {account.email && (
                <div className="text-xs tabular-nums text-slate-500 dark:text-slate-400 truncate">{account.email}</div>
              )}
              <div className="mt-1 flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                <span
                  className={`w-2 h-2 rounded-full shrink-0 ${ account.syncStatus === 'syncing' || account.syncStatus === 'connecting' ? 'bg-amber-500 animate-pulse' : account.syncStatus === 'synced' ? 'bg-emerald-500' : 'bg-red-500' }`}
                />
                <span className="truncate">{account.syncText}</span>
              </div>
            </div>
            {account.onSignOut && (
              <button
                type="button"
                onClick={account.onSignOut}
                className={outlineButton}
              >
                <LogOut className="w-3.5 h-3.5" />
                Sign out
              </button>
            )}
          </div>
        </section>

        <section className="space-y-2">
          <div className={sectionTitle}>Parents</div>
          <div className="flex items-center justify-between gap-4">
            <span className="text-sm text-slate-700 dark:text-slate-200">
              A read-only link that shows your parents your progress
            </span>
            <button
              type="button"
              onClick={onOpenShare}
              className={outlineButton}
            >
              <Share2 className="w-3.5 h-3.5 text-(--a-text)" />
              Share with parents
            </button>
          </div>
        </section>

        <section className="space-y-2">
          <div className={sectionTitle}>Backup</div>
          <p className="text-sm text-slate-700 dark:text-slate-200">
            Save your chapters and study sessions to a file. Restoring only adds back what's missing; it never removes
            anything you have now.
          </p>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={saveBackup} disabled={backupBusy} className={outlineButton}>
              <Download className="w-3.5 h-3.5 text-(--a-text)" />
              Save backup file
            </button>
            <button type="button" onClick={() => fileInputRef.current?.click()} className={outlineButton}>
              <Upload className="w-3.5 h-3.5 text-(--a-text)" />
              Restore from file
            </button>
            <input
              ref={fileInputRef}
              type="file"
              // Android's file picker filters by MIME type and often doesn't label .json files, so allow any file there
              {...(isNativeApp ? {} : { accept: '.json,application/json' })}
              className="hidden"
              aria-hidden="true"
              tabIndex={-1}
              onChange={(e) => {
                restoreFromFile(e.target.files?.[0]);
                e.target.value = '';
              }}
            />
          </div>
          {backupMsg && (
            <p
              role="status"
              className={`text-xs ${ backupMsg.error ? 'text-red-600 dark:text-red-400' : 'text-emerald-700 dark:text-emerald-400' }`}
            >
              {backupMsg.text}
            </p>
          )}

          <div className="pt-1">
            <div className="flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-300">
              <History className="w-3.5 h-3.5 text-slate-400" />
              Daily copies on this {isNativeApp ? 'tablet' : 'device'}
            </div>
            {snapshots.length === 0 ? (
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                A copy is kept each day once you've ticked a chapter or logged a session.
              </p>
            ) : (
              <ul className="mt-1 divide-y divide-slate-100 dark:divide-slate-800 pitch:divide-zinc-900">
                {snapshots.map((snap) => (
                  <li key={snap.date} className="flex items-center justify-between gap-3 py-1.5">
                    <div className="min-w-0">
                      <div className="text-sm text-slate-800 dark:text-slate-200">{snapshotLabel(snap)}</div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                        {snapshotSummary(snap)}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setBackupMsg({ text: backup.onRestore(snap) })}
                      aria-label={`Restore the copy from ${snapshotLabel(snap)}`}
                      className="press h-8 px-3 rounded-full text-xs font-semibold text-(--a-text) hover:bg-(--a-soft) cursor-pointer shrink-0"
                    >
                      Restore
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>

        {isNativeApp && (
          <>
            <section className="space-y-3">
              <div className={sectionTitle}>Daily study reminder</div>
              <label className="flex items-center justify-between gap-4 cursor-pointer">
                <span className="text-sm text-slate-700 dark:text-slate-200">
                  Remind me if I haven't studied yet that day
                </span>
                <input
                  type="checkbox"
                  checked={reminderEnabled}
                  onChange={(e) => {
                    setReminderEnabled(e.target.checked);
                    saveReminder(e.target.checked, reminderTime);
                  }}
                  className="w-5 h-5 accent-(--a) shrink-0"
                />
              </label>
              <label className="flex items-center justify-between gap-4">
                <span className="text-sm text-slate-700 dark:text-slate-200">Time</span>
                <input
                  type="time"
                  value={reminderTime}
                  disabled={!reminderEnabled}
                  onChange={(e) => {
                    setReminderTime(e.target.value);
                    saveReminder(reminderEnabled, e.target.value);
                  }}
                  className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 pitch:border-zinc-800 bg-slate-50 dark:bg-slate-900 pitch:bg-black text-sm text-slate-900 dark:text-slate-100 disabled:opacity-50"
                />
              </label>
              {saved && <div className="text-xs text-emerald-600 dark:text-emerald-400">Saved</div>}
            </section>

            <section className="space-y-2">
              <div className={sectionTitle}>Notifications</div>
              {notifState === 'granted' ? (
                <div className="text-sm text-slate-600 dark:text-slate-300 inline-flex items-center gap-2">
                  <Bell className="w-4 h-4 text-emerald-500" />
                  Allowed: the timer shows in your notifications and rings when a Pomodoro ends.
                </div>
              ) : (
                <div className="space-y-2">
                  <div className="text-sm text-slate-600 dark:text-slate-300 inline-flex items-start gap-2">
                    <BellOff className="w-4 h-4 text-amber-500 mt-0.5 shrink-0" />
                    Notifications are off, so the timer can't show outside the app or ring when it ends.
                  </div>
                  <button
                    type="button"
                    onClick={async () => setNotifState((await ensureNotificationPermission()) ? 'granted' : 'denied')}
                    className="btn-accent press h-9 px-4 rounded-full text-sm font-semibold cursor-pointer"
                  >
                    Allow notifications
                  </button>
                  {notifState === 'denied' && (
                    <div className="text-xs text-slate-500">
                      If nothing happens, allow them in Android Settings → Apps → UP Board → Notifications.
                    </div>
                  )}
                </div>
              )}
              {/* Android 16+: the running timer as a chip in the status bar */}
              {notifState === 'granted' && liveUpdates?.supported && (
                <div className="flex items-center justify-between gap-4 pt-1">
                  <div className="min-w-0">
                    <div className="text-sm text-slate-700 dark:text-slate-200">Timer in the status bar</div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      {liveUpdates.allowed
                        ? 'On: a running timer shows as a chip next to the clock.'
                        : 'Off: turn on Live Updates to see the timer next to the clock.'}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => StudyApp.openLiveUpdateSettings().catch(() => {})}
                    className={`px-3 py-2 rounded-lg text-xs font-medium cursor-pointer shrink-0 ${ liveUpdates.allowed ? 'border border-slate-200 dark:border-slate-700 pitch:border-zinc-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800' : 'bg-slate-900 dark:bg-white text-white dark:text-slate-950' }`}
                  >
                    {liveUpdates.allowed ? 'Settings' : 'Turn on'}
                  </button>
                </div>
              )}
            </section>

            <section className="space-y-2">
              <div className={sectionTitle}>Home screen widget</div>
              <div className="text-sm text-slate-600 dark:text-slate-300 inline-flex items-start gap-2">
                <LayoutGrid className="w-4 h-4 text-blue-500 mt-0.5 shrink-0" />
                <span>
                  Long-press an empty spot on your home screen → <b>Widgets</b> → <b>UP Board</b>. It shows
                  today's study time, your streak and exam readiness, and starts a focus session in one tap.
                </span>
              </div>
            </section>
          </>
        )}
      </div>
    </div>
  );
}
