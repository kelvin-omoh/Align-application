import { DailyMovement, DayKey, Trip, WeekdayItem } from '../types';

export const DAYS_ORDER: DayKey[] = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export const DAY_FULL_NAMES: Record<DayKey, string> = {
  Mon: 'Monday',
  Tue: 'Tuesday',
  Wed: 'Wednesday',
  Thu: 'Thursday',
  Fri: 'Friday',
  Sat: 'Saturday',
  Sun: 'Sunday',
};

export const INITIAL_MOVEMENTS: DailyMovement[] = [];

export const INITIAL_WEEK_ITEMS: WeekdayItem[] = [];

export const INITIAL_TRIPS: Trip[] = [];
