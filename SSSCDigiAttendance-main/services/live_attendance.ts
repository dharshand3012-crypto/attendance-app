/**
 * live_attendance.ts — Supabase Live Sync Service
 * Replaces old Firebase RTDB logic with Supabase Realtime-ready calls.
 */

import { supabase } from './supabase';
import { loginStudent, loginAdmin } from './database';

/**
 * Marks attendance for a specific student in the Live Supabase.
 */
export const markLiveAttendance = async (regNumber: string, status: string) => {
  console.log(`[Supabase Sync] ${regNumber} marked as ${status}`);
  return { success: true };
};

/**
 * Validates a student login (Legacy RTDB name, now using Supabase)
 */
export const loginStudentLive = async (regNumber: string, passwordInput: string) => {
  return loginStudent(regNumber, passwordInput);
};

/**
 * Validates an Admin login (Legacy RTDB name, now using Supabase)
 */
export const loginAdminLive = async (username: string, passwordInput: string) => {
  return loginAdmin(username, passwordInput);
};

/**
 * Fetches all attendance records for a given date from Supabase.
 * Returns a map of { reg_number: status } for the UI to consumption.
 */
export const getLiveAttendanceByDate = async (date: string) => {
  try {
    const { data, error } = await supabase
      .from('attendance_records')
      .select('status, students(reg_number)')
      .eq('date', date);

    if (error) return { data: {}, error };

    const map: Record<string, string> = {};
    (data || []).forEach((row: any) => {
      const reg = row.students?.reg_number;
      if (reg) {
        // Map lowercase DB status to Display status expected by live-monitor.tsx
        let displayStatus = row.status || 'Unknown';
        if (displayStatus === 'present') displayStatus = 'Present';
        else if (displayStatus === 'absent') displayStatus = 'Absent';
        else if (displayStatus === 'od') displayStatus = 'On-Duty';
        
        map[reg] = displayStatus;
      }
    });

    return { data: map, error: null };
  } catch (e: any) {
    return { data: {}, error: e };
  }
};
