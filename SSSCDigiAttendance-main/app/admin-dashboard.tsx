import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Text, StyleSheet, ScrollView, Pressable, ActivityIndicator,
  RefreshControl, Modal, FlatList, TextInput,
} from 'react-native';
import { useRouter, Redirect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { Colors, Typography, Spacing, Radius, Shadow } from '@/constants/theme';
import { SECTIONS, SECTION_COLORS, getTodayDate } from '@/constants/config';
import {
  getAllSectionStats, getStudentsBySection,
  getSectionStudentsWithAttendance, updateStudent,
  getStudentOverallAttendance, getStudentMonthlyAttendance,
  calculateAttendancePercentage,
} from '@/services/database';
import { useApp } from '@/hooks/useApp';
import { useAlert } from '@/template';

type ViewMode = 'overview' | 'section';

export default function AdminDashboardScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { session, logout, loading: authLoading } = useApp();
  const { showAlert } = useAlert();

  const [viewMode, setViewMode] = useState<ViewMode>('overview');
  const [selectedSection, setSelectedSection] = useState('A');
  const [selectedPeriod, setSelectedPeriod] = useState(1);
  const [stats, setStats] = useState<Record<string, any>>({});
  const [sectionCounts, setSectionCounts] = useState<Record<string, number>>({});
  const [sectionStudents, setSectionStudents] = useState<any[]>([]);
  const [dataLoading, setDataLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [editStudent, setEditStudent] = useState<any>(null);
  const [editForm, setEditForm] = useState<any>({});
  const [showEdit, setShowEdit] = useState(false);
  const [attendanceMap, setAttendanceMap] = useState<Record<string, any>>({});

  const today = getTodayDate();

  const loadOverview = useCallback(async () => {
    const [statsRes, ...countResults] = await Promise.all([
      getAllSectionStats(today),
      ...SECTIONS.map((s) => getStudentsBySection(s)),
    ]);
    if (statsRes.data) setStats(statsRes.data);
    const counts: Record<string, number> = {};
    SECTIONS.forEach((s, i) => { counts[s] = countResults[i]?.data?.length || 0; });
    setSectionCounts(counts);
    setDataLoading(false);
    setRefreshing(false);
  }, [today]);

  const loadSectionDetail = useCallback(async () => {
    const res = await getSectionStudentsWithAttendance(selectedSection, today, selectedPeriod);
    if (res.data) {
      setSectionStudents(res.data);
      const map: Record<string, any> = {};
      res.data.forEach((s: any) => { if (s.attendance) map[s.id] = s.attendance; });
      setAttendanceMap(map);
    }
    setDataLoading(false);
    setRefreshing(false);
  }, [selectedSection, today, selectedPeriod]);

  useEffect(() => {
    if (authLoading || !session || session.role !== 'admin') return;
    setDataLoading(true);
    if (viewMode === 'overview') loadOverview();
    else loadSectionDetail();
  }, [viewMode, loadOverview, loadSectionDetail, authLoading, session]);

  if (authLoading) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
        <ActivityIndicator size="large" color={Colors.primary} />
      </View>
    );
  }
  
  if (!session || session.role !== 'admin') {
    return <Redirect href="/" />;
  }

  const totalStudents = Object.values(sectionCounts).reduce((a, v) => a + v, 0);
  const totalPresent = Object.values(stats).reduce((a, s) => a + (s?.present || 0), 0);
  const totalAbsent = Object.values(stats).reduce((a, s) => a + (s?.absent || 0), 0);
  const totalOD = Object.values(stats).reduce((a, s) => a + (s?.od || 0), 0);

  function openEdit(student: any) {
    setEditStudent(student);
    setEditForm({
      name: student.name, department: student.department, year: student.year,
      mobile: student.mobile, hostel_status: student.hostel_status, gmail: student.gmail,
      reg_number: student.reg_number, section: student.section,
    });
    setShowEdit(true);
  }

  async function saveEdit() {
    if (!editStudent) return;
    const { error } = await updateStudent(editStudent.id, editForm);
    if (error) { showAlert('Error', 'Failed to update'); return; }
    setShowEdit(false);
    showAlert('Updated', 'Student profile updated successfully');
    if (viewMode === 'section') loadSectionDetail();
    else loadOverview();
  }

  function statusColor(s: string) {
    if (s === 'present') return Colors.present;
    if (s === 'absent') return Colors.absent;
    if (s === 'od') return Colors.od;
    return Colors.border;
  }

  const presentInSection = sectionStudents.filter((s) => s.attendance?.status === 'present');
  const absentInSection = sectionStudents.filter((s) => s.attendance?.status === 'absent');
  const odInSection = sectionStudents.filter((s) => s.attendance?.status === 'od');

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <MaterialIcons name="admin-panel-settings" size={22} color={Colors.accent} />
          <View>
            <Text style={styles.headerTitle}>Admin Dashboard</Text>
            <Text style={styles.headerSub}>
              {new Date().toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}
            </Text>
          </View>
        </View>
        <View style={styles.headerActions}>
          <Pressable onPress={() => router.push('/admin-register' as any)} hitSlop={8} style={styles.headerBtn}>
            <MaterialIcons name="person-add" size={22} color={Colors.accent} />
          </Pressable>
          <Pressable onPress={() => router.push('/admin-analytics' as any)} hitSlop={8} style={styles.headerBtn}>
            <MaterialIcons name="bar-chart" size={22} color={Colors.accent} />
          </Pressable>
          <Pressable onPress={() => router.push('/admin-timetable' as any)} hitSlop={8} style={styles.headerBtn}>
            <MaterialIcons name="table-chart" size={22} color={Colors.accent} />
          </Pressable>
          <Pressable onPress={() => router.push('/admin-export' as any)} hitSlop={8} style={styles.headerBtn}>
            <MaterialIcons name="file-download" size={22} color={Colors.accent} />
          </Pressable>
          <Pressable onPress={() => showAlert('Logout', 'Are you sure?', [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Logout', style: 'destructive', onPress: logout },
          ])} hitSlop={8}>
            <MaterialIcons name="logout" size={24} color={Colors.white} />
          </Pressable>
        </View>
      </View>

      {/* Tab Bar */}
      <View style={styles.tabBar}>
        <Pressable
          style={[styles.tab, viewMode === 'overview' && styles.activeTab]}
          onPress={() => setViewMode('overview')}
        >
          <Text style={[styles.tabText, viewMode === 'overview' && styles.activeTabText]}>Overview</Text>
        </Pressable>
        <Pressable
          style={[styles.tab, viewMode === 'section' && styles.activeTab]}
          onPress={() => setViewMode('section')}
        >
          <Text style={[styles.tabText, viewMode === 'section' && styles.activeTabText]}>Section Detail</Text>
        </Pressable>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); viewMode === 'overview' ? loadOverview() : loadSectionDetail(); }} tintColor={Colors.primary} />}
        contentContainerStyle={{ paddingBottom: 40 }}
      >
        {viewMode === 'overview' ? (
          <>
            {/* College-wide summary */}
            <View style={styles.summaryCard}>
              <Text style={styles.cardTitle}>College-wide Today</Text>
              <View style={styles.summaryRow}>
                {[
                  { v: totalStudents, l: 'Total', c: Colors.primary },
                  { v: totalPresent, l: 'Present', c: Colors.present },
                  { v: totalAbsent, l: 'Absent', c: Colors.absent },
                  { v: totalOD, l: 'On Duty', c: Colors.od },
                ].map((s) => (
                  <View key={s.l} style={styles.sumItem}>
                    <Text style={[styles.sumValue, { color: s.c }]}>{s.v}</Text>
                    <Text style={styles.sumLabel}>{s.l}</Text>
                  </View>
                ))}
              </View>
            </View>

            {/* All sections table */}
            <View style={styles.tableCard}>
              <Text style={styles.cardTitle}>Section-wise Attendance</Text>
              <View style={styles.tableHeader}>
                {['Section', 'Total', 'P', 'A', 'OD', '%'].map((h) => (
                  <Text key={h} style={styles.tableHeaderCell}>{h}</Text>
                ))}
              </View>
              {dataLoading ? <ActivityIndicator color={Colors.primary} style={{ margin: 24 }} /> : (
                SECTIONS.map((s) => {
                  const st = stats[s] || { present: 0, absent: 0, od: 0 };
                  const total = sectionCounts[s] || 0;
                  const pct = total > 0 ? Math.round((st.present / total) * 100) : 0;
                  const color = SECTION_COLORS[s];
                  return (
                    <Pressable
                      key={s}
                      style={styles.tableRow}
                      onPress={() => { setSelectedSection(s); setViewMode('section'); }}
                    >
                      <View style={[styles.secBadge, { backgroundColor: color }]}>
                        <Text style={styles.secBadgeText}>{s}</Text>
                      </View>
                      <Text style={styles.tableCell}>{total}</Text>
                      <Text style={[styles.tableCell, { color: Colors.present }]}>{st.present}</Text>
                      <Text style={[styles.tableCell, { color: Colors.absent }]}>{st.absent}</Text>
                      <Text style={[styles.tableCell, { color: Colors.od }]}>{st.od}</Text>
                      <Text style={[styles.tableCell, { color: pct >= 75 ? Colors.present : Colors.error, fontWeight: '700' }]}>{pct}%</Text>
                    </Pressable>
                  );
                })
              )}
            </View>
          </>
        ) : (
          <>
            {/* Section Selector */}
            <View style={styles.selectorRow}>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.selectorContent}>
                {SECTIONS.map((s) => (
                  <Pressable
                    key={s}
                    style={[styles.selectorChip, selectedSection === s && { backgroundColor: SECTION_COLORS[s] }]}
                    onPress={() => { setSelectedSection(s); setDataLoading(true); }}
                  >
                    <Text style={[styles.selectorChipText, selectedSection === s && { color: Colors.white }]}>{s}</Text>
                  </Pressable>
                ))}
              </ScrollView>
            </View>

            {/* Period Selector */}
            <View style={styles.periodSelectorRow}>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.selectorContent}>
                {Array.from({ length: 8 }, (_, i) => i + 1).map((p) => (
                  <Pressable
                    key={p}
                    style={[styles.selectorChip, selectedPeriod === p && { backgroundColor: Colors.primary }]}
                    onPress={() => { setSelectedPeriod(p); setDataLoading(true); }}
                  >
                    <Text style={[styles.selectorChipText, selectedPeriod === p && { color: Colors.white }]}>H{p}</Text>
                  </Pressable>
                ))}
              </ScrollView>
            </View>

            {/* Section Stats */}
            <View style={styles.sectionStatCard}>
              <Text style={styles.cardTitle}>Section {selectedSection} — Period {selectedPeriod}</Text>
              <View style={styles.summaryRow}>
                {[
                  { v: sectionStudents.length, l: 'Total', c: Colors.primary },
                  { v: presentInSection.length, l: 'Present', c: Colors.present },
                  { v: absentInSection.length, l: 'Absent', c: Colors.absent },
                  { v: odInSection.length, l: 'On Duty', c: Colors.od },
                ].map((s) => (
                  <View key={s.l} style={styles.sumItem}>
                    <Text style={[styles.sumValue, { color: s.c }]}>{s.v}</Text>
                    <Text style={styles.sumLabel}>{s.l}</Text>
                  </View>
                ))}
              </View>
            </View>

            {dataLoading ? (
              <ActivityIndicator color={Colors.primary} style={{ margin: 40 }} />
            ) : (
              <>
                {/* Absent List */}
                {absentInSection.length > 0 ? (
                  <View style={styles.listCard}>
                    <View style={[styles.listHeader, { borderLeftColor: Colors.absent }]}>
                      <MaterialIcons name="cancel" size={18} color={Colors.absent} />
                      <Text style={[styles.listTitle, { color: Colors.absent }]}>Absent Students</Text>
                    </View>
                    {absentInSection.map((s) => (
                      <Pressable key={s.id} style={styles.listRow} onPress={() => openEdit(s)}>
                        <View>
                          <Text style={styles.listName}>{s.name}</Text>
                          <Text style={styles.listReg}>{s.reg_number} • {s.department}</Text>
                          {s.attendance?.reason ? (
                            <Text style={styles.listReason}>Reason: {s.attendance.reason}</Text>
                          ) : null}
                        </View>
                        <MaterialIcons name="edit" size={16} color={Colors.textLight} />
                      </Pressable>
                    ))}
                  </View>
                ) : null}

                {/* OD List */}
                {odInSection.length > 0 ? (
                  <View style={styles.listCard}>
                    <View style={[styles.listHeader, { borderLeftColor: Colors.od }]}>
                      <MaterialIcons name="work" size={18} color={Colors.od} />
                      <Text style={[styles.listTitle, { color: Colors.od }]}>On Duty Students</Text>
                    </View>
                    {odInSection.map((s) => (
                      <Pressable key={s.id} style={styles.listRow} onPress={() => openEdit(s)}>
                        <View>
                          <Text style={styles.listName}>{s.name}</Text>
                          <Text style={styles.listReg}>{s.reg_number} • {s.department}</Text>
                          {s.attendance?.venue ? (
                            <Text style={styles.listReason}>Venue: {s.attendance.venue}</Text>
                          ) : null}
                        </View>
                        <MaterialIcons name="edit" size={16} color={Colors.textLight} />
                      </Pressable>
                    ))}
                  </View>
                ) : null}

                {/* All students with monthly/overall % */}
                <View style={styles.listCard}>
                  <View style={[styles.listHeader, { borderLeftColor: Colors.primary }]}>
                    <MaterialIcons name="groups" size={18} color={Colors.primary} />
                    <Text style={[styles.listTitle, { color: Colors.primary }]}>All Students — Attendance %</Text>
                  </View>
                  {sectionStudents.map((s) => {
                    const att = s.attendance;
                    const sc = att ? (att.status === 'present' ? Colors.present : att.status === 'od' ? Colors.od : Colors.absent) : Colors.border;
                    return (
                      <Pressable key={s.id} style={styles.listRow} onPress={() => openEdit(s)}>
                        <View style={[styles.statusDot, { backgroundColor: sc }]} />
                        <View style={{ flex: 1 }}>
                          <Text style={styles.listName}>{s.name}</Text>
                          <Text style={styles.listReg}>{s.reg_number} • {s.hostel_status === 'hosteler' ? 'Hosteler' : 'Day Scholar'}</Text>
                        </View>
                        <MaterialIcons name="edit" size={16} color={Colors.textLight} />
                      </Pressable>
                    );
                  })}
                </View>
              </>
            )}
          </>
        )}
      </ScrollView>

      {/* Edit Modal */}
      <Modal visible={showEdit} transparent animationType="slide" onRequestClose={() => setShowEdit(false)}>
        <Pressable style={styles.backdrop} onPress={() => setShowEdit(false)} />
        <View style={[styles.sheet, { paddingBottom: insets.bottom + 24 }]}>
          <View style={styles.sheetHandle} />
          <Text style={styles.sheetTitle}>Edit Student Profile</Text>
          <ScrollView showsVerticalScrollIndicator={false}>
            {[
              { key: 'name', label: 'Name' },
              { key: 'department', label: 'Department' },
              { key: 'year', label: 'Year' },
              { key: 'mobile', label: 'Mobile' },
              { key: 'gmail', label: 'Gmail' },
              { key: 'reg_number', label: 'Reg. Number' },
              { key: 'section', label: 'Section' },
              { key: 'hostel_status', label: 'Hostel Status (hosteler/day_scholar)' },
            ].map((f) => (
              <View key={f.key} style={styles.editField}>
                <Text style={styles.editLabel}>{f.label}</Text>
                <TextInput
                  style={styles.editInput}
                  value={editForm[f.key] || ''}
                  onChangeText={(v) => setEditForm((p: any) => ({ ...p, [f.key]: v }))}
                  placeholderTextColor={Colors.textLight}
                />
              </View>
            ))}
            <Pressable style={styles.saveBtn} onPress={saveEdit}>
              <Text style={styles.saveBtnText}>Save Changes</Text>
            </Pressable>
          </ScrollView>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  header: {
    backgroundColor: Colors.primaryDark, flexDirection: 'row',
    alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: Spacing.md, paddingVertical: Spacing.md,
  },
  headerLeft: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  headerBtn: { padding: 2 },
  headerTitle: { ...Typography.heading4, color: Colors.white },
  headerSub: { ...Typography.small, color: 'rgba(255,255,255,0.6)', marginTop: 2 },
  tabBar: {
    flexDirection: 'row', backgroundColor: Colors.surface,
    borderBottomWidth: 1, borderBottomColor: Colors.border,
  },
  tab: { flex: 1, paddingVertical: 12, alignItems: 'center' },
  activeTab: { borderBottomWidth: 2, borderBottomColor: Colors.primary },
  tabText: { ...Typography.captionMedium, color: Colors.textSecondary },
  activeTabText: { color: Colors.primary },
  summaryCard: {
    backgroundColor: Colors.surface, margin: Spacing.md,
    borderRadius: Radius.xl, padding: Spacing.lg, ...Shadow.medium,
  },
  cardTitle: { ...Typography.heading4, color: Colors.text, marginBottom: Spacing.md },
  summaryRow: { flexDirection: 'row', justifyContent: 'space-around' },
  sumItem: { alignItems: 'center', gap: 4 },
  sumValue: { fontSize: 24, fontWeight: '700' },
  sumLabel: { ...Typography.small, color: Colors.textSecondary },
  tableCard: {
    backgroundColor: Colors.surface, marginHorizontal: Spacing.md,
    borderRadius: Radius.xl, padding: Spacing.md, ...Shadow.small,
  },
  tableHeader: {
    flexDirection: 'row', alignItems: 'center', paddingVertical: 8,
    borderBottomWidth: 1, borderBottomColor: Colors.border, gap: 4,
  },
  tableHeaderCell: { ...Typography.smallMedium, color: Colors.textSecondary, flex: 1, textAlign: 'center' },
  tableRow: {
    flexDirection: 'row', alignItems: 'center', paddingVertical: 10,
    borderBottomWidth: 1, borderBottomColor: Colors.border, gap: 4,
  },
  secBadge: { width: 28, height: 28, borderRadius: 6, justifyContent: 'center', alignItems: 'center' },
  secBadgeText: { ...Typography.smallMedium, color: Colors.white },
  tableCell: { ...Typography.caption, color: Colors.text, flex: 1, textAlign: 'center' },
  selectorRow: { backgroundColor: Colors.surface, ...Shadow.small },
  periodSelectorRow: { backgroundColor: Colors.surface, borderTopWidth: 1, borderTopColor: Colors.border },
  selectorContent: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: Spacing.md, paddingVertical: 10, gap: 8 },
  selectorChip: {
    paddingHorizontal: 14, paddingVertical: 8,
    borderRadius: Radius.full, backgroundColor: Colors.surfaceAlt,
  },
  selectorChipText: { ...Typography.captionMedium, color: Colors.primary },
  sectionStatCard: {
    backgroundColor: Colors.surface, margin: Spacing.md,
    borderRadius: Radius.xl, padding: Spacing.lg, ...Shadow.medium,
  },
  listCard: {
    backgroundColor: Colors.surface, marginHorizontal: Spacing.md,
    marginBottom: Spacing.md, borderRadius: Radius.lg,
    padding: Spacing.md, ...Shadow.small,
  },
  listHeader: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    borderLeftWidth: 3, paddingLeft: 8, marginBottom: Spacing.sm,
  },
  listTitle: { ...Typography.heading4 },
  listRow: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: Colors.border,
  },
  listName: { ...Typography.captionMedium, color: Colors.text },
  listReg: { ...Typography.small, color: Colors.textSecondary },
  listReason: { ...Typography.small, color: Colors.textLight, fontStyle: 'italic' },
  statusDot: { width: 8, height: 8, borderRadius: 4 },
  backdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.5)' },
  sheet: {
    position: 'absolute', bottom: 0, left: 0, right: 0,
    backgroundColor: Colors.surface,
    borderTopLeftRadius: Radius.xxl, borderTopRightRadius: Radius.xxl,
    padding: Spacing.lg, maxHeight: '75%', ...Shadow.large,
  },
  sheetHandle: { width: 40, height: 4, borderRadius: 2, backgroundColor: Colors.border, alignSelf: 'center', marginBottom: Spacing.md },
  sheetTitle: { ...Typography.heading3, color: Colors.text, marginBottom: Spacing.md },
  editField: { marginBottom: Spacing.sm },
  editLabel: { ...Typography.small, color: Colors.textSecondary, marginBottom: 4 },
  editInput: {
    backgroundColor: Colors.background, borderRadius: Radius.md,
    borderWidth: 1.5, borderColor: Colors.border, padding: 12,
    ...Typography.body, color: Colors.text,
  },
  saveBtn: {
    height: 50, borderRadius: Radius.md, justifyContent: 'center', alignItems: 'center',
    backgroundColor: Colors.primary, marginTop: Spacing.md,
  },
  saveBtnText: { ...Typography.button, color: Colors.white },
});
