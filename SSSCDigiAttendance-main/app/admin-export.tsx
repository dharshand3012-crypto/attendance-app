import React, { useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView, Pressable, ActivityIndicator,
  TextInput, Platform,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Colors, Typography, Spacing, Radius, Shadow } from '@/constants/theme';
import { SECTIONS } from '@/constants/config';
import { getAttendanceByDateRange } from '@/services/database';
import { exportAttendanceToCSV } from '@/services/exportService';
import { useAlert } from '@/template';

type ScopeType = 'college-wide' | 'section';

export default function AdminExportScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { showAlert } = useAlert();

  const [scope, setScope] = useState<ScopeType>('college-wide');
  const [selectedSection, setSelectedSection] = useState('A');
  const [startDate, setStartDate] = useState(() => {
    const d = new Date();
    d.setDate(1);
    return d.toISOString().split('T')[0];
  });
  const [endDate, setEndDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [exporting, setExporting] = useState(false);
  const [preview, setPreview] = useState<{ rows: number; students: number } | null>(null);

  function validateDates(): boolean {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(startDate) || !/^\d{4}-\d{2}-\d{2}$/.test(endDate)) {
      showAlert('Invalid Date', 'Dates must be in YYYY-MM-DD format');
      return false;
    }
    if (startDate > endDate) {
      showAlert('Invalid Range', 'Start date must be before end date');
      return false;
    }
    return true;
  }

  async function handlePreview() {
    if (!validateDates()) return;
    setExporting(true);
    const section = scope === 'section' ? selectedSection : undefined;
    const res = await getAttendanceByDateRange(startDate, endDate, section);
    setExporting(false);
    if (!res.data) {
      showAlert('Error', 'Could not load data');
      return;
    }
    setPreview({ rows: res.data.records.length, students: res.data.students.length });
  }

  async function handleExport() {
    if (!validateDates()) return;
    setExporting(true);
    const section = scope === 'section' ? selectedSection : undefined;
    const res = await exportAttendanceToCSV(startDate, endDate, section);
    setExporting(false);

    if (!res.success) {
      showAlert('Export Failed', res.message || 'Could not export attendance data');
    }
  }

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {/* Header */}
      <View style={styles.header}>
        <Pressable 
          onPress={() => router.canGoBack() ? router.back() : router.replace('/admin-dashboard')} 
          hitSlop={{ top: 20, bottom: 20, left: 20, right: 20 }}
          style={{ padding: 4 }}
        >
          <MaterialIcons name="arrow-back" size={24} color={Colors.white} />
        </Pressable>
        <View style={styles.headerCenter}>
          <Text style={styles.headerTitle}>Export Report</Text>
          <Text style={styles.headerSub}>Download CSV Attendance Data</Text>
        </View>
        <MaterialIcons name="file-download" size={22} color={Colors.accent} />
      </View>

      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 40 }]} showsVerticalScrollIndicator={false}>
        {/* Scope Selection */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Report Scope</Text>
          <View style={styles.scopeRow}>
            {(['college-wide', 'section'] as ScopeType[]).map((s) => (
              <Pressable
                key={s}
                style={[styles.scopeChip, scope === s && styles.scopeChipActive]}
                onPress={() => setScope(s)}
              >
                <MaterialIcons
                  name={s === 'college-wide' ? 'school' : 'class'}
                  size={18}
                  color={scope === s ? Colors.white : Colors.primary}
                />
                <Text style={[styles.scopeChipText, scope === s && styles.scopeChipTextActive]}>
                  {s === 'college-wide' ? 'College-Wide' : 'Single Section'}
                </Text>
              </Pressable>
            ))}
          </View>

          {scope === 'section' ? (
            <View style={styles.sectionPicker}>
              <Text style={styles.fieldLabel}>Select Section</Text>
              <View style={styles.sectionGrid}>
                {SECTIONS.map((s) => (
                  <Pressable
                    key={s}
                    style={[styles.secChip, selectedSection === s && styles.secChipActive]}
                    onPress={() => setSelectedSection(s)}
                  >
                    <Text style={[styles.secChipText, selectedSection === s && styles.secChipTextActive]}>{s}</Text>
                  </Pressable>
                ))}
              </View>
            </View>
          ) : null}
        </View>

        {/* Date Range */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Date Range</Text>
          <View style={styles.dateRow}>
            <View style={styles.dateField}>
              <Text style={styles.fieldLabel}>Start Date</Text>
              <TextInput
                style={styles.dateInput}
                value={startDate}
                onChangeText={setStartDate}
                placeholder="YYYY-MM-DD"
                placeholderTextColor={Colors.textLight}
              />
            </View>
            <MaterialIcons name="arrow-forward" size={20} color={Colors.textSecondary} style={{ marginTop: 28 }} />
            <View style={styles.dateField}>
              <Text style={styles.fieldLabel}>End Date</Text>
              <TextInput
                style={styles.dateInput}
                value={endDate}
                onChangeText={setEndDate}
                placeholder="YYYY-MM-DD"
                placeholderTextColor={Colors.textLight}
              />
            </View>
          </View>

          {/* Quick range buttons */}
          <Text style={styles.quickLabel}>Quick Select</Text>
          <View style={styles.quickRow}>
            {[
              { label: 'Today', days: 0 },
              { label: 'This Week', days: 6 },
              { label: 'This Month', month: true },
            ].map((q) => (
              <Pressable
                key={q.label}
                style={styles.quickBtn}
                onPress={() => {
                  const end = new Date();
                  const endStr = end.toISOString().split('T')[0];
                  setEndDate(endStr);
                  if (q.month) {
                    const start = new Date(end.getFullYear(), end.getMonth(), 1);
                    setStartDate(start.toISOString().split('T')[0]);
                  } else {
                    const start = new Date(end);
                    start.setDate(start.getDate() - (q.days || 0));
                    setStartDate(start.toISOString().split('T')[0]);
                  }
                }}
              >
                <Text style={styles.quickBtnText}>{q.label}</Text>
              </Pressable>
            ))}
          </View>
        </View>

        {/* Preview */}
        {preview ? (
          <View style={styles.previewCard}>
            <MaterialIcons name="info-outline" size={20} color={Colors.info} />
            <View>
              <Text style={styles.previewTitle}>Preview</Text>
              <Text style={styles.previewText}>
                {preview.students} students • {preview.rows} attendance records
              </Text>
            </View>
          </View>
        ) : null}

        {/* CSV Content Info */}
        <View style={styles.infoCard}>
          <Text style={styles.infoTitle}>CSV Columns Included</Text>
          {['Reg Number, Name, Section', 'Department, Year, Hostel Status', 'Date, Period, Status', 'Reason, Venue', 'Location & Teacher Verified'].map((col) => (
            <View key={col} style={styles.infoRow}>
              <MaterialIcons name="check" size={14} color={Colors.success} />
              <Text style={styles.infoText}>{col}</Text>
            </View>
          ))}
        </View>

        {/* Buttons */}
        <View style={styles.btnGroup}>
          <Pressable
            style={[styles.previewBtn, exporting && { opacity: 0.7 }]}
            onPress={handlePreview}
            disabled={exporting}
          >
            {exporting ? <ActivityIndicator size="small" color={Colors.primary} /> : (
              <>
                <MaterialIcons name="visibility" size={18} color={Colors.primary} />
                <Text style={styles.previewBtnText}>Preview Count</Text>
              </>
            )}
          </Pressable>

          <Pressable
            style={[styles.exportBtn, exporting && { opacity: 0.7 }]}
            onPress={handleExport}
            disabled={exporting}
          >
            {exporting ? <ActivityIndicator color={Colors.white} /> : (
              <>
                <MaterialIcons name="file-download" size={20} color={Colors.white} />
                <Text style={styles.exportBtnText}>Export & Share CSV</Text>
              </>
            )}
          </Pressable>
        </View>

        <Text style={styles.footNote}>
          The CSV file will be shared via your device's native share sheet — you can save it to Files, Google Drive, email, etc.
        </Text>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  header: {
    backgroundColor: Colors.primaryDark, flexDirection: 'row',
    alignItems: 'center', paddingHorizontal: Spacing.md, paddingVertical: Spacing.md, gap: Spacing.md,
  },
  headerCenter: { flex: 1 },
  headerTitle: { ...Typography.heading3, color: Colors.white },
  headerSub: { ...Typography.small, color: 'rgba(255,255,255,0.6)', marginTop: 2 },
  content: { padding: Spacing.md, gap: Spacing.md },
  card: {
    backgroundColor: Colors.surface, borderRadius: Radius.xl,
    padding: Spacing.lg, ...Shadow.small,
  },
  cardTitle: { ...Typography.heading4, color: Colors.text, marginBottom: Spacing.md },
  scopeRow: { flexDirection: 'row', gap: 12 },
  scopeChip: {
    flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8,
    borderRadius: Radius.lg, padding: 14, backgroundColor: Colors.surfaceAlt,
    borderWidth: 2, borderColor: Colors.border, justifyContent: 'center',
  },
  scopeChipActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  scopeChipText: { ...Typography.captionMedium, color: Colors.primary },
  scopeChipTextActive: { color: Colors.white },
  sectionPicker: { marginTop: Spacing.md },
  fieldLabel: { ...Typography.small, color: Colors.textSecondary, marginBottom: 8 },
  sectionGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  secChip: {
    width: 40, height: 40, borderRadius: Radius.md,
    backgroundColor: Colors.surfaceAlt, borderWidth: 1.5, borderColor: Colors.border,
    justifyContent: 'center', alignItems: 'center',
  },
  secChipActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  secChipText: { ...Typography.captionMedium, color: Colors.text },
  secChipTextActive: { color: Colors.white },
  dateRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  dateField: { flex: 1 },
  dateInput: {
    backgroundColor: Colors.background, borderRadius: Radius.md,
    borderWidth: 1.5, borderColor: Colors.border, padding: 12,
    ...Typography.body, color: Colors.text,
  },
  quickLabel: { ...Typography.small, color: Colors.textSecondary, marginTop: Spacing.md, marginBottom: 8 },
  quickRow: { flexDirection: 'row', gap: 8 },
  quickBtn: {
    flex: 1, paddingVertical: 8, borderRadius: Radius.md,
    backgroundColor: Colors.surfaceAlt, alignItems: 'center', borderWidth: 1, borderColor: Colors.border,
  },
  quickBtnText: { ...Typography.smallMedium, color: Colors.primary },
  previewCard: {
    backgroundColor: Colors.infoLight, borderRadius: Radius.lg,
    padding: Spacing.md, flexDirection: 'row', alignItems: 'center', gap: 12,
    borderLeftWidth: 3, borderLeftColor: Colors.info,
  },
  previewTitle: { ...Typography.captionMedium, color: Colors.text },
  previewText: { ...Typography.caption, color: Colors.textSecondary },
  infoCard: {
    backgroundColor: Colors.surface, borderRadius: Radius.lg,
    padding: Spacing.md, ...Shadow.small,
  },
  infoTitle: { ...Typography.captionMedium, color: Colors.text, marginBottom: Spacing.sm },
  infoRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 6 },
  infoText: { ...Typography.small, color: Colors.textSecondary },
  btnGroup: { gap: 12 },
  previewBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    height: 48, borderRadius: Radius.lg, backgroundColor: Colors.surfaceAlt,
    borderWidth: 2, borderColor: Colors.primary,
  },
  previewBtnText: { ...Typography.button, color: Colors.primary },
  exportBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10,
    height: 54, borderRadius: Radius.lg, backgroundColor: Colors.primary, ...Shadow.medium,
  },
  exportBtnText: { ...Typography.button, color: Colors.white },
  footNote: {
    ...Typography.small, color: Colors.textSecondary, textAlign: 'center', lineHeight: 20,
  },
});
