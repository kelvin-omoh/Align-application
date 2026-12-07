import React, { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AirplaneTilt,
  BellRinging,
  CalendarDots,
  CloudCheck,
  CloudSlash,
  Compass,
  DownloadSimple,
  GearSix,
  Lightning,
  Plus,
  Sparkle,
  WifiSlash,
} from '@phosphor-icons/react';
import {
  DAYS_ORDER,
  INITIAL_MOVEMENTS,
  INITIAL_TRIPS,
  INITIAL_WEEK_ITEMS,
} from './data/seedData';
import { useCloudPlanner } from './hooks/useCloudPlanner';
import { usePwaInstall } from './hooks/usePwaInstall';
import {
  ActiveTab,
  DailyMovement,
  DayKey,
  ItineraryStop,
  PackingItem,
  Reminder,
  Trip,
  WeekdayItem,
} from './types';
import { TodayView } from './components/TodayView';
import { CountdownBar, LiveTimerPill } from './components/LiveTimerPill';
import { VoltBootLoader } from './components/VoltBootLoader';
import { MobileBottomSheet } from './components/MobileBottomSheet';
import { AlignLogo } from './components/AlignLogo';
import { LandingPage } from './components/LandingPage';
import {
  applyThemeSettings,
  DEFAULT_THEME,
  loadThemeSettings,
  saveThemeSettings,
  ThemeSettings,
} from './lib/theme';
import { showDeviceNotification } from './lib/deviceNotifications';
import { getLocalDateIso, formatDateLabel } from './lib/dates';
import {
  initializeOneSignal,
  isOneSignalConfigured,
  registerOneSignalPush,
  sendOneSignalTest,
  watchOneSignalSubscription,
  unregisterOneSignalPush,
} from './lib/oneSignal';
import { formatDuration } from './lib/duration';

import type {
  ExecutiveAlert,
  NotificationPrefs,
} from './components/NotificationDrawer';

const WeekView = lazy(() =>
  import('./components/WeekView').then((m) => ({ default: m.WeekView }))
);
const TravelView = lazy(() =>
  import('./components/TravelView').then((m) => ({ default: m.TravelView }))
);
const ProfileView = lazy(() =>
  import('./components/ProfileView').then((m) => ({ default: m.ProfileView }))
);
const NotificationDrawer = lazy(() =>
  import('./components/NotificationDrawer').then((m) => ({
    default: m.NotificationDrawer,
  }))
);
const CloudSyncModal = lazy(() =>
  import('./components/CloudSyncModal').then((m) => ({ default: m.CloudSyncModal }))
);

function getDaysUntil(dateStr: string): number {
  const target = new Date(dateStr + 'T00:00:00');
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.ceil((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
}

function ViewSkeleton() {
  return (
    <div
      className="surface-card"
      style={{
        marginTop: 22,
        minHeight: 220,
        display: 'grid',
        placeItems: 'center',
        color: 'var(--ink-muted)',
        fontFamily: 'var(--font-mono)',
        fontSize: '0.8rem',
      }}
    >
      Loading view…
    </div>
  );
}

const TIMER_STORAGE_KEY = 'align_timer_v1';
const TAB_STORAGE_KEY = 'align_active_tab_v1';
const READ_ALERTS_KEY = 'align_read_alerts_v1';
const DISMISSED_ALERTS_KEY = 'align_dismissed_alerts_v1';
const LANDING_ENTERED_KEY = 'align_entered_app_v1';

interface PersistedTimer {
  open: boolean;
  taskId: string | null;
  label: string | null;
  initialSeconds: number;
  remainingSeconds: number;
  running: boolean;
  endAt: number | null;
}

function loadPersistedTimer(): PersistedTimer {
  try {
    const raw = window.localStorage.getItem(TIMER_STORAGE_KEY);
    if (raw) {
      const saved = JSON.parse(raw) as Partial<PersistedTimer>;
      const initialSeconds =
        typeof saved.initialSeconds === 'number' && saved.initialSeconds > 0
          ? saved.initialSeconds
          : 25 * 60;
      if (saved.running && typeof saved.endAt === 'number') {
        const left = Math.max(0, Math.round((saved.endAt - Date.now()) / 1000));
        return {
          open: Boolean(saved.open) || left > 0,
          taskId: saved.taskId ?? null,
          label: saved.label ?? null,
          initialSeconds,
          remainingSeconds: left,
          running: left > 0,
          endAt: left > 0 ? saved.endAt : null,
        };
      }
      return {
        open: Boolean(saved.open),
        taskId: saved.taskId ?? null,
        label: saved.label ?? null,
        initialSeconds,
        remainingSeconds:
          typeof saved.remainingSeconds === 'number'
            ? saved.remainingSeconds
            : initialSeconds,
        running: false,
        endAt: null,
      };
    }
  } catch {
    // fallback to clean default
  }
  return {
    open: false,
    taskId: null,
    label: null,
    initialSeconds: 25 * 60,
    remainingSeconds: 25 * 60,
    running: false,
    endAt: null,
  };
}

export function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>(() => {
    try {
      const param = new URLSearchParams(window.location.search).get('tab');
      if (param === 'profile') return 'settings';
      if (param === 'today' || param === 'week' || param === 'travel' || param === 'settings') {
        return param;
      }
      const savedTab = window.localStorage.getItem(TAB_STORAGE_KEY);
      if (savedTab === 'profile') return 'settings';
      if (
        savedTab === 'today' ||
        savedTab === 'week' ||
        savedTab === 'travel' ||
        savedTab === 'settings'
      ) {
        return savedTab;
      }
    } catch {
      // ignore storage/URL errors
    }
    return 'today';
  });
  const [theme, setTheme] = useState<ThemeSettings>(() => loadThemeSettings());

  useEffect(() => {
    applyThemeSettings(theme);
    saveThemeSettings(theme);
  }, [theme]);

  const handleUpdateTheme = (patch: Partial<ThemeSettings>) => {
    setTheme((prev) => {
      const next: ThemeSettings = { ...prev, ...patch };
      if (patch.mode === 'light') {
        next.surface = 'porcelain';
      } else if (patch.mode === 'dark') {
        next.surface = prev.lastDarkSurface || 'onyx';
      } else if (patch.surface) {
        if (patch.surface === 'porcelain') {
          next.mode = 'light';
        } else {
          next.mode = 'dark';
          next.lastDarkSurface = patch.surface;
        }
      }
      return next;
    });
  };

  const handleResetTheme = () => {
    setTheme(DEFAULT_THEME);
    showToast('Theme restored to Black Onyx & Volt Lemon');
  };
  const [syncModalOpen, setSyncModalOpen] = useState(false);
  const [quickSheetOpen, setQuickSheetOpen] = useState(false);
  const [quickSheetKind, setQuickSheetKind] = useState<'movement' | 'weekday' | 'reminder'>(
    'movement'
  );
  const [quickSheetDate, setQuickSheetDate] = useState(getLocalDateIso());
  const openComposer = (
    kind: 'movement' | 'weekday' | 'reminder',
    date = getLocalDateIso()
  ) => {
    setQuickSheetKind(kind);
    setQuickSheetDate(date);
    setQuickSheetOpen(true);
  };
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifPrefs, setNotifPrefs] = useState<NotificationPrefs>(() => {
    try {
      const saved = window.localStorage.getItem('volt_notif_prefs');
      if (saved) return JSON.parse(saved) as NotificationPrefs;
    } catch {
      // default prefs
    }
    return {
      briefingReminders: true,
      aviationAlerts: true,
      eveningDigest: true,
    };
  });
  const [readAlertIds, setReadAlertIds] = useState<string[]>(() => {
    try {
      const raw = window.localStorage.getItem(READ_ALERTS_KEY);
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });
  const [dismissedAlertIds, setDismissedAlertIds] = useState<string[]>(() => {
    try {
      const raw = window.localStorage.getItem(DISMISSED_ALERTS_KEY);
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(TAB_STORAGE_KEY, activeTab);
    } catch {
      // ignore
    }
  }, [activeTab]);

  useEffect(() => {
    try {
      window.localStorage.setItem(READ_ALERTS_KEY, JSON.stringify(readAlertIds));
    } catch {
      // ignore
    }
  }, [readAlertIds]);

  useEffect(() => {
    try {
      window.localStorage.setItem(DISMISSED_ALERTS_KEY, JSON.stringify(dismissedAlertIds));
    } catch {
      // ignore
    }
  }, [dismissedAlertIds]);
  const [guestMode, setGuestMode] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem('volt_guest_mode') === '1';
    } catch {
      return false;
    }
  });

  const { canInstall, isInstalled, environment: installEnv, installApp } = usePwaInstall();

  const {
    mood,
    movements,
    weekItems,
    trips,
    reminders,
    profile,
    setMood,
    setMovements,
    setWeekItems,
    setTrips,
    setReminders,
    setProfile,
    user,
    authReady,
    isOnline,
    hasPendingSync,
    syncStatus,
    syncError,
    lastSyncedAt,
    syncNow,
    signInWithGoogle,
    signInEmail,
    signUpEmail,
    updateUserDisplayName,
    resendVerificationEmail,
    resetPassword,
    signOutUser,
  } = useCloudPlanner();

  const showWelcomeAuth = authReady && !user && !guestMode;
  const anyModalOpen = syncModalOpen || showWelcomeAuth || quickSheetOpen || notifOpen;

  useEffect(() => {
    if (!isOneSignalConfigured()) return;
    void initializeOneSignal().catch((error: unknown) => {
      console.error('Unable to initialize OneSignal:', error);
    });
  }, []);

  useEffect(() => {
    if (!user || !isOneSignalConfigured()) return;
    let active = true;
    let stopWatching: (() => void) | null = null;
    void watchOneSignalSubscription(user)
      .then((stop) => {
        if (active) stopWatching = stop;
        else stop();
      })
      .catch((error: unknown) => {
        console.error('Unable to watch the OneSignal device subscription:', error);
      });
    return () => {
      active = false;
      stopWatching?.();
    };
  }, [user?.uid]);

  // Lock background page scroll whenever a modal or bottom sheet is open
  useEffect(() => {
    if (!anyModalOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [anyModalOpen]);

  const enableGuestMode = () => {
    setGuestMode(true);
    try {
      window.localStorage.setItem('volt_guest_mode', '1');
    } catch {
      // ignore storage errors
    }
  };

  // Live Movement Timer state (wall-clock persisted across page refreshes)
  const initialTimer = useMemo(() => loadPersistedTimer(), []);
  const [timerOpen, setTimerOpen] = useState<boolean>(initialTimer.open);
  const [timerTaskId, setTimerTaskId] = useState<string | null>(initialTimer.taskId);
  const [timerLabel, setTimerLabel] = useState<string | null>(initialTimer.label);
  const [timerInitialSeconds, setTimerInitialSeconds] = useState<number>(
    initialTimer.initialSeconds
  );
  const [timerSeconds, setTimerSeconds] = useState<number>(initialTimer.remainingSeconds);
  const [timerRunning, setTimerRunning] = useState<boolean>(initialTimer.running);
  const [timerEndAt, setTimerEndAt] = useState<number | null>(initialTimer.endAt);

  // Toast feedback
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2600);
  };

  // Save timer state on every change so refreshes preserve exact state & real elapsed time
  useEffect(() => {
    try {
      const payload: PersistedTimer = {
        open: timerOpen,
        taskId: timerTaskId,
        label: timerLabel,
        initialSeconds: timerInitialSeconds,
        remainingSeconds: timerSeconds,
        running: timerRunning,
        endAt: timerRunning ? timerEndAt : null,
      };
      window.localStorage.setItem(TIMER_STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // ignore storage errors
    }
  }, [
    timerOpen,
    timerTaskId,
    timerLabel,
    timerInitialSeconds,
    timerSeconds,
    timerRunning,
    timerEndAt,
  ]);

  useEffect(() => {
    if (!timerRunning || !timerEndAt) return;
    const id = setInterval(() => {
      const left = Math.max(0, Math.round((timerEndAt - Date.now()) / 1000));
      setTimerSeconds(left);
      if (left <= 0) {
        setTimerRunning(false);
        setTimerEndAt(null);
        showToast('Timer complete! Great momentum.');
      }
    }, 500);
    return () => clearInterval(id);
  }, [timerRunning, timerEndAt]);

  const handleToggleTimerRun = () => {
    if (timerRunning) {
      setTimerRunning(false);
      setTimerEndAt(null);
    } else {
      const startFrom = timerSeconds > 0 ? timerSeconds : timerInitialSeconds;
      setTimerSeconds(startFrom);
      setTimerEndAt(Date.now() + startFrom * 1000);
      setTimerRunning(true);
    }
  };

  const handleStartTimerFor = (label: string, durationMin: number, taskId?: string) => {
    const targetSec = Math.min(1440, Math.max(1, Math.round(durationMin))) * 60;
    const isSameTask = taskId ? timerTaskId === taskId : timerLabel === label;
    // If clicking Timer for the same active task with unchanged duration, toggle pause/resume WITHOUT resetting
    if (isSameTask && timerSeconds > 0 && timerInitialSeconds === targetSec) {
      setTimerLabel(label);
      setTimerOpen(true);
      handleToggleTimerRun();
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    setTimerTaskId(taskId ?? null);
    setTimerLabel(label);
    setTimerInitialSeconds(targetSec);
    setTimerSeconds(targetSec);
    setTimerEndAt(Date.now() + targetSec * 1000);
    setTimerRunning(true);
    setTimerOpen(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
    showToast(`Timer started for "${label}"`);
  };

  const handleResetTimer = () => {
    setTimerRunning(false);
    setTimerEndAt(null);
    setTimerSeconds(timerInitialSeconds);
  };

  const handleCloseTimer = () => {
    setTimerRunning(false);
    setTimerEndAt(null);
    setTimerOpen(false);
  };

  // Movement handlers
  const toggleMovement = (id: string) => {
    setMovements((prev) =>
      prev.map((m) => (m.id === id ? { ...m, completed: !m.completed } : m))
    );
  };

  const addMovement = (m: Omit<DailyMovement, 'id' | 'completed'>) => {
    setMovements((prev) => [
      ...prev,
      { ...m, id: `m-${Date.now()}`, completed: false },
    ]);
    showToast(`Added "${m.title}" for ${formatDateLabel(m.date)}`);
  };

  const deleteMovement = (id: string) => {
    const existing = movements.find((m) => m.id === id);
    setMovements((prev) => prev.filter((m) => m.id !== id));
    if (
      timerTaskId === id ||
      (timerTaskId === null && existing && timerLabel === existing.title)
    ) {
      setTimerRunning(false);
      setTimerEndAt(null);
      setTimerOpen(false);
      setTimerTaskId(null);
      setTimerLabel(null);
    }
  };

  const updateMovement = (id: string, patch: Partial<DailyMovement>) => {
    const existing = movements.find((m) => m.id === id);
    setMovements((prev) =>
      prev.map((m) => (m.id === id ? { ...m, ...patch } : m))
    );
    const isActiveTimerTask =
      timerTaskId === id ||
      (timerTaskId === null && existing && timerLabel === existing.title);
    if (isActiveTimerTask) {
      if (patch.title && patch.title !== timerLabel) {
        setTimerLabel(patch.title);
      }
      if (
        typeof patch.durationMin === 'number' &&
        (!existing || patch.durationMin !== existing.durationMin)
      ) {
        const newSec = Math.min(1440, Math.max(1, Math.round(patch.durationMin))) * 60;
        setTimerInitialSeconds(newSec);
        setTimerSeconds(newSec);
        if (timerRunning) {
          setTimerEndAt(Date.now() + newSec * 1000);
        } else {
          setTimerEndAt(null);
        }
      }
    }
    showToast('Task updated');
  };

  const togglePriority = (id: string) => {
    setMovements((prev) =>
      prev.map((m) =>
        m.id === id
          ? { ...m, priority: m.priority === 'high' ? 'normal' : 'high' }
          : m
      )
    );
  };

  // Week handlers
  const toggleWeekItem = (id: string) => {
    setWeekItems((prev) =>
      prev.map((i) => (i.id === id ? { ...i, completed: !i.completed } : i))
    );
  };

  const addWeekItem = (item: Omit<WeekdayItem, 'id' | 'completed'>) => {
    setWeekItems((prev) => [
      ...prev,
      { ...item, id: `w-${Date.now()}`, completed: false },
    ]);
    showToast(`Scheduled "${item.title}" on ${item.day}`);
  };

  const deleteWeekItem = (id: string) => {
    setWeekItems((prev) => prev.filter((i) => i.id !== id));
  };

  const moveWeekItemDay = (id: string, targetDay: DayKey) => {
    setWeekItems((prev) =>
      prev.map((i) => (i.id === id ? { ...i, day: targetDay } : i))
    );
  };

  const sendWeekItemToToday = (item: WeekdayItem) => {
    addMovement({
      title: item.title,
      date: getLocalDateIso(),
      time: item.time || '14:00',
      durationMin: item.durationMin,
      category: item.category,
      transitMode: item.category === 'transit' ? 'car' : 'remote',
      priority: 'normal',
    });
    setActiveTab('today');
  };

  const autoBalanceWeek = (): string => {
    const loads = DAYS_ORDER.map((day) => ({
      day,
      mins: weekItems
        .filter((i) => i.day === day && !i.completed)
        .reduce((s, i) => s + i.durationMin, 0),
    }));
    const heaviest = [...loads].sort((a, b) => b.mins - a.mins)[0];
    const lightest = [...loads].sort((a, b) => a.mins - b.mins)[0];

    if (!heaviest || !lightest || heaviest.mins - lightest.mins < 60) {
      return 'Your week is already nicely balanced — no overloaded days detected!';
    }

    const movable = weekItems.find(
      (i) => i.day === heaviest.day && i.flexible && !i.completed
    );

    if (!movable) {
      return `${heaviest.day} is your busiest day, but all its blocks are fixed.`;
    }

    setWeekItems((prev) =>
      prev.map((i) => (i.id === movable.id ? { ...i, day: lightest.day } : i))
    );
    return `Shifted "${movable.title}" from ${heaviest.day} → ${lightest.day} to smooth your week!`;
  };

  // Reminder handlers + live due-reminder watcher
  const addReminder = (r: Omit<Reminder, 'id' | 'completed' | 'fired'>) => {
    setReminders((prev) => [
      ...prev,
      { ...r, id: `r-${Date.now()}`, completed: false, fired: false },
    ]);
    showToast(`Reminder set for ${formatDateLabel(r.date)} at ${r.time}`);
  };

  const toggleReminder = (id: string) => {
    setReminders((prev) =>
      prev.map((r) => (r.id === id ? { ...r, completed: !r.completed } : r))
    );
  };

  const snoozeReminder = (id: string, minutes = 10) => {
    setReminders((prev) =>
      prev.map((r) => {
        if (r.id !== id) return r;
        const [h, m] = r.time.split(':').map(Number);
        const totalMinutes = (h || 0) * 60 + (m || 0) + minutes;
        const total = totalMinutes % (24 * 60);
        const [year, month, day] = r.date.split('-').map(Number);
        const nextDate = getLocalDateIso(
          new Date(year, month - 1, day + Math.floor(totalMinutes / (24 * 60)))
        );
        const nextTime = `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(
          total % 60
        ).padStart(2, '0')}`;
        return { ...r, date: nextDate, time: nextTime, fired: false };
      })
    );
    showToast(`Snoozed ${minutes} minutes`);
  };

  const deleteReminder = (id: string) => {
    setReminders((prev) => prev.filter((r) => r.id !== id));
  };

  const updateReminder = (id: string, patch: Partial<Reminder>) => {
    setReminders((prev) =>
      prev.map((r) => (r.id === id ? { ...r, ...patch, fired: false } : r))
    );
    showToast('Reminder updated');
  };

  useEffect(() => {
    const checkDue = () => {
      const now = new Date();
      const todayIso = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(
        2,
        '0'
      )}-${String(now.getDate()).padStart(2, '0')}`;
      const nowHHMM = `${String(now.getHours()).padStart(2, '0')}:${String(
        now.getMinutes()
      ).padStart(2, '0')}`;

      const due = reminders.filter(
        (r) => !r.completed && !r.fired && r.date <= todayIso && r.time <= nowHHMM
      );

      if (due.length === 0) return;

      due.forEach((rem) => {
        showToast(`Reminder: ${rem.title}`);
        if (
          typeof window !== 'undefined' &&
          'Notification' in window &&
          Notification.permission === 'granted'
        ) {
          void showDeviceNotification('ALIGN Reminder', rem.title).catch(() => {
            showToast('Could not show the reminder notification. Check device notification settings.');
          });
        }
      });

      const dueIds = new Set(due.map((d) => d.id));
      setReminders((prev) =>
        prev.map((r) => (dueIds.has(r.id) ? { ...r, fired: true } : r))
      );
    };

    const id = window.setInterval(checkDue, 15000);
    return () => window.clearInterval(id);
  }, [reminders, setReminders]);

  // Travel handlers
  const addTrip = (trip: Omit<Trip, 'id' | 'packing' | 'itinerary'>) => {
    const newTrip: Trip = {
      ...trip,
      id: `t-${Date.now()}`,
      packing: [],
      itinerary: [],
    };
    setTrips((prev) => [newTrip, ...prev]);
    showToast(`Trip to ${trip.destination} saved`);
  };

  const updateTrip = (
    id: string,
    patch: Partial<Omit<Trip, 'id' | 'packing' | 'itinerary'>>
  ) => {
    setTrips((prev) => prev.map((t) => (t.id === id ? { ...t, ...patch } : t)));
    showToast(`Trip to ${patch.destination || 'your destination'} updated`);
  };

  const deleteTrip = (id: string) => {
    setTrips((prev) => prev.filter((t) => t.id !== id));
    showToast('Trip removed');
  };

  const updateTripStatus = (id: string, status: Trip['status']) => {
    setTrips((prev) => prev.map((t) => (t.id === id ? { ...t, status } : t)));
  };

  const updateTripNotes = (id: string, notes: string) => {
    setTrips((prev) => prev.map((t) => (t.id === id ? { ...t, notes } : t)));
  };

  const togglePackItem = (tripId: string, packId: string) => {
    setTrips((prev) =>
      prev.map((t) =>
        t.id === tripId
          ? {
              ...t,
              packing: t.packing.map((p) =>
                p.id === packId ? { ...p, packed: !p.packed } : p
              ),
            }
          : t
      )
    );
  };

  const addPackItem = (
    tripId: string,
    label: string,
    category: PackingItem['category']
  ) => {
    setTrips((prev) =>
      prev.map((t) =>
        t.id === tripId
          ? {
              ...t,
              packing: [
                ...t.packing,
                { id: `p-${Date.now()}`, label, category, packed: false },
              ],
            }
          : t
      )
    );
  };

  const deletePackItem = (tripId: string, packId: string) => {
    setTrips((prev) =>
      prev.map((t) =>
        t.id === tripId
          ? { ...t, packing: t.packing.filter((p) => p.id !== packId) }
          : t
      )
    );
  };

  const toggleStop = (tripId: string, stopId: string) => {
    setTrips((prev) =>
      prev.map((t) =>
        t.id === tripId
          ? {
              ...t,
              itinerary: t.itinerary.map((s) =>
                s.id === stopId ? { ...s, done: !s.done } : s
              ),
            }
          : t
      )
    );
  };

  const addStop = (tripId: string, stop: Omit<ItineraryStop, 'id' | 'done'>) => {
    setTrips((prev) =>
      prev.map((t) =>
        t.id === tripId
          ? {
              ...t,
              itinerary: [
                ...t.itinerary,
                { ...stop, id: `i-${Date.now()}`, done: false },
              ],
            }
          : t
      )
    );
  };

  const updateStop = (tripId: string, stopId: string, patch: Partial<ItineraryStop>) => {
    setTrips((prev) =>
      prev.map((t) =>
        t.id === tripId
          ? {
              ...t,
              itinerary: t.itinerary.map((stop) =>
                stop.id === stopId ? { ...stop, ...patch } : stop
              ),
            }
          : t
      )
    );
  };

  const deleteStop = (tripId: string, stopId: string) => {
    setTrips((prev) =>
      prev.map((t) =>
        t.id === tripId
          ? { ...t, itinerary: t.itinerary.filter((s) => s.id !== stopId) }
          : t
      )
    );
  };

  const clearAllData = () => {
    setMovements([]);
    setWeekItems([]);
    setTrips([]);
    setReminders([]);
    showToast('All planner data cleared');
  };

  const nextTripSummary = useMemo(() => {
    if (!trips.length) return null;
    const upcoming = [...trips]
      .filter((t) => t.status !== 'completed')
      .sort((a, b) => a.startDate.localeCompare(b.startDate))[0];
    if (!upcoming) return null;
    return {
      origin: upcoming.origin || upcoming.originCode,
      destination: upcoming.destination,
      destCode: upcoming.destCode,
      daysUntil: getDaysUntil(upcoming.startDate),
    };
  }, [trips]);

  const executiveAlerts: ExecutiveAlert[] = useMemo(() => {
    const list: ExecutiveAlert[] = [];
    const nextMove = [...movements]
      .sort((a, b) => a.time.localeCompare(b.time))
      .find((m) => !m.completed);

    if (nextMove && notifPrefs.briefingReminders) {
      list.push({
        id: `alert-move-${nextMove.id}`,
        title: `Up Next: ${nextMove.title}`,
        body: `${nextMove.location || 'Executive Schedule'} • ${formatDuration(nextMove.durationMin)} block scheduled.`,
        timeLabel: nextMove.time,
        kind: 'briefing',
        read: readAlertIds.includes(`alert-move-${nextMove.id}`),
      });
    }

    if (nextTripSummary && notifPrefs.aviationAlerts) {
      list.push({
        id: `alert-trip-${nextTripSummary.destCode}`,
        title: `Travel: ${nextTripSummary.origin} → ${nextTripSummary.destination}`,
        body:
          nextTripSummary.daysUntil <= 0
            ? 'Departing today — confirm your route, boarding pass & transfer.'
            : `From ${nextTripSummary.origin} to ${nextTripSummary.destination} in ${nextTripSummary.daysUntil} days.`,
        timeLabel:
          nextTripSummary.daysUntil <= 0 ? 'TODAY' : `T-${nextTripSummary.daysUntil}D`,
        kind: 'aviation',
        read: readAlertIds.includes(`alert-trip-${nextTripSummary.destCode}`),
      });
    }

    reminders
      .filter((r) => !r.completed)
      .slice(0, 3)
      .forEach((rem) => {
        list.push({
          id: `alert-rem-${rem.id}`,
          title: `Reminder: ${rem.title}`,
          body: rem.repeat !== 'none' ? `Repeats ${rem.repeat}` : 'Scheduled for today',
          timeLabel: rem.time,
          kind: 'briefing',
          read: readAlertIds.includes(`alert-rem-${rem.id}`),
        });
      });

    return list.filter((a) => !dismissedAlertIds.includes(a.id));
  }, [movements, reminders, nextTripSummary, notifPrefs, readAlertIds, dismissedAlertIds]);

  const unreadAlertsCount = executiveAlerts.filter((a) => !a.read).length;

  const updateNotifPrefs = (patch: Partial<NotificationPrefs>) => {
    setNotifPrefs((prev) => {
      const next = { ...prev, ...patch };
      try {
        window.localStorage.setItem('volt_notif_prefs', JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const triggerTestNotification = async () => {
    if (user) {
      const subscriptionId = await registerOneSignalPush(user);
      await sendOneSignalTest(user, subscriptionId);
      showToast('Server push test sent to this device.');
      return;
    }
    await showDeviceNotification('ALIGN Alert', 'Device notifications are working.');
    showToast('Test alert sent. Sign in to enable background reminders.');
  };

  const handleSignOut = async () => {
    try {
      if (user && isOneSignalConfigured()) await unregisterOneSignalPush(user);
      await signOutUser();
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Unable to sign out right now.');
    }
  };

  const [showLanding, setShowLanding] = useState<boolean>(() => {
    try {
      const viewParam = new URLSearchParams(window.location.search).get('view');
      if (viewParam === 'landing') return true;
      return (
        window.localStorage.getItem(LANDING_ENTERED_KEY) !== '1' &&
        window.localStorage.getItem('volt_guest_mode') !== '1'
      );
    } catch {
      return true;
    }
  });

  // Always start at the top when switching between pages or tabs
  useEffect(() => {
    const resetScroll = () => {
      window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
      document.documentElement.scrollTop = 0;
      document.body.scrollTop = 0;
    };
    resetScroll();
    const raf = window.requestAnimationFrame(resetScroll);
    return () => window.cancelAnimationFrame(raf);
  }, [activeTab, showLanding]);

  const handleEnterFromLanding = (openSignIn = false) => {
    setShowLanding(false);
    try {
      window.localStorage.setItem(LANDING_ENTERED_KEY, '1');
    } catch {
      // ignore storage errors
    }
    enableGuestMode();
    if (openSignIn) {
      setSyncModalOpen(true);
    }
  };

  const navItems: { id: ActiveTab; label: string; icon: React.ReactNode }[] = [
    { id: 'today', label: 'Today', icon: <Compass size={17} weight="duotone" /> },
    { id: 'week', label: 'Weekdays', icon: <CalendarDots size={17} weight="duotone" /> },
    { id: 'travel', label: 'Travels', icon: <AirplaneTilt size={17} weight="duotone" /> },
    { id: 'settings', label: 'Settings', icon: <GearSix size={17} weight="duotone" /> },
  ];

  if (showLanding) {
    return (
      <>
        <VoltBootLoader />
        <LandingPage
          onEnterApp={() => handleEnterFromLanding(false)}
          onOpenSignIn={() => handleEnterFromLanding(true)}
        />
      </>
    );
  }

  return (
    <>
      {/* Snappy Cinematic Tech Boot Loader (once per session) */}
      <VoltBootLoader />

      {/* Ambient Floating Lemon Aurora Orbs */}
      <div className="aurora-layer" aria-hidden="true">
        <div className="aurora-orb orb-1" />
        <div className="aurora-orb orb-2" />
      </div>

      <div className="app-shell">
      {/* Sticky Glass Top Bar */}
      <header className="topbar">
        <button
          type="button"
          className="brand"
          onClick={() => setShowLanding(true)}
          title="View ALIGN overview"
          aria-label="View ALIGN overview"
          style={{ textAlign: 'left', cursor: 'pointer' }}
        >
          <motion.div
            whileHover={{ scale: 1.06 }}
            className="brand-mark"
          >
            <AlignLogo size={22} variant="on-lemon" />
          </motion.div>
          <div className="brand-text">
            <span className="brand-title" style={{ letterSpacing: '0.12em' }}>
              ALIG<span>N</span>
            </span>
            <span className="brand-sub">Daily &amp; Travel Planner</span>
          </div>
        </button>

        {/* Animated Shared-Element Tab Bar */}
        <nav className="nav-pills" aria-label="Main navigation">
          {navItems.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`nav-pill ${isActive ? 'active' : ''}`}
              >
                {isActive && (
                  <motion.div
                    layoutId="active-nav-pill"
                    className="nav-pill-bg"
                    transition={{ type: 'spring', stiffness: 450, damping: 32 }}
                  />
                )}
                {tab.icon}
                <span>{tab.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="topbar-right">
          {canInstall && (
            <motion.button
              whileTap={{ scale: 0.94 }}
              type="button"
              className="btn-lemon"
              style={{ padding: '7px 12px', fontSize: '0.76rem' }}
              onClick={async () => {
                const ok = await installApp();
                if (ok) showToast('ALIGN installed on your device!');
              }}
            >
              <DownloadSimple size={14} weight="bold" /> Install
            </motion.button>
          )}
          <button
            type="button"
            className={`timer-pill desktop-only-sync ${syncStatus === 'synced' ? 'running' : ''}`}
            onClick={() => setSyncModalOpen(true)}
            title="Account & Sync"
          >
            {!isOnline ? (
              <>
                <WifiSlash size={15} weight="duotone" style={{ color: 'var(--lemon)' }} />
                <span style={{ fontSize: '0.75rem', color: 'var(--lemon)' }}>
                  Reconnecting
                </span>
              </>
            ) : user ? (
              <>
                <CloudCheck size={15} weight="duotone" style={{ color: 'var(--lemon)' }} />
                <span style={{ fontSize: '0.75rem' }}>
                  {syncStatus === 'saving'
                    ? 'Saving…'
                    : syncStatus === 'synced'
                    ? 'Synced'
                    : syncStatus === 'error'
                    ? 'Retry Sync'
                    : 'Account'}
                </span>
              </>
            ) : (
              <>
                <CloudSlash size={15} weight="duotone" style={{ color: 'var(--ink-muted)' }} />
                <span style={{ fontSize: '0.75rem', color: 'var(--ink-secondary)' }}>
                  Sign In
                </span>
              </>
            )}
          </button>
          <LiveTimerPill
            secondsLeft={timerSeconds}
            running={timerRunning}
            isOpen={timerOpen}
            onToggleOpen={() => setTimerOpen((o) => !o)}
          />
          <motion.button
            whileTap={{ scale: 0.9 }}
            type="button"
            className="btn-icon"
            style={{ position: 'relative' }}
            onClick={() => setNotifOpen(true)}
            title="Executive Notifications"
            aria-label="Open notifications"
          >
            <BellRinging size={17} weight="duotone" />
            {unreadAlertsCount > 0 && (
              <span
                style={{
                  position: 'absolute',
                  top: -2,
                  right: -2,
                  minWidth: 16,
                  height: 16,
                  borderRadius: 999,
                  background: 'var(--lemon)',
                  color: 'var(--ink-on-lemon)',
                  fontFamily: 'var(--font-mono)',
                  fontSize: '0.62rem',
                  fontWeight: 800,
                  display: 'grid',
                  placeItems: 'center',
                  padding: '0 4px',
                  boxShadow: 'var(--lemon-glow)',
                }}
              >
                {unreadAlertsCount}
              </span>
            )}
          </motion.button>
        </div>
      </header>

      {/* Spacious Dedicated Countdown Timer Bar (outside header) */}
      <CountdownBar
        visible={timerOpen || timerRunning}
        activeLabel={timerLabel}
        secondsLeft={timerSeconds}
        running={timerRunning}
        onToggleRun={handleToggleTimerRun}
        onReset={handleResetTimer}
        onClose={handleCloseTimer}
      />

      {/* Offline Auto-Sync Status Banner */}
      <AnimatePresence>
        {!isOnline && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            style={{
              marginTop: 12,
              padding: '10px 14px',
              borderRadius: 16,
              background: 'var(--lemon-tint-strong)',
              border: '1px solid var(--lemon-border)',
              color: 'var(--accent-text)',
              fontSize: '0.8rem',
              fontWeight: 600,
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              backdropFilter: 'blur(16px)',
            }}
          >
            <WifiSlash size={16} weight="duotone" style={{ flexShrink: 0 }} />
            <span>
              You&apos;re currently offline. Your changes are saved and will update once you
              reconnect.
            </span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Content */}
      <main>
        {activeTab === 'today' && (
          <TodayView
            key="today"
            userName={user?.displayName || profile.name || null}
            movements={movements}
            reminders={reminders}
            onOpenAddTask={(date) => openComposer('movement', date)}
            onOpenAddReminder={() => openComposer('reminder')}
            onToggleReminder={toggleReminder}
            onSnoozeReminder={snoozeReminder}
            onUpdateReminder={updateReminder}
            onDeleteReminder={deleteReminder}
            mood={mood}
            onMoodChange={setMood}
            onToggle={toggleMovement}
            onUpdate={updateMovement}
            onDelete={deleteMovement}
            onTogglePriority={togglePriority}
            onStartTimerFor={handleStartTimerFor}
            nextTripSummary={nextTripSummary}
            onJumpToTravel={() => setActiveTab('travel')}
          />
        )}

        <Suspense fallback={<ViewSkeleton />}>
          {activeTab === 'week' && (
            <WeekView
              key="week"
              items={weekItems}
              onToggle={toggleWeekItem}
              onAdd={addWeekItem}
              onDelete={deleteWeekItem}
              onMoveDay={moveWeekItemDay}
              onAutoBalance={autoBalanceWeek}
              onSendToToday={sendWeekItemToToday}
            />
          )}

          {activeTab === 'travel' && (
            <TravelView
              key="travel"
              trips={trips}
              onAddTrip={addTrip}
              onUpdateTrip={updateTrip}
              onDeleteTrip={deleteTrip}
              onUpdateTripStatus={updateTripStatus}
              onUpdateTripNotes={updateTripNotes}
              onTogglePackItem={togglePackItem}
              onAddPackItem={addPackItem}
              onDeletePackItem={deletePackItem}
              onToggleStop={toggleStop}
              onAddStop={addStop}
              onUpdateStop={updateStop}
              onDeleteStop={deleteStop}
            />
          )}

          {activeTab === 'settings' && (
            <ProfileView
              key="settings"
              profile={profile}
              onUpdateProfile={(patch) => {
                setProfile(patch);
                showToast('Profile updated');
              }}
              user={user}
              isOnline={isOnline}
              hasPendingSync={hasPendingSync}
              syncStatus={syncStatus}
              lastSyncedAt={lastSyncedAt}
              onOpenAuth={() => setSyncModalOpen(true)}
              onSyncNow={syncNow}
              onSignOut={handleSignOut}
              onUpdateFirebaseName={updateUserDisplayName}
              movements={movements}
              weekItems={weekItems}
              trips={trips}
              canInstallPwa={canInstall}
              isInstalledPwa={isInstalled}
              installEnv={installEnv}
              onInstallPwa={installApp}
              onClearAllData={clearAllData}
              theme={theme}
              onUpdateTheme={handleUpdateTheme}
              onResetTheme={handleResetTheme}
            />
          )}
        </Suspense>
      </main>

      {/* Floating Mobile Glassmorphic Bottom Dock */}
      <nav className="mobile-dock" aria-label="Mobile navigation">
        <motion.button
          whileTap={{ scale: 0.9 }}
          type="button"
          className={`dock-item ${activeTab === 'today' ? 'active' : ''}`}
          onClick={() => setActiveTab('today')}
        >
          {activeTab === 'today' && (
            <motion.div
              layoutId="mobile-dock-active"
              className="dock-active-pill"
              transition={{ type: 'spring', stiffness: 460, damping: 32 }}
            />
          )}
          <Compass size={20} weight="duotone" />
          <span>Today</span>
        </motion.button>

        <motion.button
          whileTap={{ scale: 0.9 }}
          type="button"
          className={`dock-item ${activeTab === 'week' ? 'active' : ''}`}
          onClick={() => setActiveTab('week')}
        >
          {activeTab === 'week' && (
            <motion.div
              layoutId="mobile-dock-active"
              className="dock-active-pill"
              transition={{ type: 'spring', stiffness: 460, damping: 32 }}
            />
          )}
          <CalendarDots size={20} weight="duotone" />
          <span>Week</span>
        </motion.button>

        <motion.button
          whileHover={{ scale: 1.06 }}
          whileTap={{ scale: 0.88, rotate: 90 }}
          transition={{ type: 'spring', stiffness: 420, damping: 22 }}
          type="button"
          className="dock-fab"
          onClick={() => setQuickSheetOpen(true)}
          aria-label="Quick add movement or task"
        >
          <Plus size={24} weight="bold" />
        </motion.button>

        <motion.button
          whileTap={{ scale: 0.9 }}
          type="button"
          className={`dock-item ${activeTab === 'travel' ? 'active' : ''}`}
          onClick={() => setActiveTab('travel')}
        >
          {activeTab === 'travel' && (
            <motion.div
              layoutId="mobile-dock-active"
              className="dock-active-pill"
              transition={{ type: 'spring', stiffness: 460, damping: 32 }}
            />
          )}
          <AirplaneTilt size={20} weight="duotone" />
          <span>Travel</span>
        </motion.button>

        <motion.button
          whileTap={{ scale: 0.9 }}
          type="button"
          className={`dock-item ${activeTab === 'settings' ? 'active' : ''}`}
          onClick={() => setActiveTab('settings')}
        >
          {activeTab === 'settings' && (
            <motion.div
              layoutId="mobile-dock-active"
              className="dock-active-pill"
              transition={{ type: 'spring', stiffness: 460, damping: 32 }}
            />
          )}
          <GearSix size={20} weight="duotone" />
          <span>Settings</span>
        </motion.button>
      </nav>

      {/* Executive Notifications Drawer (lazy loaded on demand) */}
      <Suspense fallback={null}>
        {notifOpen && (
          <NotificationDrawer
            open={notifOpen}
            onClose={() => setNotifOpen(false)}
            alerts={executiveAlerts}
            prefs={notifPrefs}
            isIosDevice={installEnv.platform === 'ios'}
            isInstalledPwa={isInstalled}
            isSignedIn={Boolean(user)}
            onUpdatePrefs={updateNotifPrefs}
            onMarkRead={(id) =>
              setReadAlertIds((prev) => (prev.includes(id) ? prev : [...prev, id]))
            }
            onMarkAllRead={() =>
              setReadAlertIds(executiveAlerts.map((a) => a.id))
            }
            onDismiss={(id) =>
              setDismissedAlertIds((prev) => (prev.includes(id) ? prev : [...prev, id]))
            }
            onTriggerTestAlert={triggerTestNotification}
          />
        )}
      </Suspense>

      {/* Guided Add Plan / Reminder Composer Modal */}
      <MobileBottomSheet
        open={quickSheetOpen}
        initialKind={quickSheetKind}
        initialDate={quickSheetDate}
        onClose={() => setQuickSheetOpen(false)}
        onAddMovement={addMovement}
        onAddWeekItem={addWeekItem}
        onAddReminder={addReminder}
      />

      {/* Firebase Cloud Sync & Full Auth Modal / First-Visit Welcome */}
      <Suspense fallback={null}>
        {(syncModalOpen || showWelcomeAuth) && (
          <CloudSyncModal
            open={syncModalOpen || showWelcomeAuth}
            variant={showWelcomeAuth && !syncModalOpen ? 'fullscreen' : 'modal'}
            onClose={() => setSyncModalOpen(false)}
            onContinueAsGuest={enableGuestMode}
            user={user}
            isOnline={isOnline}
            syncStatus={syncStatus}
            syncError={syncError}
            lastSyncedAt={lastSyncedAt}
            onSyncNow={syncNow}
            onGoogleSignIn={signInWithGoogle}
            onEmailSignIn={signInEmail}
            onEmailSignUp={signUpEmail}
            onUpdateDisplayName={updateUserDisplayName}
            onResendVerification={resendVerificationEmail}
            onResetPassword={resetPassword}
            onSignOut={handleSignOut}
          />
        )}
      </Suspense>

      {/* Subtle Floating Toast */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.94 }}
            style={{
              position: 'fixed',
              bottom: 92,
              left: 16,
              right: 16,
              margin: '0 auto',
              width: 'fit-content',
              maxWidth: 'calc(100vw - 32px)',
              background: 'var(--lemon)',
              color: 'var(--ink-on-lemon)',
              padding: '10px 16px',
              borderRadius: 999,
              fontWeight: 700,
              fontSize: '0.82rem',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
              boxShadow: 'var(--lemon-glow)',
              zIndex: 80,
              textAlign: 'center',
            }}
          >
            <Sparkle size={15} weight="duotone" /> {toast}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
    </>
  );
}

export default App;
