import { Platform } from 'react-native';
import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { getAttendanceByDateRange } from './database';

/**
 * Common service for exporting attendance data to CSV
 * (Optimized for Excel and Google Sheets)
 */
export async function exportAttendanceToCSV(startDate: string, endDate: string, section?: string) {
  try {
    const res = await getAttendanceByDateRange(startDate, endDate, section);
    if (!res.data) throw new Error(res.error?.message || 'Failed to fetch data');

    const { students, records } = res.data;

    // Helper to escape CSV values
    const esc = (val: string | number | null | undefined): string => {
      const str = String(val || '');
      if (str.includes(',') || str.includes('"') || str.includes('\n')) {
        return `"${str.replace(/"/g, '""')}"`;
      }
      return str;
    };

    // CSV Headers
    const headers = [
      'Reg Number', 'Name', 'Section', 'Department', 'Year', 'Hostel Status',
      'Date', 'Period', 'Status', 'Reason/Venue', 'Location Verified'
    ];

    const rows: string[] = [headers.join(',')];

    if (records.length === 0) {
      // Export empty list of registered students even if no records found
      for (const s of students) {
        rows.push([
          esc(s.reg_number), esc(s.name), esc(s.section), esc(s.department),
          esc(s.year), esc(s.hostel_status),
          '', '', '', '', ''
        ].join(','));
      }
    } else {
      for (const r of records) {
        const s = students.find((st) => st.id === r.student_id);
        if (!s) continue;
        rows.push([
          esc(s.reg_number), esc(s.name), esc(s.section), esc(s.department),
          esc(s.year), esc(s.hostel_status),
          esc(r.date), String(r.period), esc(r.status), 
          esc(r.reason || r.venue || ''),
          r.location_verified ? 'Yes' : 'No'
        ].join(','));
      }
    }

    // Add UTF-8 BOM for Excel compatibility
    const BOM = '\uFEFF';
    const csvContent = BOM + rows.join('\n');
    const fileName = `Attendance_${section ? `Sec${section}_` : ''}${startDate}_to_${endDate}.csv`;

    // ─── WEB DOWNLOAD SUPPORT ───
    if (Platform.OS === 'web') {
      const encodedUri = encodeURI('data:text/csv;charset=utf-8,' + csvContent);
      const link = document.createElement('a');
      link.setAttribute('href', encodedUri);
      link.setAttribute('download', fileName);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      return { success: true };
    }

    // ─── NATIVE NATIVE SUPPORT (iOS/Android) ───
    const fileUri = FileSystem.documentDirectory + fileName;
    await FileSystem.writeAsStringAsync(fileUri, csvContent, { encoding: FileSystem.EncodingType.UTF8 });

    const canShare = await Sharing.isAvailableAsync();
    if (canShare) {
      await Sharing.shareAsync(fileUri, {
        mimeType: 'text/csv',
        dialogTitle: 'Export Attendance Report',
        UTI: 'public.comma-separated-values-text',
      });
      return { success: true };
    } else {
      return { success: false, message: `Saved to:\n${fileUri}` };
    }
  } catch (e: any) {
    return { success: false, message: e.message };
  }
}
