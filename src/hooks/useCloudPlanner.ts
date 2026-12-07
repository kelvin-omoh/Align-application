import { useEffect, useRef, useState, useCallback } from 'react';
import type { User } from 'firebase/auth';
import { getFirebaseAuth, getFirebaseDb } from '../lib/firebase';
import { DailyMovement, EnergyMood, ExecutiveProfile, Reminder, Trip, WeekdayItem } from '../types';
import {
  INITIAL_MOVEMENTS,
  INITIAL_TRIPS,
  INITIAL_WEEK_ITEMS,
} from '../data/seedData';
import { getLocalDateIso } from '../lib/dates';

export type SyncStatus =
  | 'local'
  | 'offline'
  | 'connecting'
  | 'synced'
  | 'saving'
  | 'error';

export interface PlannerState {
  mood: EnergyMood;
  movements: DailyMovement[];
  weekItems: WeekdayItem[];
  trips: Trip[];
  reminders: Reminder[];
  profile: ExecutiveProfile;
  updatedAt?: number;
}

const DEFAULT_PROFILE: ExecutiveProfile = {
  name: '',
  role: '',
  homeHub: '',
  motto: '',
  vibe: 'Founder',
};

const LOCAL_KEY = 'volt_planner_state_v3';
const PENDING_SYNC_KEY = 'volt_pending_cloud_sync';

export function formatAuthError(err: unknown): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: string }).code)
      : '';

  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Invalid email or password. Please check your details and try again.';
    case 'auth/email-already-in-use':
      return 'An account with this email already exists. Try signing in instead.';
    case 'auth/weak-password':
      return 'Password should be at least 6 characters long.';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/operation-not-allowed':
      return 'This sign-in option is currently unavailable. Please try another method.';
    case 'auth/unauthorized-domain':
      return 'Google Sign-In is unavailable on this address. Please use email sign-in.';
    case 'auth/popup-closed-by-user':
      return 'Sign-in window was closed before completing.';
    case 'auth/network-request-failed':
      return 'No internet connection. Your work is saved and you can sign in once reconnected.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Please wait a moment and try again.';
    default:
      return 'Unable to complete sign-in right now. Please try again.';
  }
}

function loadLocalState(): PlannerState {
  // Purge any legacy keys that may hold old sample data
  try {
    ['volt_movements', 'volt_week_items', 'volt_trips', 'volt_planner_state_v1', 'volt_planner_state_v2'].forEach(
      (oldKey) => window.localStorage.removeItem(oldKey)
    );
  } catch {
    // ignore
  }

  try {
    const raw = window.localStorage.getItem(LOCAL_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PlannerState>;
      return {
        mood: parsed.mood || 'charged',
        movements: Array.isArray(parsed.movements)
          ? parsed.movements.map((movement) => ({
              ...movement,
              date: movement.date || getLocalDateIso(),
            }))
          : INITIAL_MOVEMENTS,
        weekItems: Array.isArray(parsed.weekItems) ? parsed.weekItems : INITIAL_WEEK_ITEMS,
        trips: Array.isArray(parsed.trips) ? parsed.trips : INITIAL_TRIPS,
        reminders: Array.isArray(parsed.reminders) ? parsed.reminders : [],
        profile: { ...DEFAULT_PROFILE, ...(parsed.profile || {}) },
        updatedAt: typeof parsed.updatedAt === 'number' ? parsed.updatedAt : Date.now(),
      };
    }
  } catch {
    // fallback to defaults
  }
  return {
    mood: 'charged',
    movements: INITIAL_MOVEMENTS,
    weekItems: INITIAL_WEEK_ITEMS,
    trips: INITIAL_TRIPS,
    reminders: [],
    profile: DEFAULT_PROFILE,
    updatedAt: Date.now(),
  };
}

export function useCloudPlanner() {
  const [state, setState] = useState<PlannerState>(() => loadLocalState());
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [hasPendingSync, setHasPendingSync] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem(PENDING_SYNC_KEY) === '1';
    } catch {
      return false;
    }
  });
  const [syncStatus, setSyncStatus] = useState<SyncStatus>(() =>
    typeof navigator !== 'undefined' && !navigator.onLine ? 'offline' : 'local'
  );
  const [syncError, setSyncError] = useState<string | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);

  const isRemoteUpdateRef = useRef(false);
  const saveTimerRef = useRef<number | null>(null);
  const latestStateRef = useRef(state);
  latestStateRef.current = state;

  const markPending = useCallback((pending: boolean) => {
    setHasPendingSync(pending);
    try {
      if (pending) {
        window.localStorage.setItem(PENDING_SYNC_KEY, '1');
      } else {
        window.localStorage.removeItem(PENDING_SYNC_KEY);
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  // Push current state to Firestore (also works offline via IndexedDB persistent cache!)
  const pushToFirestore = useCallback(
    async (uid: string, payload: PlannerState) => {
      try {
        setSyncStatus(navigator.onLine ? 'saving' : 'offline');
        const [db, { doc, setDoc }] = await Promise.all([
          getFirebaseDb(),
          import('firebase/firestore'),
        ]);
        const docRef = doc(db, 'users', uid, 'planner', 'volt');
        await setDoc(docRef, { ...payload, updatedAt: Date.now() }, { merge: true });
        markPending(false);
        setSyncStatus(navigator.onLine ? 'synced' : 'offline');
        setSyncError(null);
        setLastSyncedAt(
          new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        );
      } catch (err) {
        markPending(true);
        if (!navigator.onLine) {
          setSyncStatus('offline');
          setSyncError(null);
        } else {
          setSyncStatus('error');
          setSyncError(err instanceof Error ? err.message : 'Failed to sync changes to Firebase.');
        }
      }
    },
    [markPending]
  );

  // Track real-time browser online/offline transitions & auto-flush queued edits when back online
  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      if (user) {
        pushToFirestore(user.uid, latestStateRef.current);
      } else {
        setSyncStatus('local');
      }
    };

    const handleOffline = () => {
      setIsOnline(false);
      setSyncStatus('offline');
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [user, pushToFirestore]);

  // Always persist locally for instant 0ms startup & offline resilience
  useEffect(() => {
    try {
      window.localStorage.setItem(LOCAL_KEY, JSON.stringify(state));
    } catch {
      // ignore quota errors
    }
  }, [state]);

  // Lazily attach Firebase Auth listener with persistent local session + redirect handling
  useEffect(() => {
    let active = true;
    let unsub: (() => void) | null = null;

    const initAuth = async () => {
      try {
        const [
          auth,
          {
            onAuthStateChanged,
            setPersistence,
            browserLocalPersistence,
            getRedirectResult,
          },
        ] = await Promise.all([getFirebaseAuth(), import('firebase/auth')]);

        if (!active) return;

        // Keep users signed in across PWA restarts & offline launches
        await setPersistence(auth, browserLocalPersistence).catch(() => {});

        // Complete any pending mobile Google redirect sign-in
        getRedirectResult(auth).catch((err) => {
          if (active) setSyncError(formatAuthError(err));
        });

        unsub = onAuthStateChanged(auth, (u) => {
          setUser(u);
          setAuthReady(true);
          if (!u) {
            setSyncStatus(navigator.onLine ? 'local' : 'offline');
            setSyncError(null);
          }
        });
      } catch {
        if (active) setAuthReady(true);
      }
    };

    const timer = window.setTimeout(initAuth, 30);
    return () => {
      active = false;
      window.clearTimeout(timer);
      if (unsub) unsub();
    };
  }, []);

  // Subscribe to Firestore document when signed in (with IndexedDB offline persistence)
  useEffect(() => {
    if (!user) return;
    let active = true;
    let unsub: (() => void) | null = null;

    setSyncStatus(navigator.onLine ? 'connecting' : 'offline');
    setSyncError(null);

    const connectFirestore = async () => {
      try {
        const [db, { doc, onSnapshot, setDoc }] = await Promise.all([
          getFirebaseDb(),
          import('firebase/firestore'),
        ]);
        if (!active) return;

        const docRef = doc(db, 'users', user.uid, 'planner', 'volt');
        unsub = onSnapshot(
          docRef,
          { includeMetadataChanges: true },
          (snap) => {
            const fromCache = snap.metadata.fromCache;
            const pendingWrites = snap.metadata.hasPendingWrites;

            if (snap.exists()) {
              const data = snap.data() as Partial<PlannerState>;
              const remoteUpdated = typeof data.updatedAt === 'number' ? data.updatedAt : 0;
              const localUpdated = latestStateRef.current.updatedAt || 0;

              // If local offline edits are newer than remote, push local up when back online
              if (hasPendingSync && localUpdated > remoteUpdated && navigator.onLine) {
                pushToFirestore(user.uid, latestStateRef.current);
                return;
              }

              isRemoteUpdateRef.current = true;
              setState((prev) => ({
                mood: data.mood || prev.mood,
                movements: Array.isArray(data.movements)
                  ? data.movements.map((movement) => ({
                      ...movement,
                      date: movement.date || getLocalDateIso(),
                    }))
                  : prev.movements,
                weekItems: Array.isArray(data.weekItems) ? data.weekItems : prev.weekItems,
                trips: Array.isArray(data.trips) ? data.trips : prev.trips,
                reminders: Array.isArray(data.reminders) ? data.reminders : prev.reminders,
                profile: data.profile ? { ...prev.profile, ...data.profile } : prev.profile,
                updatedAt: remoteUpdated || prev.updatedAt,
              }));

              if (!navigator.onLine || fromCache) {
                setSyncStatus(pendingWrites ? 'offline' : navigator.onLine ? 'synced' : 'offline');
              } else if (pendingWrites) {
                setSyncStatus('saving');
              } else {
                markPending(false);
                setSyncStatus('synced');
                setSyncError(null);
                setLastSyncedAt(
                  new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                );
              }
            } else {
              // First time for this user: seed Firebase DB with current local planner state
              setDoc(docRef, { ...latestStateRef.current, updatedAt: Date.now() }, { merge: true })
                .then(() => {
                  markPending(false);
                  setSyncStatus(navigator.onLine ? 'synced' : 'offline');
                  setLastSyncedAt(
                    new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                  );
                })
                .catch((err) => {
                  markPending(true);
                  if (!navigator.onLine) {
                    setSyncStatus('offline');
                  } else {
                    setSyncStatus('error');
                    setSyncError(err?.message || 'Unable to write to Firestore.');
                  }
                });
            }
          },
          (err) => {
            if (!navigator.onLine) {
              setSyncStatus('offline');
            } else {
              setSyncStatus('error');
              setSyncError(err?.message || 'Firestore connection blocked. Check Firestore rules.');
            }
          }
        );
      } catch (err) {
        if (active) {
          setSyncStatus(!navigator.onLine ? 'offline' : 'error');
          if (navigator.onLine) {
            setSyncError(err instanceof Error ? err.message : 'Failed to initialize Firestore.');
          }
        }
      }
    };

    connectFirestore();

    return () => {
      active = false;
      if (unsub) unsub();
    };
  }, [user, hasPendingSync, markPending, pushToFirestore]);

  // Debounced cloud save whenever local state changes while signed in
  useEffect(() => {
    if (!user) return;
    if (isRemoteUpdateRef.current) {
      isRemoteUpdateRef.current = false;
      return;
    }

    markPending(true);

    if (saveTimerRef.current) {
      window.clearTimeout(saveTimerRef.current);
    }

    if (!navigator.onLine) {
      setSyncStatus('offline');
      // Still write into Firestore's IndexedDB cache so Firestore auto-flushes on reconnect
      pushToFirestore(user.uid, state);
      return;
    }

    setSyncStatus('saving');
    saveTimerRef.current = window.setTimeout(() => {
      pushToFirestore(user.uid, state);
    }, 350);

    return () => {
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    };
  }, [state, user, markPending, pushToFirestore]);

  const setMood = useCallback((mood: EnergyMood) => {
    setState((prev) => ({ ...prev, mood, updatedAt: Date.now() }));
  }, []);

  const setMovements = useCallback(
    (updater: DailyMovement[] | ((prev: DailyMovement[]) => DailyMovement[])) => {
      setState((prev) => ({
        ...prev,
        movements: typeof updater === 'function' ? updater(prev.movements) : updater,
        updatedAt: Date.now(),
      }));
    },
    []
  );

  const setWeekItems = useCallback(
    (updater: WeekdayItem[] | ((prev: WeekdayItem[]) => WeekdayItem[])) => {
      setState((prev) => ({
        ...prev,
        weekItems: typeof updater === 'function' ? updater(prev.weekItems) : updater,
        updatedAt: Date.now(),
      }));
    },
    []
  );

  const setTrips = useCallback((updater: Trip[] | ((prev: Trip[]) => Trip[])) => {
    setState((prev) => ({
      ...prev,
      trips: typeof updater === 'function' ? updater(prev.trips) : updater,
      updatedAt: Date.now(),
    }));
  }, []);

  const setReminders = useCallback(
    (updater: Reminder[] | ((prev: Reminder[]) => Reminder[])) => {
      setState((prev) => ({
        ...prev,
        reminders: typeof updater === 'function' ? updater(prev.reminders) : updater,
        updatedAt: Date.now(),
      }));
    },
    []
  );

  const setProfile = useCallback(
    (updater: Partial<ExecutiveProfile> | ((prev: ExecutiveProfile) => ExecutiveProfile)) => {
      setState((prev) => ({
        ...prev,
        profile:
          typeof updater === 'function'
            ? updater(prev.profile)
            : { ...prev.profile, ...updater },
        updatedAt: Date.now(),
      }));
    },
    []
  );

  const syncNow = async () => {
    if (!user) return;
    await pushToFirestore(user.uid, latestStateRef.current);
  };

  const saveUserProfile = useCallback(
    async (uid: string, name: string | null, email: string | null, isNew = false) => {
      try {
        const [db, { doc, setDoc }] = await Promise.all([
          getFirebaseDb(),
          import('firebase/firestore'),
        ]);
        const profileRef = doc(db, 'users', uid);
        await setDoc(
          profileRef,
          {
            displayName: name || '',
            email: email || '',
            lastLoginAt: Date.now(),
            ...(isNew ? { createdAt: Date.now() } : {}),
          },
          { merge: true }
        );
      } catch {
        // Non-blocking: Firestore rules might only allow /planner/volt
      }
    },
    []
  );

  const signInWithGoogle = async () => {
    setSyncError(null);
    const [auth, { GoogleAuthProvider, signInWithPopup, signInWithRedirect }] =
      await Promise.all([getFirebaseAuth(), import('firebase/auth')]);
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    try {
      const cred = await signInWithPopup(auth, provider);
      await saveUserProfile(
        cred.user.uid,
        cred.user.displayName,
        cred.user.email,
        false
      );
    } catch (err: unknown) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: string }).code)
          : '';
      if (code === 'auth/popup-blocked') {
        await signInWithRedirect(auth, provider);
      } else {
        throw err;
      }
    }
  };

  const signInEmail = async (email: string, password: string) => {
    setSyncError(null);
    const [auth, { signInWithEmailAndPassword }] = await Promise.all([
      getFirebaseAuth(),
      import('firebase/auth'),
    ]);
    const cred = await signInWithEmailAndPassword(auth, email, password);
    await saveUserProfile(
      cred.user.uid,
      cred.user.displayName,
      cred.user.email,
      false
    );
  };

  const signUpEmail = async (name: string, email: string, password: string) => {
    setSyncError(null);
    const [
      auth,
      { createUserWithEmailAndPassword, updateProfile, sendEmailVerification },
    ] = await Promise.all([getFirebaseAuth(), import('firebase/auth')]);
    const cred = await createUserWithEmailAndPassword(auth, email, password);
    const cleanName = name.trim();
    if (cleanName) {
      await updateProfile(cred.user, { displayName: cleanName });
      setUser({ ...cred.user, displayName: cleanName } as User);
    }
    await saveUserProfile(cred.user.uid, cleanName, cred.user.email, true);
    // Send verification email in background (non-blocking)
    sendEmailVerification(cred.user).catch(() => {});
  };

  const updateUserDisplayName = async (newName: string) => {
    const clean = newName.trim();
    if (!clean) return;
    const [auth, { updateProfile }] = await Promise.all([
      getFirebaseAuth(),
      import('firebase/auth'),
    ]);
    if (!auth.currentUser) return;
    await updateProfile(auth.currentUser, { displayName: clean });
    setUser({ ...auth.currentUser, displayName: clean } as User);
    await saveUserProfile(auth.currentUser.uid, clean, auth.currentUser.email, false);
  };

  const resendVerificationEmail = async () => {
    const [auth, { sendEmailVerification }] = await Promise.all([
      getFirebaseAuth(),
      import('firebase/auth'),
    ]);
    if (!auth.currentUser) return;
    await sendEmailVerification(auth.currentUser);
  };

  const resetPassword = async (email: string) => {
    setSyncError(null);
    const [auth, { sendPasswordResetEmail }] = await Promise.all([
      getFirebaseAuth(),
      import('firebase/auth'),
    ]);
    await sendPasswordResetEmail(auth, email);
  };

  const signOutUser = async () => {
    const [auth, { signOut }] = await Promise.all([
      getFirebaseAuth(),
      import('firebase/auth'),
    ]);
    await signOut(auth);
  };

  return {
    ...state,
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
  };
}
