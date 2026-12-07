export type MovementCategory = 'work' | 'transit' | 'wellness' | 'errand' | 'social';

export type TransitMode = 'walk' | 'car' | 'train' | 'flight' | 'bike' | 'remote';

export type EnergyMood = 'charged' | 'steady' | 'low' | 'wanderlust';

export type DayKey = 'Mon' | 'Tue' | 'Wed' | 'Thu' | 'Fri' | 'Sat' | 'Sun';

export interface DailyMovement {
  id: string;
  title: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:MM 24h
  durationMin: number;
  category: MovementCategory;
  location?: string;
  transitMode?: TransitMode;
  notes?: string;
  completed: boolean;
  priority: 'high' | 'normal';
}

export interface WeekdayItem {
  id: string;
  day: DayKey;
  title: string;
  time?: string;
  category: MovementCategory;
  completed: boolean;
  flexible: boolean;
  durationMin: number;
}

export interface PackingItem {
  id: string;
  label: string;
  category: 'essentials' | 'tech' | 'wear' | 'docs';
  packed: boolean;
}

export interface ItineraryStop {
  id: string;
  dayNumber: number;
  time: string;
  durationMin?: number;
  title: string;
  location: string;
  type: 'flight' | 'stay' | 'activity' | 'dining' | 'transit';
  done: boolean;
}

export interface Trip {
  id: string;
  origin?: string;
  destination: string;
  country: string;
  originCode: string;
  destCode: string;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  status: 'upcoming' | 'packing' | 'active' | 'completed';
  transportLabel: string; // e.g., "BA 074 • Gate B12"
  stayLabel: string; // e.g., "Ace Hotel Shoreditch"
  confirmationCode: string;
  notes: string;
  packing: PackingItem[];
  itinerary: ItineraryStop[];
}

export interface Reminder {
  id: string;
  title: string;
  time: string; // HH:MM
  date: string; // YYYY-MM-DD
  repeat: 'none' | 'daily' | 'weekdays';
  completed: boolean;
  fired?: boolean;
}

export interface ExecutiveProfile {
  name: string;
  role: string;
  homeHub: string;
  motto: string;
  vibe: string;
}

export type ActiveTab = 'today' | 'week' | 'travel' | 'settings';
