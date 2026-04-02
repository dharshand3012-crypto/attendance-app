export const DEPARTMENTS = [
  'CSE',
  'Cybersecurity',
  'AI/ML',
  'ECE',
  'Mechanical',
  'IT',
  'AIDS',
  'Civil',
  'EEE',
];

export const YEARS = [
  'First Year',
  'Second Year',
  'Third Year',
  'Fourth Year',
];

export const SECTIONS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L', 'M'];

export const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

export const PERIODS = [
  { id: 1, name: '1st Hour', start: '08:30', end: '09:20', label: '8:30 - 9:20 AM' },
  { id: 2, name: '2nd Hour', start: '09:20', end: '10:10', label: '9:20 - 10:10 AM' },
  { id: 3, name: '3rd Hour', start: '10:25', end: '11:15', label: '10:25 - 11:15 AM' },
  { id: 4, name: '4th Hour', start: '11:15', end: '12:05', label: '11:15 - 12:05 PM' },
  { id: 5, name: '5th Hour', start: '12:05', end: '12:55', label: '12:05 - 12:55 PM' },
  { id: 6, name: '6th Hour', start: '13:40', end: '14:30', label: '1:40 - 2:30 PM' },
  { id: 7, name: '7th Hour', start: '14:40', end: '15:30', label: '2:40 - 3:30 PM' },
  { id: 8, name: '8th Hour', start: '15:30', end: '16:30', label: '3:30 - 4:30 PM' },
];

// Sree Sakthi Engineering College, Karamadai, Coimbatore - 641104
export const COLLEGE_LOCATION = {
  latitude: 11.22148,
  longitude: 76.94711,
  radius: 300, // meters — geofence radius for SSEC campus
  name: 'Sree Sakthi Engineering College, Karamadai, Coimbatore-641104',
};

export const SECTION_COLORS: Record<string, string> = {
  A: '#3B82F6',
  B: '#8B5CF6',
  C: '#EC4899',
  D: '#EF4444',
  E: '#F59E0B',
  F: '#10B981',
  G: '#06B6D4',
  H: '#6366F1',
  I: '#F97316',
  J: '#84CC16',
  K: '#14B8A6',
  L: '#E11D48',
  M: '#7C3AED',
};

export const APP_NAME = 'SSEC Attendora';
export const COLLEGE_NAME = 'Sree Sakthi Engineering College';
export const SESSION_KEY = 'ssec_attendora_session';

export function getCurrentPeriod(): number | null {
  const now = new Date();
  const hours = now.getHours();
  const minutes = now.getMinutes();
  const totalMinutes = hours * 60 + minutes;

  for (const period of PERIODS) {
    const [startH, startM] = period.start.split(':').map(Number);
    const [endH, endM] = period.end.split(':').map(Number);
    const startTotal = startH * 60 + startM;
    const endTotal = endH * 60 + endM;
    if (totalMinutes >= startTotal && totalMinutes <= endTotal) {
      return period.id;
    }
  }
  return null;
}

export function isPeriodGraceOver(periodId: number, graceMinutes: number = 3): boolean {
  const period = PERIODS.find(p => p.id === periodId);
  if (!period) return false;

  const now = new Date();
  const hours = now.getHours();
  const minutes = now.getMinutes();
  const totalMinutes = hours * 60 + minutes;

  const [startH, startM] = period.start.split(':').map(Number);
  const startTotal = startH * 60 + startM;

  return totalMinutes > (startTotal + graceMinutes);
}

export function getTodayDay(): string {
  const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  return days[new Date().getDay()];
}

export function getTodayDate(): string {
  return new Date().toISOString().split('T')[0];
}
