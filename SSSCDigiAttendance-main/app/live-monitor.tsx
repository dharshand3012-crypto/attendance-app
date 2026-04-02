import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Text, StyleSheet, ScrollView, Pressable, ActivityIndicator,
  RefreshControl, Dimensions,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { Colors, Typography, Spacing, Radius, Shadow } from '@/constants/theme';
import { getTodayDate, SECTIONS, SECTION_COLORS } from '@/constants/config';
import { getLiveAttendanceByDate } from '@/services/live_attendance';
import { getStudentsBySection } from '@/services/database';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

export default function LiveMonitorScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [liveData, setLiveData] = useState<Record<string, string>>({});
  const [students, setStudents] = useState<any[]>([]);
  const [selectedSection, setSelectedSection] = useState('A');

  const today = getTodayDate();

  const loadData = useCallback(async () => {
    setLoading(true);
    const [liveRes, stuRes] = await Promise.all([
      getLiveAttendanceByDate(today),
      getStudentsBySection(selectedSection),
    ]);

    if (liveRes.data) setLiveData(liveRes.data);
    if (stuRes.data) setStudents(stuRes.data);
    
    setLoading(false);
    setRefreshing(false);
  }, [selectedSection, today]);

  useEffect(() => { loadData(); }, [loadData]);

  const presentCount = students.filter(s => liveData[s.reg_number] === 'Present').length;
  const absentCount = students.filter(s => liveData[s.reg_number] === 'Absent').length;
  const odCount = students.filter(s => liveData[s.reg_number] === 'On-Duty').length;
  const unmarkedCount = students.length - (presentCount + absentCount + odCount);

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {/* Header */}
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} hitSlop={8}>
          <MaterialIcons name="arrow-back" size={22} color={Colors.white} />
        </Pressable>
        <View style={styles.headerCenter}>
          <View style={styles.liveBadge}>
            <View style={styles.liveDot} />
            <Text style={styles.liveBadgeText}>LIVE MONITOR</Text>
          </View>
          <Text style={styles.headerSub}>Realtime Status • {today}</Text>
        </View>
        <Pressable onPress={() => { setRefreshing(true); loadData(); }} hitSlop={8}>
          <MaterialIcons name="refresh" size={22} color={Colors.white} />
        </Pressable>
      </View>

      {/* Section Picker */}
      <View style={styles.sectionPicker}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.sectionScroll}>
          {SECTIONS.map((s) => (
            <Pressable
              key={s}
              style={[styles.sectionChip, { borderColor: SECTION_COLORS[s] }, selectedSection === s && { backgroundColor: SECTION_COLORS[s] }]}
              onPress={() => setSelectedSection(s)}
            >
              <Text style={[styles.sectionChipText, selectedSection === s && { color: Colors.white }]}>Sec {s}</Text>
            </Pressable>
          ))}
        </ScrollView>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); loadData(); }} />}
      >
        {/* Stats Summary */}
        <View style={styles.statsRow}>
          <StatBox label="Present" value={presentCount} color={Colors.present} />
          <StatBox label="Absent" value={absentCount} color={Colors.absent} />
          <StatBox label="On-Duty" value={odCount} color={Colors.od} />
          <StatBox label="Not Sync" value={unmarkedCount} color={Colors.textLight} />
        </View>

        {loading ? (
          <ActivityIndicator color={Colors.primary} style={{ marginTop: 40 }} />
        ) : (
          <View style={styles.studentList}>
            <Text style={styles.listTitle}>Student Live Feed (Section {selectedSection})</Text>
            {students.length === 0 ? (
              <Text style={styles.emptyText}>No students in this section</Text>
            ) : (
              students.map((student) => {
                const status = liveData[student.reg_number];
                return (
                  <View key={student.reg_number} style={styles.studentRow}>
                    <View style={styles.studentInfo}>
                      <Text style={styles.studentName}>{student.name}</Text>
                      <Text style={styles.studentReg}>{student.reg_number}</Text>
                    </View>
                    <View style={[styles.statusBadge, { backgroundColor: getStatusBg(status) }]}>
                      <Text style={[styles.statusText, { color: getStatusColor(status) }]}>
                        {status || 'Not Synced'}
                      </Text>
                    </View>
                  </View>
                );
              })
            )}
          </View>
        )}
      </ScrollView>

      {/* Footer Info */}
      <View style={[styles.footer, { paddingBottom: insets.bottom + 12 }]}>
        <MaterialIcons name="cloud-sync" size={16} color={Colors.textLight} />
        <Text style={styles.footerText}>Data synced with Firebase Realtime Database</Text>
      </View>
    </View>
  );
}

function StatBox({ label, value, color }: any) {
  return (
    <View style={styles.statBox}>
      <Text style={[styles.statValue, { color }]}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

function getStatusColor(status: string | undefined) {
  if (status === 'Present') return Colors.present;
  if (status === 'Absent') return Colors.absent;
  if (status === 'On-Duty') return Colors.od;
  return Colors.textSecondary;
}

function getStatusBg(status: string | undefined) {
  if (status === 'Present') return '#DCFCE7';
  if (status === 'Absent') return '#FEE2E2';
  if (status === 'On-Duty') return '#FEF3C7';
  return Colors.surfaceAlt;
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  header: {
    backgroundColor: '#0F172A', flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: Spacing.md, paddingVertical: Spacing.md, gap: Spacing.md,
  },
  headerCenter: { flex: 1 },
  liveBadge: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 2 },
  liveDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#EF4444' },
  liveBadgeText: { fontSize: 13, fontWeight: '800', color: Colors.white, letterSpacing: 0.5 },
  headerSub: { ...Typography.small, color: 'rgba(255,255,255,0.6)' },
  sectionPicker: { backgroundColor: Colors.surface, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: Colors.border },
  sectionScroll: { paddingHorizontal: Spacing.md, gap: 8 },
  sectionChip: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: Radius.full, borderWidth: 1.5 },
  sectionChipText: { ...Typography.captionMedium, fontWeight: '700' },
  statsRow: { flexDirection: 'row', padding: Spacing.md, gap: 8 },
  statBox: {
    flex: 1, backgroundColor: Colors.surface, borderRadius: Radius.lg,
    padding: Spacing.sm, alignItems: 'center', ...Shadow.small,
  },
  statValue: { fontSize: 22, fontWeight: '800' },
  statLabel: { ...Typography.small, color: Colors.textSecondary },
  studentList: { padding: Spacing.md },
  listTitle: { ...Typography.heading4, color: Colors.text, marginBottom: Spacing.md },
  studentRow: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: Colors.surface,
    padding: Spacing.md, borderRadius: Radius.lg, marginBottom: 10, ...Shadow.small,
  },
  studentInfo: { flex: 1 },
  studentName: { ...Typography.bodyMedium, color: Colors.text, fontWeight: '600' },
  studentReg: { ...Typography.caption, color: Colors.textSecondary },
  statusBadge: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: Radius.full },
  statusText: { fontSize: 12, fontWeight: '700' },
  emptyText: { textAlign: 'center', color: Colors.textLight, marginTop: 40 },
  footer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, opacity: 0.7 },
  footerText: { ...Typography.small, color: Colors.textLight },
});
