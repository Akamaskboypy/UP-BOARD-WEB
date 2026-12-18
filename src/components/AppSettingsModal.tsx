import { useEffect, useState } from 'react';
import { Bell, BellOff, LayoutGrid, LogOut, Settings, X } from 'lucide-react';
import ThemeSwitcher from './ThemeSwitcher';
import ColorThemePicker from './ColorThemePicker';
import type { ColorTheme, ThemeMode } from '../types';
import { ensureNotificationPermission, isNativeApp, StudyApp } from '../native';

interface AppSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  theme: ThemeMode;
  onChangeTheme: (next: ThemeMode) => void;
  colorTheme: ColorTheme;
  onChangeColorTheme: (next: ColorTheme) => void;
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

/** Settings: account and sync, theme, and in the Android app the daily reminder, notifications and widget help. */
export default function AppSettingsModal({
  isOpen,
  onClose,
  theme,
  onChangeTheme,
  colorTheme,
  onChangeColorTheme,
  account,
}: AppSettingsModalProps) {
  const [reminderEnabled, setReminderEnabled] = useState(false);
  const [reminderTime, setReminderTime] = useState('18:00');
  const [notifState, setNotifState] = useState<PermissionState | 'unknown'>('unknown');
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (!isOpen || !isNativeApp) return;
    StudyApp.getDailyReminder()
      .then((r) => {
        setReminderEnabled(r.enabled);
        setReminderTime(`${pad(r.hour)}:${pad(r.minute)}`);
      })
      .catch(() => {});
    StudyApp.checkPermissions()
      .then((p) => setNotifState(p.notifications))
      .catch(() => {});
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

  const sectionTitle = 'text-[11px] font-mono uppercase tracking-wider text-slate-500 dark:text-slate-400';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs" onClick={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="app-settings-title"
        className="relative z-10 w-full max-w-md max-h-[90vh] overflow-y-auto bg-white dark:bg-(--bg-surface) pitch:bg-(--bg-surface) border border-slate-200 dark:border-slate-800 pitch:border-zinc-800 rounded-xl p-6 shadow-xl space-y-6"
      >
        <div className="flex items-start justify-between gap-3">
          <h2
            id="app-settings-title"
            className="font-display text-lg font-bold text-slate-900 dark:text-slate-100 inline-flex items-center gap-2"
          >
            <Settings className="w-5 h-5 text-slate-500" />
            Settings
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="p-2 -m-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <section className="space-y-2">
          <div className={sectionTitle}>Account</div>
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              {account.name && (
                <div className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">{account.name}</div>
              )}
              {account.email && (
                <div className="text-xs font-mono text-slate-500 dark:text-slate-400 truncate">{account.email}</div>
              )}
              <div className="mt-1 flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                <span
                  className={`w-2 h-2 rounded-full shrink-0 ${
                    account.syncStatus === 'syncing' || account.syncStatus === 'connecting'
                      ? 'bg-amber-500 animate-pulse'
                      : account.syncStatus === 'synced'
                      ? 'bg-emerald-500'
                      : 'bg-red-500'
                  }`}
                />
                <span className="truncate">{account.syncText}</span>
              </div>
            </div>
            {account.onSignOut && (
              <button
                type="button"
                onClick={account.onSignOut}
                className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 pitch:border-zinc-800 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 cursor-pointer shrink-0"
              >
                <LogOut className="w-3.5 h-3.5" />
                Sign out
              </button>
            )}
          </div>
        </section>

        <section className="space-y-3">
          <div className={sectionTitle}>Theme</div>
          <div className="flex items-center justify-between gap-3">
            <span className="text-sm text-slate-700 dark:text-slate-200">Mode</span>
            <ThemeSwitcher theme={theme} onChangeTheme={onChangeTheme} />
          </div>
          <div className="space-y-2">
            <span className="text-sm text-slate-700 dark:text-slate-200">Colour</span>
            <ColorThemePicker value={colorTheme} onChange={onChangeColorTheme} mode={theme} />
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
                  className="w-5 h-5 accent-blue-600 shrink-0"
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
                    className="px-3.5 py-2 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-950 text-xs font-medium cursor-pointer"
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
