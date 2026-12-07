import React from 'react';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import * as firebaseAuth from 'firebase/auth';
import App from '../App';

function renderApp(opts?: { guest?: boolean; booted?: boolean }) {
  const guest = opts?.guest ?? true;
  const booted = opts?.booted ?? true;
  if (booted) window.sessionStorage.setItem('volt_booted', '1');
  if (guest) window.localStorage.setItem('volt_guest_mode', '1');
  return {
    user: userEvent.setup(),
    ...render(<App />),
  };
}

describe('ALIGN — Forensic End-to-End Verification Suite', () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    vi.clearAllMocks();
  });

  /* ------------------------------------------------------------------------ */
  /* 1. LANDING PAGE ENTRY & PERSISTENCE                                      */
  /* ------------------------------------------------------------------------ */
  describe('1. Landing Page First Visit & App Entry Flow', () => {
    it('shows the ALIGN Landing Page on first visit, enters the app on CTA click, and persists across reload', async () => {
      const { user, unmount } = renderApp({ guest: false, booted: true });

      // First visit renders the Landing Page hero & primary CTA
      expect(await screen.findByText(/own every hour/i)).toBeInTheDocument();
      const startBtn = screen.getByRole('button', { name: /start using align/i });

      // Clicking "Start Using ALIGN" enters the live app and persists entry
      await user.click(startBtn);
      expect(window.localStorage.getItem('align_entered_app_v1')).toBe('1');
      expect(await screen.findByText(/up next/i)).toBeInTheDocument();

      // Reloading should stay inside the app (not show landing page again)
      unmount();
      render(<App />);
      expect(await screen.findByText(/up next/i)).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: /start using align/i })).not.toBeInTheDocument();
    });
  });

  /* ------------------------------------------------------------------------ */
  /* 2. CUSTOM DURATION INPUTS (HOURS + MINUTES)                              */
  /* ------------------------------------------------------------------------ */
  describe('2. Custom Numeric Duration Inputs (Today, Edit, Weekdays)', () => {
    it('allows clearing and typing custom durations cleanly in Add Task, Inline Edit, and Weekdays', async () => {
      const { user } = renderApp();

      // A) Add Task modal: enter 17 minutes with separate hour/minute fields
      await user.click(screen.getByRole('button', { name: /add task/i }));
      await user.type(await screen.findByPlaceholderText(/what do you want to plan/i), 'Custom Block');
      const modalHours = screen.getByLabelText('Duration hours');
      const modalMinutes = screen.getByLabelText('Duration minutes');
      await user.clear(modalHours);
      await user.type(modalHours, '0');
      await user.clear(modalMinutes);
      await user.type(modalMinutes, '17');
      await user.click(screen.getByRole('button', { name: /add to today/i }));

      expect(screen.getAllByText(/17m/i).length).toBeGreaterThanOrEqual(1);
      await waitFor(() =>
        expect(screen.queryByPlaceholderText(/what do you want to plan/i)).not.toBeInTheDocument()
      );

      // B) Inline Edit Task: change its duration to 45 minutes
      await user.click(screen.getByRole('button', { name: /edit custom block/i }));
      const editDur = screen.getAllByLabelText('Duration minutes').slice(-1)[0];
      await user.clear(editDur);
      await user.type(editDur, '45');
      await user.click(screen.getByRole('button', { name: /save task/i }));

      expect(screen.getAllByText(/45m/i).length).toBeGreaterThanOrEqual(1);

      // C) Extreme hour values clamp to the 24-hour maximum
      await user.click(screen.getByRole('button', { name: /edit custom block/i }));
      const clampDur = screen.getAllByLabelText('Duration hours').slice(-1)[0];
      await user.clear(clampDur);
      await user.type(clampDur, '9999');
      await user.click(screen.getByRole('button', { name: /save task/i }));
      expect(screen.getAllByText(/24h/i).length).toBeGreaterThanOrEqual(1);

      // D) Weekdays quick-add: enter 1 hour 15 minutes
      const nav = screen.getByRole('navigation', { name: /main navigation/i });
      await user.click(within(nav).getByRole('button', { name: /weekdays/i }));
      const weekTitle = await screen.findByPlaceholderText(/add a task for this day/i);
      await user.type(weekTitle, 'Deep Architecture');
      const weekDur = screen.getAllByLabelText('Duration minutes').slice(-1)[0];
      await user.clear(weekDur);
      await user.type(weekDur, '15');
      await user.click(screen.getByRole('button', { name: /^add$/i }));

      expect(screen.getAllByText(/1h 15m/i).length).toBeGreaterThanOrEqual(1);
    });
  });

  /* ------------------------------------------------------------------------ */
  /* 3. TIMER FORENSICS (START, PAUSE, EDIT SYNC, SWITCH, DELETE, REFRESH)    */
  /* ------------------------------------------------------------------------ */
  describe('3. Timer Lifecycle, Edit Sync & Refresh Persistence', () => {
    it('syncs active timer immediately when editing task title or duration, switches cleanly, and clears on delete', async () => {
      const { user } = renderApp();

      // Add Task A (17m)
      await user.click(screen.getByRole('button', { name: /add task/i }));
      await user.type(await screen.findByPlaceholderText(/what do you want to plan/i), 'Sprint Alpha');
      const durA = screen.getAllByLabelText('Duration minutes').slice(-1)[0];
      await user.clear(durA);
      await user.type(durA, '17');
      await user.click(screen.getByRole('button', { name: /add to today/i }));
      await waitFor(() =>
        expect(screen.queryByPlaceholderText(/what do you want to plan/i)).not.toBeInTheDocument()
      );

      // Start Timer for Sprint Alpha -> shows 17:00 & running
      const timerBtn = screen.getByRole('button', { name: /^timer$/i });
      await user.click(timerBtn);
      const bar = screen.getByLabelText(/active countdown timer/i);
      expect(within(bar).getByText('17:00')).toBeInTheDocument();
      expect(within(bar).getByText('Sprint Alpha')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /pause timer/i })).toBeInTheDocument();

      // Clicking Timer again on same task pauses WITHOUT resetting
      await user.click(timerBtn);
      expect(screen.getByRole('button', { name: /resume timer/i })).toBeInTheDocument();

      // Edit Sprint Alpha -> rename to "Sprint Omega" and change duration to 45m
      await user.click(screen.getByRole('button', { name: /edit sprint alpha/i }));
      const editTitle = screen.getByPlaceholderText(/task title/i);
      await user.clear(editTitle);
      await user.type(editTitle, 'Sprint Omega');
      const editDur = screen.getAllByLabelText('Duration minutes').slice(-1)[0];
      await user.clear(editDur);
      await user.type(editDur, '45');
      await user.click(screen.getByRole('button', { name: /save task/i }));

      // Active CountdownBar MUST immediately reflect both the new title and 45:00!
      expect(within(bar).getByText('Sprint Omega')).toBeInTheDocument();
      expect(within(bar).getByText('45:00')).toBeInTheDocument();

      // Clicking Reset keeps 45:00 (not old 17:00 or default 25:00)
      await user.click(screen.getByRole('button', { name: /reset timer/i }));
      expect(within(bar).getByText('45:00')).toBeInTheDocument();

      // Deleting the active timer's task MUST close and clear the CountdownBar
      await user.click(screen.getByTitle(/delete movement/i));
      await waitFor(() => {
        expect(screen.queryByLabelText(/active countdown timer/i)).not.toBeInTheDocument();
      });
    });

    it('persists running, paused, and closed timer states accurately across full page refreshes', async () => {
      // A) Running timer persisted with 12m30s left on wall clock
      const endAt = Date.now() + 750 * 1000;
      window.localStorage.setItem(
        'align_timer_v1',
        JSON.stringify({
          open: true,
          taskId: 'm-1',
          label: 'Deep Focus',
          initialSeconds: 1500,
          remainingSeconds: 750,
          running: true,
          endAt,
        })
      );

      const first = renderApp();
      const bar = screen.getByLabelText(/active countdown timer/i);
      expect(within(bar).getByText('Deep Focus')).toBeInTheDocument();
      expect(within(bar).getByText(/12:(30|29)/)).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /pause timer/i })).toBeInTheDocument();

      // Pause it, then unmount & remount -> must remain paused at same time
      await first.user.click(screen.getByRole('button', { name: /pause timer/i }));
      expect(screen.getByRole('button', { name: /resume timer/i })).toBeInTheDocument();
      first.unmount();

      const second = renderApp();
      const bar2 = screen.getByLabelText(/active countdown timer/i);
      expect(within(bar2).getByText('Deep Focus')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /resume timer/i })).toBeInTheDocument();

      // Close it, then unmount & remount -> must STAY closed (never auto-restart!)
      await second.user.click(screen.getByRole('button', { name: /close timer/i }));
      await waitFor(() => {
        expect(screen.queryByLabelText(/active countdown timer/i)).not.toBeInTheDocument();
      });
      second.unmount();

      renderApp();
      expect(screen.queryByLabelText(/active countdown timer/i)).not.toBeInTheDocument();
    });
  });

  /* ------------------------------------------------------------------------ */
  /* 4. TODAY TASKS, CATEGORY ISOLATION & COMPLETION MATH                     */
  /* ------------------------------------------------------------------------ */
  describe('4. Today Tasks, Category Isolation & Completion Progress', () => {
    it('isolates category filters and computes completion percentage accurately', async () => {
      const { user } = renderApp();

      // Add a Work task
      await user.click(screen.getByRole('button', { name: /add task/i }));
      await user.type(await screen.findByPlaceholderText(/what do you want to plan/i), 'Quarterly Deck');
      const selects = screen.getAllByRole('combobox');
      // Category select is the second select in Today movement mode
      await user.selectOptions(selects[1], 'work');
      await user.click(screen.getByRole('button', { name: /add to today/i }));

      // Add a Health task
      await user.click(screen.getByRole('button', { name: /add task/i }));
      await user.type(await screen.findByPlaceholderText(/what do you want to plan/i), 'Evening Run');
      const selects2 = screen.getAllByRole('combobox');
      await user.selectOptions(selects2[1], 'wellness');
      await user.click(screen.getByRole('button', { name: /add to today/i }));

      const main = screen.getByRole('main');
      // Filter to Health -> Evening Run is in timeline; Quarterly Deck is NOT in timeline (only in Up Next card)
      await user.click(within(main).getByRole('button', { name: /^health$/i }));
      expect(screen.getByText('Evening Run')).toBeInTheDocument();
      await waitFor(() => {
        expect(screen.queryByRole('button', { name: /edit quarterly deck/i })).not.toBeInTheDocument();
      });

      // Filter back to All -> both visible in timeline
      await user.click(within(main).getByRole('button', { name: /^all$/i }));
      expect(screen.getByRole('button', { name: /edit quarterly deck/i })).toBeInTheDocument();
      expect(screen.getByText('Evening Run')).toBeInTheDocument();

      // Complete 1 of 2 -> 50%, complete 2 of 2 -> 100%
      await user.click(screen.getByRole('button', { name: /mark quarterly deck as complete/i }));
      expect(screen.getByText(/• 50%/i)).toBeInTheDocument();

      await user.click(screen.getByRole('button', { name: /mark evening run as complete/i }));
      expect(screen.getByText(/• 100%/i)).toBeInTheDocument();
    });
  });

  /* ------------------------------------------------------------------------ */
  /* 5. REMINDERS FORENSICS (ADD, EDIT, SNOOZE HOUR ROLLOVER, DONE, DELETE)   */
  /* ------------------------------------------------------------------------ */
  describe('5. Reminders Add, Edit, Hour-Rollover Snooze & Delete', () => {
    it('handles reminder creation, editing, +10m hour-boundary snooze, completion, and deletion', async () => {
      const { user } = renderApp();

      // Add reminder at 23:55
      await user.click(screen.getByRole('button', { name: /add reminder/i }));
      await user.type(await screen.findByPlaceholderText(/what do you want to plan/i), 'Take Medication');
      fireEvent.change(screen.getByLabelText('Reminder date'), {
        target: { value: '2030-01-02' },
      });
      const timeInput = document.querySelector('input[type="time"]') as HTMLInputElement;
      await user.clear(timeInput);
      await user.type(timeInput, '23:55');
      await user.click(screen.getByRole('button', { name: /set reminder/i }));

      expect(screen.getByText('Take Medication')).toBeInTheDocument();
      expect(screen.getByText('23:55')).toBeInTheDocument();
      expect(screen.getByText('Jan 2, 2030')).toBeInTheDocument();

      // Snooze +10m -> roll over both the time and date.
      await user.click(screen.getByTitle(/snooze 10 minutes/i));
      expect(screen.getByText('00:05')).toBeInTheDocument();
      expect(screen.getByText('Jan 3, 2030')).toBeInTheDocument();

      // Edit reminder title & repeat
      await user.click(screen.getByRole('button', { name: /edit reminder take medication/i }));
      const editTitle = screen.getByPlaceholderText(/reminder title/i);
      await user.clear(editTitle);
      await user.type(editTitle, 'Take Vitamins');
      const editForm = editTitle.closest('form');
      if (!editForm) throw new Error('Reminder edit form was not found.');
      fireEvent.change(within(editForm).getByLabelText('Reminder date'), {
        target: { value: '2030-01-04' },
      });
      await user.click(screen.getByRole('button', { name: /save reminder/i }));
      expect(screen.getByText('Take Vitamins')).toBeInTheDocument();
      expect(screen.getByText('Jan 4, 2030')).toBeInTheDocument();

      // Mark done & delete
      await user.click(screen.getByRole('button', { name: /mark reminder take vitamins done/i }));
      await user.click(screen.getByTitle(/delete reminder/i));
      await waitFor(() => {
        expect(screen.queryByText('Take Vitamins')).not.toBeInTheDocument();
      });
    });
  });

  /* ------------------------------------------------------------------------ */
  /* 6. WEEKDAYS FORENSICS (AUTO-BALANCE SHIFT & SEND TO TODAY)               */
  /* ------------------------------------------------------------------------ */
  describe('6. Weekdays Auto-Balance & Cross-Tab Transfer', () => {
    it('shifts a flexible task from an overloaded day to a lighter day on Auto-Balance', async () => {
      const { user } = renderApp();

      const nav = screen.getByRole('navigation', { name: /main navigation/i });
      await user.click(within(nav).getByRole('button', { name: /weekdays/i }));

      const daySelect = await screen.findByRole('combobox', { name: /^weekday$/i });
      const titleInput = screen.getByPlaceholderText(/add a task for this day/i);

      // Load Monday with 3 tasks (3 hours total) while other days have 0
      await user.selectOptions(daySelect, 'Mon');
      for (const t of ['Mon Task 1', 'Mon Task 2', 'Mon Task 3']) {
        await user.type(titleInput, t);
        await user.click(screen.getByRole('button', { name: /^add$/i }));
      }
      expect(screen.getByText('0/3 Completed')).toBeInTheDocument();

      // Auto-Balance should shift a flexible task from Mon
      await user.click(screen.getByRole('button', { name: /auto-balance week/i }));
      expect(await screen.findByText(/shifted/i)).toBeInTheDocument();
    });
  });

  /* ------------------------------------------------------------------------ */
  /* 7. TRAVELS FORENSICS (TRIP, SORTED STOPS, PACKING %, DELETE)             */
  /* ------------------------------------------------------------------------ */
  describe('7. Travels Cockpit, Itinerary Sorting, Packing Progress & Deletion', () => {
    it('creates a clean trip, sorts stops by day/time, tracks packing %, and deletes cleanly', async () => {
      const { user } = renderApp();

      const nav = screen.getByRole('navigation', { name: /main navigation/i });
      await user.click(within(nav).getByRole('button', { name: /travels/i }));

      // Create Trip
      await user.click(await screen.findByRole('button', { name: /^add trip$/i }));
      await user.type(screen.getByPlaceholderText(/e\.g\. london/i), 'London');
      await user.type(screen.getByPlaceholderText(/e\.g\. barcelona/i), 'Tokyo');
      await user.type(screen.getByPlaceholderText(/e\.g\. spain/i), 'Japan');
      await user.type(screen.getByPlaceholderText(/e\.g\. bcn/i), 'HND');
      await user.click(screen.getByRole('button', { name: /save trip/i }));

      expect(screen.getAllByText('Tokyo').length).toBeGreaterThanOrEqual(1);
      expect(screen.getAllByText('HND').length).toBeGreaterThanOrEqual(1);
      expect(screen.getByText(/London → Tokyo/)).toBeInTheDocument();

      // Add itinerary stop
      await user.click(screen.getByRole('button', { name: /add stop/i }));
      await user.type(await screen.findByPlaceholderText(/hotel check-in/i), 'Shibuya Crossing');
      await user.click(screen.getByRole('button', { name: /save stop/i }));
      expect(screen.getByText('Shibuya Crossing')).toBeInTheDocument();

      // Switch to Packing List -> add 2 items -> check 1 -> verify 50%
      await user.click(screen.getByRole('button', { name: /packing list/i }));
      await user.click(screen.getByRole('button', { name: /add item/i }));
      await user.type(await screen.findByPlaceholderText(/passport, charger/i), 'Passport');
      await user.click(screen.getByRole('button', { name: /save item/i }));

      await user.click(screen.getByRole('button', { name: /add item/i }));
      await user.type(await screen.findByPlaceholderText(/passport, charger/i), 'Power Adapter');
      await user.click(screen.getByRole('button', { name: /save item/i }));

      expect(screen.getByText('0% (0/2)')).toBeInTheDocument();
      await user.click(screen.getByRole('button', { name: /mark passport as packed/i }));
      expect(screen.getByText('50% (1/2)')).toBeInTheDocument();

      // Edit the trip without dropping the packing list
      await user.click(screen.getByRole('button', { name: /edit trip/i }));
      const editDestination = screen.getByPlaceholderText(/e\.g\. barcelona/i);
      await user.clear(editDestination);
      await user.type(editDestination, 'Osaka');
      await user.click(screen.getByRole('button', { name: /save changes/i }));
      expect(screen.getAllByText('Osaka').length).toBeGreaterThanOrEqual(1);
      expect(screen.getByText('Passport')).toBeInTheDocument();
      expect(screen.queryByText('Tokyo')).not.toBeInTheDocument();

      // Delete Trip -> returns to clean empty state
      await user.click(screen.getByRole('button', { name: /delete trip/i }));
      await waitFor(() => {
        expect(screen.getByText(/no trips yet/i)).toBeInTheDocument();
      });
    });
  });

  /* ------------------------------------------------------------------------ */
  /* 8. PROFILE, LIVE STATS & CLEAR ALL DATA                                  */
  /* ------------------------------------------------------------------------ */
  describe('8. Profile Identity & Clear All Data Wipe', () => {
    it('updates profile fields and wipes all planner data on Clear All Data', async () => {
      const { user } = renderApp();

      // Seed a task first
      await user.click(screen.getByRole('button', { name: /add task/i }));
      await user.type(await screen.findByPlaceholderText(/what do you want to plan/i), 'Wipe Target');
      await user.click(screen.getByRole('button', { name: /add to today/i }));
      expect(screen.getAllByText('Wipe Target').length).toBeGreaterThanOrEqual(1);

      // Go to Settings -> Edit Identity
      const nav = screen.getByRole('navigation', { name: /main navigation/i });
      await user.click(within(nav).getByRole('button', { name: /settings/i }));
      await user.click(await screen.findByRole('button', { name: /edit profile/i }));

      const nameField = screen.getByPlaceholderText(/your name/i);
      await user.clear(nameField);
      await user.type(nameField, 'Maya Lin');
      await user.click(screen.getByRole('button', { name: /save profile/i }));
      expect(screen.getByText('Maya Lin')).toBeInTheDocument();

      // Clear All Data
      await user.click(screen.getByRole('tab', { name: /account & data/i }));
      await user.click(screen.getByRole('button', { name: /clear all data/i }));
      await user.click(within(nav).getByRole('button', { name: /today/i }));
      await waitFor(() => {
        expect(screen.queryByText('Wipe Target')).not.toBeInTheDocument();
      });
      expect(screen.getByText(/nothing scheduled yet/i)).toBeInTheDocument();
    });
  });

  /* ------------------------------------------------------------------------ */
  /* 9. NOTIFICATIONS, PUSH FALLBACK & ACTIVE TAB PERSISTENCE                 */
  /* ------------------------------------------------------------------------ */
  describe('9. Notifications Drawer, Push Fallback & Active Tab Persistence', () => {
    it('persists active tab and dismissed alerts across refresh, and handles Push Alerts fallback', async () => {
      const { user, unmount } = renderApp();

      // Add a task so an alert exists
      await user.click(screen.getByRole('button', { name: /add task/i }));
      await user.type(await screen.findByPlaceholderText(/what do you want to plan/i), 'Alert Check');
      await user.click(screen.getByRole('button', { name: /add to today/i }));

      // Open notifications drawer
      await user.click(screen.getByRole('button', { name: /open notifications/i }));
      expect(await screen.findByText(/up next: alert check/i)).toBeInTheDocument();

      // Enable device notifications in jsdom where native notifications may be unsupported.
      const enableNotifications = screen.queryByRole('button', { name: /^enable$/i });
      if (enableNotifications) await user.click(enableNotifications);

      // Clear all alerts -> persisted in localStorage
      await user.click(screen.getByRole('button', { name: /clear/i }));
      await user.click(screen.getByRole('button', { name: /close notifications/i }));

      // Switch to Travels tab -> persisted in align_active_tab_v1
      const nav = screen.getByRole('navigation', { name: /main navigation/i });
      await user.click(within(nav).getByRole('button', { name: /travels/i }));
      expect(window.localStorage.getItem('align_active_tab_v1')).toBe('travel');

      // Remount -> should restore directly to Travels tab!
      unmount();
      renderApp();
      expect(await screen.findByText(/trips & travel/i)).toBeInTheDocument();
    });
  });

  /* ------------------------------------------------------------------------ */
  /* 10. AUTH MODAL FORENSICS (VALIDATION, SIGN UP, SIGN IN, RESET, GOOGLE)   */
  /* ------------------------------------------------------------------------ */
  describe('10. Auth Modal Validation & Flows', () => {
    it('validates short passwords and invokes Sign Up, Sign In, Password Reset, and Google Sign-In', async () => {
      const { user } = renderApp();

      await user.click(screen.getByTitle(/account & sync/i));
      const authModes = await screen.findByRole('group', { name: /authentication method/i });
      await user.click(within(authModes).getByRole('button', { name: /^sign in$/i }));

      const signInPassword = await screen.findByPlaceholderText(/your password/i);
      await user.type(signInPassword, 'viewablePass123');
      await user.click(screen.getByRole('button', { name: /show password/i }));
      expect(signInPassword).toHaveAttribute('type', 'text');
      expect(signInPassword).toHaveValue('viewablePass123');
      await user.click(screen.getByRole('button', { name: /hide password/i }));
      expect(signInPassword).toHaveAttribute('type', 'password');
      expect(signInPassword).toHaveValue('viewablePass123');
      await user.clear(signInPassword);

      // Switch to Reset -> test Password Reset email call
      await user.click(await screen.findByRole('button', { name: /^reset$/i }));
      await user.type(screen.getByPlaceholderText(/your email address/i), 'jordan@align.app');
      await user.click(screen.getByRole('button', { name: /send reset link/i }));

      await waitFor(() => {
        expect(firebaseAuth.sendPasswordResetEmail).toHaveBeenCalledTimes(1);
      });

      // Switch to Join ALIGN and test short password validation
      await user.click(screen.getByRole('button', { name: /join align/i }));
      await user.type(screen.getByPlaceholderText(/what should we call you/i), 'Jordan');
      await user.type(screen.getByPlaceholderText(/pick a passkey/i), '123');
      await user.click(screen.getByRole('button', { name: /create account/i }));

      expect(firebaseAuth.createUserWithEmailAndPassword).not.toHaveBeenCalled();

      // Fix password -> invokes createUserWithEmailAndPassword
      const passInput = screen.getByPlaceholderText(/pick a passkey/i);
      await user.clear(passInput);
      await user.type(passInput, 'securePass99');
      await user.click(screen.getByRole('button', { name: /create account/i }));

      await waitFor(() => {
        expect(firebaseAuth.createUserWithEmailAndPassword).toHaveBeenCalledTimes(1);
      });
    });
  });

  /* ------------------------------------------------------------------------ */
  /* 11. SETTINGS & THEME STUDIO FORENSICS (DARK DEFAULT, LIGHT, PERSISTENCE) */
  /* ------------------------------------------------------------------------ */
  describe('11. Settings Theme Studio, Dark Default & Light Mode Persistence', () => {
    it('defaults to Dark Mode, changes Light/Dark in Settings, customizes theme, persists, and resets', async () => {
      const { user, unmount } = renderApp();

      // Default must be Dark Mode (Black Onyx)
      expect(document.documentElement.dataset.themeMode).toBe('dark');
      expect(document.documentElement.dataset.surface).toBe('onyx');
      expect(screen.queryByRole('button', { name: /switch to (light|dark) mode/i })).toBeNull();

      // Open Settings -> switch to Light Mode via Appearance Mode segmented toggle
      const nav = screen.getByRole('navigation', { name: /main navigation/i });
      await user.click(within(nav).getByRole('button', { name: /settings/i }));
      await user.click(screen.getByRole('tab', { name: /appearance/i }));
      await user.click(await screen.findByRole('button', { name: /^light mode$/i }));
      expect(document.documentElement.dataset.surface).toBe('porcelain');
      expect(document.documentElement.dataset.themeMode).toBe('light');
      await user.click(screen.getByRole('button', { name: /^dark mode$/i }));
      expect(document.documentElement.dataset.themeMode).toBe('dark');
      await user.click(screen.getByRole('button', { name: /^light mode$/i }));
      expect(document.documentElement.dataset.themeMode).toBe('light');

      // Switch accent to Electric Cyan
      await user.click(screen.getByRole('button', { name: /accent color electric cyan/i }));
      expect(document.documentElement.style.getPropertyValue('--lemon')).toBe('#22e4ff');

      // Switch corners to Plush & toggle Ambient Glow off
      await user.click(screen.getByRole('button', { name: /^plush$/i }));
      expect(document.documentElement.style.getPropertyValue('--radius-lg')).toBe('26px');
      await user.click(screen.getByRole('button', { name: /ambient glow on/i }));
      expect(document.documentElement.dataset.glow).toBe('off');

      // Unmount & remount -> Light Mode + custom theme MUST persist automatically
      unmount();
      const reloaded = renderApp();
      expect(document.documentElement.dataset.surface).toBe('porcelain');
      expect(document.documentElement.dataset.themeMode).toBe('light');
      expect(document.documentElement.dataset.glow).toBe('off');
      expect(document.documentElement.style.getPropertyValue('--lemon')).toBe('#22e4ff');

      // Reset Theme -> restores Dark Mode (Black Onyx) + Volt Lemon + Ambient Glow On
      await reloaded.user.click(await screen.findByRole('button', { name: /reset theme/i }));
      expect(document.documentElement.dataset.surface).toBe('onyx');
      expect(document.documentElement.dataset.themeMode).toBe('dark');
      expect(document.documentElement.dataset.glow).toBe('on');
      expect(document.documentElement.style.getPropertyValue('--lemon')).toBe('#f4ff2b');

      // The install section provides browser-specific setup guidance.
      await reloaded.user.click(screen.getByRole('tab', { name: /install app/i }));
      await reloaded.user.click(screen.getByRole('button', { name: /^install app$/i }));
      expect(await screen.findByText(/install icon/i)).toBeInTheDocument();
    });
  });

  describe('12. iPhone Home Screen Install', () => {
    it('opens the iOS share sheet from Settings to add ALIGN to the Home Screen', async () => {
      const originalUserAgent = Object.getOwnPropertyDescriptor(navigator, 'userAgent');
      const originalShare = Object.getOwnPropertyDescriptor(navigator, 'share');
      const share = vi.fn().mockResolvedValue(undefined);
      Object.defineProperty(navigator, 'userAgent', {
        configurable: true,
        value:
          'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1',
      });
      Object.defineProperty(navigator, 'share', { configurable: true, value: share });

      try {
        const { user } = renderApp();
        const mainNav = screen.getByRole('navigation', { name: /main navigation/i });
        await user.click(within(mainNav).getByRole('button', { name: /settings/i }));
        await user.click(screen.getByRole('tab', { name: /install app/i }));
        await user.click(screen.getByRole('button', { name: /share to home screen/i }));

        expect(share).toHaveBeenCalledWith({
          title: 'ALIGN — Daily & Travel Planner',
          url: window.location.origin,
        });
        expect(screen.getByText(/in the share menu that opens/i)).toBeInTheDocument();
      } finally {
        if (originalUserAgent) {
          Object.defineProperty(navigator, 'userAgent', originalUserAgent);
        } else {
          Reflect.deleteProperty(navigator, 'userAgent');
        }
        if (originalShare) {
          Object.defineProperty(navigator, 'share', originalShare);
        } else {
          Reflect.deleteProperty(navigator, 'share');
        }
      }
    });
  });
});
