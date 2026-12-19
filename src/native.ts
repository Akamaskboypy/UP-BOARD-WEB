// Bridges to the Android app (Capacitor). Every helper is a no-op on the website.
import { Capacitor, registerPlugin, SystemBars, SystemBarsStyle } from '@capacitor/core';
import type { PluginListenerHandle } from '@capacitor/core';
import { App as CapApp } from '@capacitor/app';
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';
import { Share } from '@capacitor/share';
import { SplashScreen } from '@capacitor/splash-screen';
import type { PomodoroPhase, ThemeMode, TimerMode } from './types';

export const isNativeApp = Capacitor.isNativePlatform();

/** Public website, used for links the app shares (the app itself runs from https://localhost). */
export const PUBLIC_SITE_ORIGIN = 'https://up-board-web.vercel.app';

export function getShareOrigin(): string {
  return isNativeApp ? PUBLIC_SITE_ORIGIN : window.location.origin;
}

// ------------------------------------------------------------------ native plugin

export interface NativeTimerSnapshot {
  active: boolean;
  running: boolean;
  completed: boolean;
  mode: TimerMode;
  phase: PomodoroPhase;
  accumMs: number;
  startedAtMs: number;
  targetSec: number;
}

export type NativeActionName =
  | 'pause'
  | 'resume'
  | 'finish'
  | 'complete'
  | 'open_timer'
  | 'start_focus';

export interface NativeAction {
  action: NativeActionName;
  atMs: number;
  timer?: NativeTimerSnapshot;
}

export interface NativeTimerUpdate {
  active: boolean;
  running: boolean;
  mode: TimerMode;
  phase: PomodoroPhase;
  title: string;
  accumMs: number;
  startedAtMs: number;
  targetSec: number;
}

export interface WidgetData {
  date: string;
  todayMinutes: number;
  streakDays: number;
  lastStudyDate: string;
  readinessPct: number;
  doneChapters: number;
  totalChapters: number;
}

export interface ReminderSettings {
  enabled: boolean;
  hour: number;
  minute: number;
}

interface StudyAppPlugin {
  updateTimer(options: NativeTimerUpdate): Promise<void>;
  getTimerState(): Promise<{ timer: NativeTimerSnapshot; pending: NativeAction[] }>;
  updateWidget(options: WidgetData): Promise<void>;
  setDailyReminder(options: ReminderSettings): Promise<void>;
  getDailyReminder(): Promise<ReminderSettings>;
  setKeepScreenOn(options: { enabled: boolean }): Promise<void>;
  setWindowBackground(options: { color: string }): Promise<void>;
  /** Android 16+ Live Updates: whether the running timer can show as a status bar chip */
  getLiveUpdateStatus(): Promise<{ supported: boolean; allowed: boolean }>;
  openLiveUpdateSettings(): Promise<void>;
  checkPermissions(): Promise<{ notifications: PermissionState }>;
  requestPermissions(): Promise<{ notifications: PermissionState }>;
  addListener(
    eventName: 'nativeAction',
    listener: (action: NativeAction) => void
  ): Promise<PluginListenerHandle>;
}

export const StudyApp = registerPlugin<StudyAppPlugin>('StudyApp');

/** Ask once for permission to show the timer notification and reminders (Android 13+). */
export async function ensureNotificationPermission(): Promise<boolean> {
  if (!isNativeApp) return false;
  try {
    const current = await StudyApp.checkPermissions();
    if (current.notifications === 'granted') return true;
    const asked = await StudyApp.requestPermissions();
    return asked.notifications === 'granted';
  } catch {
    return false;
  }
}

// ------------------------------------------------------------------ Google sign-in

let socialLoginReady: Promise<void> | null = null;
// The sign-in plugin is only needed when signing in or out, so it loads then
const loadSocialLogin = () => import('@capgo/capacitor-social-login').then((m) => m.SocialLogin);

/** Native Google account picker; returns a Google ID token for Firebase. */
export async function nativeGoogleIdToken(webClientId: string): Promise<string> {
  const SocialLogin = await loadSocialLogin();
  if (!socialLoginReady) {
    socialLoginReady = SocialLogin.initialize({ google: { webClientId } }).catch((e) => {
      socialLoginReady = null;
      throw e;
    });
  }
  await socialLoginReady;
  // No custom scopes: email, profile and openid are the defaults, and custom ones need extra native setup
  const res = await SocialLogin.login({ provider: 'google', options: {} });
  const result = res.result as { idToken?: string | null };
  if (!result.idToken) throw new Error('Google did not return a sign-in token.');
  return result.idToken;
}

export async function nativeGoogleSignOut(): Promise<void> {
  if (!isNativeApp || !socialLoginReady) return;
  try {
    const SocialLogin = await loadSocialLogin();
    await SocialLogin.logout({ provider: 'google' });
  } catch {
    // Already signed out of the Google picker
  }
}

// ------------------------------------------------------------------ launch splash

let splashHidden = false;
/** The splash stays up until the app has drawn real content (capacitor.config: launchAutoHide false). */
export function hideSplash() {
  if (!isNativeApp || splashHidden) return;
  splashHidden = true;
  clearTimeout((window as { __splashFallback?: number }).__splashFallback); // index.html's last-resort timer
  SplashScreen.hide().catch(() => {});
}

// ------------------------------------------------------------------ small native touches

export function hapticTap() {
  if (isNativeApp) Haptics.impact({ style: ImpactStyle.Light }).catch(() => {});
}

export function hapticSuccess() {
  if (isNativeApp) Haptics.notification({ type: NotificationType.Success }).catch(() => {});
}

const THEME_PAGE_BACKGROUND: Record<ThemeMode, string> = {
  light: '#F8FAFC',
  dark: '#0B0F17',
  pitch: '#000000',
};

/** background: the page colour of the current colour theme (#RRGGBB); falls back to the classic one */
export function applySystemBarsTheme(theme: ThemeMode, background?: string) {
  if (!isNativeApp) return;
  const color = background && /^#[0-9a-f]{6}$/i.test(background) ? background : THEME_PAGE_BACKGROUND[theme];
  // The strips behind the status and navigation bars show the window background: match the theme
  StudyApp.setWindowBackground({ color }).catch(() => {});
  // DARK = light icons for dark backgrounds
  SystemBars.setStyle({ style: theme === 'light' ? SystemBarsStyle.Light : SystemBarsStyle.Dark }).catch(
    () => {}
  );
}

export async function setFocusSystemUi(focus: boolean) {
  if (!isNativeApp) return;
  try {
    await StudyApp.setKeepScreenOn({ enabled: focus });
    if (focus) await SystemBars.hide();
    else await SystemBars.show();
  } catch {
    // Ignore: focus mode still works without these
  }
}

export function onBackButton(handler: () => void): () => void {
  if (!isNativeApp) return () => {};
  const handle = CapApp.addListener('backButton', handler);
  return () => {
    handle.then((h) => h.remove()).catch(() => {});
  };
}

export function minimizeApp() {
  if (isNativeApp) CapApp.minimizeApp().catch(() => {});
}

export function onAppResume(handler: () => void): () => void {
  if (!isNativeApp) return () => {};
  const handle = CapApp.addListener('resume', handler);
  return () => {
    handle.then((h) => h.remove()).catch(() => {});
  };
}

// ------------------------------------------------------------------ files

/**
 * Saves a text file. The website downloads it; the app writes it to its cache and opens the share
 * sheet, so it can go to Drive, Files, WhatsApp and so on. Resolves false if the student closed
 * the share sheet without picking anything.
 */
export async function saveTextFile(name: string, text: string, mime = 'application/json'): Promise<boolean> {
  if (!isNativeApp) {
    const url = URL.createObjectURL(new Blob([text], { type: mime }));
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
    return true;
  }
  const { uri } = await Filesystem.writeFile({ path: name, data: text, directory: Directory.Cache, encoding: Encoding.UTF8 });
  try {
    await Share.share({ title: name, files: [uri], dialogTitle: 'Save backup' });
    return true;
  } catch (e) {
    // The share sheet rejects with "Share canceled" when it's dismissed
    if (String((e as Error)?.message || e).toLowerCase().includes('cancel')) return false;
    throw e;
  }
}
