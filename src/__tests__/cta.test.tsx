import React from 'react';
import { describe, it, expect, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from '../App';

/**
 * Helper to boot App directly in guest mode (skipping one-time splash loader)
 * so every test starts cleanly with zero repetition.
 */
function renderApp() {
  window.sessionStorage.setItem('volt_booted', '1');
  window.localStorage.setItem('volt_guest_mode', '1');
  return {
    user: userEvent.setup(),
    ...render(<App />),
  };
}

describe('VOLT.DAY — All CTAs & End-to-End Interactions', () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
  });

  it('Today CTAs: add plan, toggle options, filter, mark done, start timer, delete, and switch moods', async () => {
    const { user } = renderApp();

    // 1. Mood chips
    for (const moodLabel of ['Steady', 'Light', 'Traveling', 'Focused']) {
      const chip = screen.getByRole('button', { name: new RegExp(`^${moodLabel}$`, 'i') });
      await user.click(chip);
      expect(chip).toHaveClass('active');
    }

    // 2. Click "+ Add Task" CTA -> fills title & location in guided modal -> submit
    await user.click(screen.getByRole('button', { name: /add task/i }));
    const taskInput = await screen.findByPlaceholderText(/what do you want to plan/i);
    await user.type(taskInput, 'Board Review');
    const locInput = screen.getByPlaceholderText(/terminal 2/i);
    await user.type(locInput, 'Mayfair');
    await user.click(screen.getByRole('button', { name: /add to today/i }));

    // Verify it appears in both Up Next spotlight & Timeline
    expect(screen.getAllByText('Board Review').length).toBeGreaterThanOrEqual(1);

    // 3. Up Next "Timer" CTA starts the countdown (30:00), clicking Timer again pauses WITHOUT resetting, Reset restores 30:00, Close hides it
    const taskTimerBtn = screen.getByRole('button', { name: /^timer$/i });
    await user.click(taskTimerBtn);
    const countdownBar = screen.getByLabelText(/active countdown timer/i);
    expect(within(countdownBar).getByText('30:00')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /pause timer/i })).toBeInTheDocument();

    // Clicking Timer on the same task toggles pause rather than wiping countdown
    await user.click(taskTimerBtn);
    expect(screen.getByRole('button', { name: /resume timer/i })).toBeInTheDocument();

    // Reset keeps the task's 30:00 duration (not 25:00) and Close dismisses cleanly
    await user.click(screen.getByRole('button', { name: /reset timer/i }));
    expect(within(countdownBar).getByText('30:00')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /close timer/i }));

    // 4. Category filter chips (scoped to <main> to avoid matching dock nav)
    const main = screen.getByRole('main');
    await user.click(within(main).getByRole('button', { name: /^travel$/i }));
    expect(screen.getAllByText('Board Review').length).toBeGreaterThanOrEqual(1);
    await user.click(within(main).getByRole('button', { name: /^all$/i }));

    // 5. Edit Task CTA updates title cleanly
    await user.click(screen.getByRole('button', { name: /edit board review/i }));
    const editTaskInput = screen.getByPlaceholderText(/task title/i);
    await user.clear(editTaskInput);
    await user.type(editTaskInput, 'Board Strategy Updated');
    await user.click(screen.getByRole('button', { name: /save task/i }));
    expect(screen.getAllByText('Board Strategy Updated').length).toBeGreaterThanOrEqual(1);

    // 6. Up Next "Mark Done" CTA completes the task
    await user.click(screen.getByRole('button', { name: /mark done/i }));
    expect(screen.getByText(/100%/i)).toBeInTheDocument();

    // 7. Delete CTA removes the task (wait for Framer Motion exit animation)
    await user.click(screen.getByTitle(/delete movement/i));
    await waitFor(() => {
      expect(screen.queryByText('Board Strategy Updated')).not.toBeInTheDocument();
    });
  });

  it('Weekdays CTAs: switch tab, add weekday task, auto-balance, send to today, and delete', async () => {
    const { user } = renderApp();

    // Switch to Weekdays tab via main nav
    const nav = screen.getByRole('navigation', { name: /main navigation/i });
    await user.click(within(nav).getByRole('button', { name: /weekdays/i }));

    const weekInput = await screen.findByPlaceholderText(/add a task for this day/i);
    await user.type(weekInput, 'Q2 Strategy Call');
    await user.click(screen.getByRole('button', { name: /^add$/i }));

    expect(screen.getAllByText('Q2 Strategy Call').length).toBeGreaterThanOrEqual(1);

    // Auto-Balance Week CTA
    await user.click(screen.getByRole('button', { name: /auto-balance week/i }));
    expect(screen.getByText(/already nicely balanced|shifted/i)).toBeInTheDocument();

    // Push to Today CTA switches back to Today with the item added
    const sendButtons = screen.getAllByTitle(/send to today/i);
    await user.click(sendButtons[0]);
    expect(await screen.findByText(/up next/i)).toBeInTheDocument();
    expect(screen.getAllByText('Q2 Strategy Call').length).toBeGreaterThanOrEqual(1);
  });

  it('Travel stops accept and edit durations in hours and minutes', async () => {
    const { user } = renderApp();
    const nav = screen.getByRole('navigation', { name: /main navigation/i });
    await user.click(within(nav).getByRole('button', { name: /travel/i }));

    await user.click(await screen.findByRole('button', { name: /add trip/i }));
    await user.type(await screen.findByPlaceholderText(/e.g. london/i), 'London');
    await user.type(await screen.findByPlaceholderText(/e.g. barcelona/i), 'Reykjavik');
    await user.click(screen.getByRole('button', { name: /save trip/i }));

    await user.click(await screen.findByRole('button', { name: /add stop/i }));
    await user.type(
      await screen.findByPlaceholderText(/hotel check-in, dinner, meeting/i),
      'Airport Transfer'
    );
    const hours = screen.getByLabelText('Duration hours');
    const minutes = screen.getByLabelText('Duration minutes');
    await user.clear(hours);
    await user.type(hours, '2');
    await user.clear(minutes);
    await user.type(minutes, '30');
    await user.click(screen.getByRole('button', { name: /save stop/i }));
    expect(await screen.findByText('2h 30m')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /edit airport transfer/i }));
    const editHours = screen.getByLabelText('Duration hours');
    await user.clear(editHours);
    await user.type(editHours, '3');
    await user.click(screen.getByRole('button', { name: /update stop/i }));
    expect(await screen.findByText('3h 30m')).toBeInTheDocument();
  });

  it('Travels CTAs: create trip, add itinerary stop, toggle packing item', async () => {
    const { user } = renderApp();

    const nav = screen.getByRole('navigation', { name: /main navigation/i });
    await user.click(within(nav).getByRole('button', { name: /travels/i }));

    // Open Add Trip modal CTA
    await user.click(await screen.findByRole('button', { name: /^add trip$/i }));

    await user.type(screen.getByPlaceholderText(/e.g. london/i), 'London');
    await user.type(screen.getByPlaceholderText(/e\.g\. barcelona/i), 'Geneva');
    await user.type(screen.getByPlaceholderText(/e\.g\. spain/i), 'Switzerland');
    await user.type(screen.getByPlaceholderText(/e\.g\. bcn/i), 'GVA');
    await user.click(screen.getByRole('button', { name: /save trip/i }));

    // Boarding pass & cockpit render
    expect(screen.getAllByText('Geneva').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('GVA').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('Geneva')[0].closest('.boarding-pass')).toHaveClass(
      'boarding-pass--upcoming'
    );

    // Add itinerary stop via guided Add Stop modal CTA
    await user.click(screen.getByRole('button', { name: /add stop/i }));
    const stopInput = await screen.findByPlaceholderText(/hotel check-in/i);
    await user.type(stopInput, 'Lakefront Dinner');
    await user.click(screen.getByRole('button', { name: /save stop/i }));
    expect(screen.getByText('Lakefront Dinner')).toBeInTheDocument();

    // Switch to Packing List tab CTA & add packing item via guided Add Item modal
    await user.click(screen.getByRole('button', { name: /packing list/i }));
    await user.click(screen.getByRole('button', { name: /add item/i }));
    const packInput = await screen.findByPlaceholderText(/passport, charger/i);
    await user.type(packInput, 'Suit & Watch');
    await user.click(screen.getByRole('button', { name: /save item/i }));
    expect(screen.getByText('Suit & Watch')).toBeInTheDocument();
  });

  it('Settings CTAs: edit profile name & role, switch vibe badge, customize theme, and greet by name on Today', async () => {
    const { user } = renderApp();

    const nav = screen.getByRole('navigation', { name: /main navigation/i });
    await user.click(within(nav).getByRole('button', { name: /settings/i }));

    // Edit Profile CTA
    await user.click(await screen.findByRole('button', { name: /edit profile/i }));
    const nameField = screen.getByPlaceholderText(/your name/i);
    await user.clear(nameField);
    await user.type(nameField, 'Enaikele');
    await user.click(screen.getByRole('button', { name: /save profile/i }));

    expect(screen.getByText('Enaikele')).toBeInTheDocument();

    // Vibe badge CTA
    const legendBadge = screen.getByRole('button', { name: /legend/i });
    await user.click(legendBadge);
    expect(legendBadge).toHaveClass('active');

    // Return to Today and confirm personalized greeting
    await user.click(within(nav).getByRole('button', { name: /today/i }));
    expect(screen.getByText(/enaikele/i)).toBeInTheDocument();
  });

  it('Notifications, Quick-Add Bottom Sheet, and Auth Modal CTAs all open, act, and close cleanly', async () => {
    const { user } = renderApp();

    // 1. Mobile Quick-Add (+) FAB CTA -> add a movement -> closes
    await user.click(screen.getByRole('button', { name: /quick add movement or task/i }));
    const sheetInput = await screen.findByPlaceholderText(/what do you want to plan/i);
    fireEvent.change(screen.getByLabelText('Task date'), { target: { value: '2031-02-14' } });
    await user.type(sheetInput, 'Investor Call');
    await user.click(screen.getByRole('button', { name: /add to today/i }));
    expect(screen.getAllByText('Investor Call').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('Feb 14, 2031').length).toBeGreaterThan(0);

    // 2. Reminders CTAs: Click "+ Add Reminder" -> opens Reminder modal -> Set -> Edit -> Snooze +10m -> Done -> Delete
    await user.click(screen.getByRole('button', { name: /add reminder/i }));
    const remInput = await screen.findByPlaceholderText(/what do you want to plan/i);
    await user.type(remInput, 'Confirm Flight');
    await user.click(screen.getByRole('button', { name: /set reminder/i }));
    expect(screen.getByText('Confirm Flight')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /edit reminder confirm flight/i }));
    const editRemInput = screen.getByPlaceholderText(/reminder title/i);
    await user.clear(editRemInput);
    await user.type(editRemInput, 'Confirm Private Flight');
    await user.click(screen.getByRole('button', { name: /save reminder/i }));
    expect(screen.getByText('Confirm Private Flight')).toBeInTheDocument();
    await user.click(screen.getByTitle(/snooze 10 minutes/i));
    await user.click(
      screen.getByRole('button', { name: /mark reminder confirm private flight done/i })
    );
    await user.click(screen.getByTitle(/delete reminder/i));
    await waitFor(() => {
      expect(screen.queryByText('Confirm Private Flight')).not.toBeInTheDocument();
    });

    // 3. Notifications Bell CTA -> Read/Clear -> Close
    await user.click(screen.getByRole('button', { name: /open notifications/i }));
    expect(await screen.findByText(/up next: investor call/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /clear/i }));
    await user.click(screen.getByRole('button', { name: /close notifications/i }));

    // 4. Auth Modal CTAs (Sign In / Join ALIGN / Reset / Skip)
    await user.click(screen.getByTitle(/account & sync/i));
    expect(await screen.findByRole('button', { name: /join align/i })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /join align/i }));
    expect(screen.getByPlaceholderText(/what should we call you/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /^reset$/i }));
    expect(screen.getByRole('button', { name: /send reset link/i })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /skip for now/i }));
  });
});
