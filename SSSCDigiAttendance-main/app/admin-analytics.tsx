import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Text, StyleSheet, ScrollView, Pressable, ActivityIndicator, Dimensions,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { BarChart, LineChart } from 'react-native-chart-kit';
import { Colors, Typography, Spacing, Radius, Shadow } from '@/constants/theme';
import { SECTIONS, SECTION_COLORS, DEPARTMENTS, getTodayDate } from '@/constants/config';
import {
  getWeeklyAttendanceTrends, getDepartmentAttendanceStats,
  getSectionWeeklyStats,
} from '@/services/database';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const CHART_WIDTH = SCREEN_WIDTH - 48;

const CHART_CONFIG = {
  backgroundColor: Colors.surface,
  backgroundGradientFrom: Colors.surface,
  backgroundGradientTo: Colors.surface,
  decimalPlaces: 0,
  color: (opacity = 1) => `rgba(26, 58, 110, ${opacity})`,
  labelColor: (opacity = 1) => `rgba(100, 116, 139, ${opacity})`,
  style: { borderRadius: 12 },
  propsForDots: { r: '4', strokeWidth: '2', stroke: Colors.primary },
  propsForBackgroundLines: { stroke: '#E2E8F0', strokeDasharray: '' },
};

type TabId = 'weekly' | 'department' | 'section';

export default function AdminAnalyticsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [tab, setTab] = useState<TabId>('weekly');
  const [loading, setLoading] = useState(true);

  // Weekly trends
  const [weeklyData, setWeeklyData] = useState<{ date: string; present: number; absent: number; od: number; total: number }[]>([]);

  // Department stats
  const [deptData, setDeptData] = useState<{ department: string; pct: number; total: number }[]>([]);

  // Section weekly
  const [selectedSection, setSelectedSection] = useState('A');
  const [sectionData, setSectionData] = useState<{ date: string; pct: number }[]>([]);

  const today = getTodayDate();

  const load = useCallback(async () => {
    setLoading(true);
    if (tab === 'weekly') {
      const data = await getWeeklyAttendanceTrends(7);
      setWeeklyData(data);
    } else if (tab === 'department') {
      // Last 30 days
      const d = new Date();
      d.setDate(d.getDate() - 29);
      const start = d.toISOString().split('T')[0];
      const res = await getDepartmentAttendanceStats(start, today);
      if (res.data) setDeptData(res.data);
    } else if (tab === 'section') {
      const data = await getSectionWeeklyStats(selectedSection, 7);
      setSectionData(data);
    }
    setLoading(false);
  }, [tab, selectedSection, today]);

  useEffect(() => { load(); }, [load]);

  // Prepare weekly chart data
  const weeklyLabels = weeklyData.map((d) => {
    const parts = d.date.split('-');
    return `${parts[2]}/${parts[1]}`;
  });
  const weeklyPresentData = weeklyData.map((d) => d.present);
  const weeklyAbsentData = weeklyData.map((d) => d.absent);
  const weeklyOdData = weeklyData.map((d) => d.od);
  const maxWeekly = Math.max(...weeklyPresentData, ...weeklyAbsentData, 1);

  // Prepare department chart data — only first 6 chars of dept name
  const deptLabels = deptData.map((d) => d.department.substring(0, 5));
  const deptPctData = deptData.map((d) => d.pct);

  // Section line chart
  const sectionLabels = sectionData.map((d) => {
    const parts = d.date.split('-');
    return `${parts[2]}/${parts[1]}`;
  });
  const sectionPctData = sectionData.map((d) => d.pct);

  // Summary cards for weekly tab
  const totalPresent = weeklyData.reduce((a, d) => a + d.present, 0);
  const totalAbsent = weeklyData.reduce((a, d) => a + d.absent, 0);
  const totalOD = weeklyData.reduce((a, d) => a + d.od, 0);
  const totalRecords = totalPresent + totalAbsent + totalOD;
  const avgPct = totalRecords > 0 ? Math.round(((totalPresent + totalOD) / totalRecords) * 100) : 0;

  const tabs: { id: TabId; label: string; icon: string }[] = [
    { id: 'weekly', label: 'Weekly Trends', icon: 'show-chart' },
    { id: 'department', label: 'By Department', icon: 'bar-chart' },
    { id: 'section', label: 'Section View', icon: 'table-chart' },
    { id: 'live' as TabId, label: 'Live Monitor', icon: 'sensors' },
  ];

  if (tab === ('live' as any)) {
      setTab('weekly');
      router.push('/live-monitor');
  }

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {/* Header */}
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} hitSlop={8}>
          <MaterialIcons name="arrow-back" size={22} color={Colors.white} />
        </Pressable>
        <View style={styles.headerCenter}>
          <Text style={styles.headerTitle}>Analytics</Text>
          <Text style={styles.headerSub}>Attendance Insights</Text>
        </View>
        <Pressable onPress={load} hitSlop={8}>
          <MaterialIcons name="refresh" size={22} color={Colors.white} />
        </Pressable>
      </View>

      {/* Tab Pills */}
      <View style={styles.tabRow}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabContent}>
          {tabs.map((t) => (
            <Pressable
              key={t.id}
              style={[styles.tabPill, tab === t.id && styles.tabPillActive]}
              onPress={() => setTab(t.id)}
            >
              <MaterialIcons
                name={t.icon as any}
                size={16}
                color={tab === t.id ? Colors.white : Colors.textSecondary}
              />
              <Text style={[styles.tabPillText, tab === t.id && styles.tabPillTextActive]}>{t.label}</Text>
            </Pressable>
          ))}
        </ScrollView>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 40 }}>
        {loading ? (
          <View style={styles.loadingBox}>
            <ActivityIndicator size="large" color={Colors.primary} />
            <Text style={styles.loadingText}>Loading analytics...</Text>
          </View>
        ) : tab === 'weekly' ? (
          <WeeklyView
            labels={weeklyLabels}
            presentData={weeklyPresentData}
            absentData={weeklyAbsentData}
            odData={weeklyOdData}
            totalPresent={totalPresent}
            totalAbsent={totalAbsent}
            totalOD={totalOD}
            avgPct={avgPct}
            rawData={weeklyData}
          />
        ) : tab === 'department' ? (
          <DepartmentView
            labels={deptLabels}
            pctData={deptPctData}
            deptData={deptData}
          />
        ) : (
          <SectionView
            selectedSection={selectedSection}
            onSelectSection={(s: string) => { setSelectedSection(s); }}
            labels={sectionLabels}
            pctData={sectionPctData}
            rawData={sectionData}
          />
        )}
      </ScrollView>
    </View>
  );
}

// ─── Weekly View ─────────────────────────────────────────────────────────────

function WeeklyView({ labels, presentData, absentData, odData, totalPresent, totalAbsent, totalOD, avgPct, rawData }: any) {
  const hasData = presentData.some((v: number) => v > 0) || absentData.some((v: number) => v > 0);

  return (
    <View style={styles.section}>
      {/* Summary Cards */}
      <View style={styles.summaryRow}>
        {[
          { label: '7-Day Avg', value: `${avgPct}%`, color: avgPct >= 75 ? '#16A34A' : '#DC2626', icon: 'trending-up' },
          { label: 'Total Present', value: String(totalPresent), color: Colors.present, icon: 'check-circle' },
          { label: 'Total Absent', value: String(totalAbsent), color: Colors.absent, icon: 'cancel' },
          { label: 'On Duty', value: String(totalOD), color: Colors.od, icon: 'work' },
        ].map((s) => (
          <View key={s.label} style={styles.summaryCard}>
            <MaterialIcons name={s.icon as any} size={20} color={s.color} />
            <Text style={[styles.summaryValue, { color: s.color }]}>{s.value}</Text>
            <Text style={styles.summaryLabel}>{s.label}</Text>
          </View>
        ))}
      </View>

      {/* Present/Absent Bar Chart */}
      <View style={styles.chartCard}>
        <Text style={styles.chartTitle}>Daily Present vs Absent (Last 7 Days)</Text>
        {hasData ? (
          <BarChart
            data={{
              labels,
              datasets: [{ data: presentData.length > 0 ? presentData : [0] }],
            }}
            width={CHART_WIDTH}
            height={200}
            chartConfig={{
              ...CHART_CONFIG,
              color: (opacity = 1) => `rgba(22, 163, 74, ${opacity})`,
            }}
            style={styles.chart}
            showValuesOnTopOfBars
            fromZero
            yAxisLabel=""
            yAxisSuffix=""
          />
        ) : (
          <EmptyChart label="No attendance data yet" />
        )}
        <View style={styles.legendRow}>
          <View style={styles.legend}><View style={[styles.legendDot, { backgroundColor: Colors.present }]} /><Text style={styles.legendText}>Present</Text></View>
        </View>
      </View>

      <View style={styles.chartCard}>
        <Text style={styles.chartTitle}>Daily Absent Count</Text>
        {hasData ? (
          <BarChart
            data={{
              labels,
              datasets: [{ data: absentData.length > 0 ? absentData : [0] }],
            }}
            width={CHART_WIDTH}
            height={180}
            chartConfig={{
              ...CHART_CONFIG,
              color: (opacity = 1) => `rgba(220, 38, 38, ${opacity})`,
            }}
            style={styles.chart}
            showValuesOnTopOfBars
            fromZero
            yAxisLabel=""
            yAxisSuffix=""
          />
        ) : (
          <EmptyChart label="No absence data yet" />
        )}
      </View>

      {/* Day-by-day table */}
      <View style={styles.tableCard}>
        <Text style={styles.chartTitle}>Daily Breakdown</Text>
        <View style={styles.tableHead}>
          {['Date', 'Present', 'Absent', 'OD', 'Pct'].map((h) => (
            <Text key={h} style={styles.tableHeadCell}>{h}</Text>
          ))}
        </View>
        {rawData.map((d: any) => {
          const total = d.present + d.absent + d.od;
          const pct = total > 0 ? Math.round(((d.present + d.od) / total) * 100) : 0;
          const pctColor = pct >= 75 ? '#16A34A' : pct > 0 ? '#DC2626' : Colors.textLight;
          const dateLabel = new Date(d.date).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
          return (
            <View key={d.date} style={styles.tableRow}>
              <Text style={styles.tableCell}>{dateLabel}</Text>
              <Text style={[styles.tableCell, { color: Colors.present }]}>{d.present}</Text>
              <Text style={[styles.tableCell, { color: Colors.absent }]}>{d.absent}</Text>
              <Text style={[styles.tableCell, { color: Colors.od }]}>{d.od}</Text>
              <Text style={[styles.tableCell, { color: pctColor, fontWeight: '700' }]}>{total > 0 ? `${pct}%` : '—'}</Text>
            </View>
          );
        })}
      </View>
    </View>
  );
}

// ─── Department View ──────────────────────────────────────────────────────────

function DepartmentView({ labels, pctData, deptData }: any) {
  const hasData = pctData.some((v: number) => v > 0);

  return (
    <View style={styles.section}>
      <View style={styles.chartCard}>
        <Text style={styles.chartTitle}>Attendance % by Department (Last 30 Days)</Text>
        {hasData ? (
          <BarChart
            data={{
              labels: labels.length > 0 ? labels : ['—'],
              datasets: [{ data: pctData.length > 0 ? pctData : [0] }],
            }}
            width={CHART_WIDTH}
            height={220}
            chartConfig={{
              ...CHART_CONFIG,
              color: (opacity = 1) => `rgba(99, 102, 241, ${opacity})`,
            }}
            style={styles.chart}
            showValuesOnTopOfBars
            fromZero
            yAxisLabel=""
            yAxisSuffix="%"
          />
        ) : (
          <EmptyChart label="No department data yet" />
        )}
      </View>

      {/* Department detail list */}
      <View style={styles.tableCard}>
        <Text style={styles.chartTitle}>Department Detail</Text>
        {deptData.length === 0 ? (
          <Text style={styles.emptyText}>No data for last 30 days</Text>
        ) : (
          deptData
            .sort((a: any, b: any) => b.pct - a.pct)
            .map((d: any) => (
              <View key={d.department} style={styles.deptRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.deptName}>{d.department}</Text>
                  <Text style={styles.deptTotal}>{d.total} records</Text>
                </View>
                <View style={styles.deptBarWrap}>
                  <View style={[styles.deptBar, { width: `${Math.max(d.pct, 2)}%`, backgroundColor: d.pct >= 75 ? Colors.present : Colors.absent }]} />
                </View>
                <Text style={[styles.deptPct, { color: d.pct >= 75 ? '#16A34A' : '#DC2626' }]}>{d.pct}%</Text>
              </View>
            ))
        )}
      </View>
    </View>
  );
}

// ─── Section View ─────────────────────────────────────────────────────────────

function SectionView({ selectedSection, onSelectSection, labels, pctData, rawData }: any) {
  const hasData = pctData.some((v: number) => v > 0);
  const color = SECTION_COLORS[selectedSection] || Colors.primary;

  return (
    <View style={styles.section}>
      {/* Section Picker */}
      <View style={styles.chartCard}>
        <Text style={styles.chartTitle}>Select Section</Text>
        <View style={styles.sectionGrid}>
          {SECTIONS.map((s) => (
            <Pressable
              key={s}
              style={[styles.sectionChip, { borderColor: SECTION_COLORS[s] }, selectedSection === s && { backgroundColor: SECTION_COLORS[s] }]}
              onPress={() => onSelectSection(s)}
            >
              <Text style={[styles.sectionChipText, selectedSection === s && { color: Colors.white }]}>{s}</Text>
            </Pressable>
          ))}
        </View>
      </View>

      {/* Line Chart */}
      <View style={styles.chartCard}>
        <Text style={styles.chartTitle}>Section {selectedSection} — Daily Attendance % (7 Days)</Text>
        {hasData ? (
          <LineChart
            data={{
              labels: labels.length > 0 ? labels : ['—'],
              datasets: [{ data: pctData.length > 0 ? pctData : [0], color: (opacity = 1) => `${color}${Math.round(opacity * 255).toString(16).padStart(2, '0')}` }],
            }}
            width={CHART_WIDTH}
            height={200}
            chartConfig={{
              ...CHART_CONFIG,
              color: (opacity = 1) => `${color}${Math.round(opacity * 255).toString(16).padStart(2, '0')}`,
            }}
            style={styles.chart}
            bezier
            fromZero
            yAxisLabel=""
            yAxisSuffix="%"
          />
        ) : (
          <EmptyChart label="No data for this section yet" />
        )}
        {/* 75% reference note */}
        <View style={styles.refLine}>
          <View style={[styles.refDash, { backgroundColor: '#DC2626' }]} />
          <Text style={styles.refText}>75% threshold</Text>
        </View>
      </View>

      {/* Day-by-day table */}
      <View style={styles.tableCard}>
        <Text style={styles.chartTitle}>Section {selectedSection} — Daily Stats</Text>
        <View style={styles.tableHead}>
          {['Date', 'Attendance %'].map((h) => <Text key={h} style={styles.tableHeadCell}>{h}</Text>)}
        </View>
        {rawData.length === 0 ? (
          <Text style={styles.emptyText}>No records found</Text>
        ) : (
          rawData.map((d: any) => {
            const pctColor = d.pct >= 75 ? '#16A34A' : d.pct > 0 ? '#DC2626' : Colors.textLight;
            const dateLabel = new Date(d.date).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
            return (
              <View key={d.date} style={styles.tableRow}>
                <Text style={[styles.tableCell, { flex: 2 }]}>{dateLabel}</Text>
                <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <View style={[styles.miniBar, { width: `${Math.max(d.pct * 0.6, 2)}%`, backgroundColor: pctColor }]} />
                  <Text style={[styles.tableCell, { color: pctColor, fontWeight: '700' }]}>{d.pct > 0 ? `${d.pct}%` : '—'}</Text>
                </View>
              </View>
            );
          })
        )}
      </View>
    </View>
  );
}

// ─── Empty State ──────────────────────────────────────────────────────────────

function EmptyChart({ label }: { label: string }) {
  return (
    <View style={styles.emptyChart}>
      <MaterialIcons name="bar-chart" size={48} color={Colors.border} />
      <Text style={styles.emptyChartText}>{label}</Text>
    </View>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  header: {
    backgroundColor: Colors.primaryDark, flexDirection: 'row',
    alignItems: 'center', paddingHorizontal: Spacing.md, paddingVertical: Spacing.md, gap: Spacing.md,
  },
  headerCenter: { flex: 1 },
  headerTitle: { ...Typography.heading3, color: Colors.white },
  headerSub: { ...Typography.small, color: 'rgba(255,255,255,0.6)', marginTop: 2 },
  tabRow: { backgroundColor: Colors.surface, borderBottomWidth: 1, borderBottomColor: Colors.border },
  tabContent: { flexDirection: 'row', paddingHorizontal: Spacing.md, paddingVertical: 10, gap: 8 },
  tabPill: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    paddingHorizontal: 14, paddingVertical: 8, borderRadius: Radius.full,
    backgroundColor: Colors.surfaceAlt,
  },
  tabPillActive: { backgroundColor: Colors.primary },
  tabPillText: { ...Typography.captionMedium, color: Colors.textSecondary },
  tabPillTextActive: { color: Colors.white },
  section: { padding: Spacing.md, gap: Spacing.md },
  loadingBox: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingTop: 80, gap: 16 },
  loadingText: { ...Typography.caption, color: Colors.textSecondary },
  summaryRow: { flexDirection: 'row', gap: 8 },
  summaryCard: {
    flex: 1, backgroundColor: Colors.surface, borderRadius: Radius.lg,
    padding: Spacing.sm, alignItems: 'center', gap: 4, ...Shadow.small,
  },
  summaryValue: { fontSize: 20, fontWeight: '700' },
  summaryLabel: { ...Typography.small, color: Colors.textSecondary, textAlign: 'center' },
  chartCard: {
    backgroundColor: Colors.surface, borderRadius: Radius.xl,
    padding: Spacing.md, ...Shadow.small,
  },
  chartTitle: { ...Typography.heading4, color: Colors.text, marginBottom: Spacing.md },
  chart: { borderRadius: Radius.lg, alignSelf: 'center' },
  legendRow: { flexDirection: 'row', gap: 16, marginTop: Spacing.sm, justifyContent: 'center' },
  legend: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  legendDot: { width: 10, height: 10, borderRadius: 5 },
  legendText: { ...Typography.small, color: Colors.textSecondary },
  tableCard: {
    backgroundColor: Colors.surface, borderRadius: Radius.xl,
    padding: Spacing.md, ...Shadow.small,
  },
  tableHead: {
    flexDirection: 'row', paddingVertical: 8,
    borderBottomWidth: 1, borderBottomColor: Colors.border, marginBottom: 4,
  },
  tableHeadCell: { ...Typography.smallMedium, color: Colors.textSecondary, flex: 1, textAlign: 'center' },
  tableRow: {
    flexDirection: 'row', alignItems: 'center',
    paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: Colors.border,
  },
  tableCell: { ...Typography.caption, color: Colors.text, flex: 1, textAlign: 'center' },
  emptyText: { ...Typography.caption, color: Colors.textSecondary, textAlign: 'center', padding: Spacing.md },
  emptyChart: {
    height: 160, justifyContent: 'center', alignItems: 'center', gap: 12,
    backgroundColor: Colors.surfaceAlt, borderRadius: Radius.lg,
  },
  emptyChartText: { ...Typography.caption, color: Colors.textSecondary },
  deptRow: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: Colors.border,
  },
  deptName: { ...Typography.captionMedium, color: Colors.text },
  deptTotal: { ...Typography.small, color: Colors.textSecondary },
  deptBarWrap: { width: 80, height: 8, backgroundColor: Colors.border, borderRadius: 4, overflow: 'hidden' },
  deptBar: { height: 8, borderRadius: 4 },
  deptPct: { width: 40, textAlign: 'right', fontWeight: '700', fontSize: 13 },
  sectionGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  sectionChip: {
    width: 44, height: 44, borderRadius: Radius.md,
    justifyContent: 'center', alignItems: 'center', borderWidth: 2,
  },
  sectionChipText: { ...Typography.captionMedium, color: Colors.text },
  refLine: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: Spacing.sm },
  refDash: { width: 20, height: 2 },
  refText: { ...Typography.small, color: Colors.textSecondary },
  miniBar: { height: 6, borderRadius: 3, minWidth: 2 },
});
