import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Text, StyleSheet, ScrollView, Pressable, ActivityIndicator,
  Modal, TextInput, FlatList,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { Colors, Typography, Spacing, Radius, Shadow } from '@/constants/theme';
import { PERIODS, SECTIONS } from '@/constants/config';
import {
  getAllTeachers,
  getTimetableForTeacher,
  upsertTimetableSlot,
  deleteTimetableSlot,
} from '@/services/database';
import { useAlert } from '@/template';

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const DAY_SHORT = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const SUBJECT_COLORS = [
  '#3B82F6', '#8B5CF6', '#EC4899', '#EF4444', '#F59E0B',
  '#10B981', '#06B6D4', '#6366F1', '#F97316', '#84CC16',
];

export default function AdminTimetableScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { showAlert } = useAlert();

  const [teachers, setTeachers] = useState<any[]>([]);
  const [selectedTeacher, setSelectedTeacher] = useState<any>(null);
  const [timetable, setTimetable] = useState<any[]>([]);
  const [loadingTeachers, setLoadingTeachers] = useState(true);
  const [loadingTimetable, setLoadingTimetable] = useState(false);

  // Modal state
  const [showSlotModal, setShowSlotModal] = useState(false);
  const [editingSlot, setEditingSlot] = useState<any>(null); // existing slot or null for new
  const [slotDay, setSlotDay] = useState(DAYS[0]);
  const [slotPeriod, setSlotPeriod] = useState(1);
  const [slotSubject, setSlotSubject] = useState('');
  const [slotSection, setSlotSection] = useState('A');
  const [slotSaving, setSlotSaving] = useState(false);

  // Teacher picker modal
  const [showTeacherPicker, setShowTeacherPicker] = useState(false);
  const [teacherSearch, setTeacherSearch] = useState('');

  useEffect(() => {
    loadTeachers();
  }, []);

  async function loadTeachers() {
    setLoadingTeachers(true);
    const { data, error } = await getAllTeachers();
    if (data) setTeachers(data);
    setLoadingTeachers(false);
  }

  const loadTimetable = useCallback(async () => {
    if (!selectedTeacher) return;
    setLoadingTimetable(true);
    const { data } = await getTimetableForTeacher(selectedTeacher.id);
    setTimetable(data || []);
    setLoadingTimetable(false);
  }, [selectedTeacher]);

  useEffect(() => {
    loadTimetable();
  }, [loadTimetable]);

  function openNewSlot(day: string, periodId: number) {
    // Check if slot already exists
    const existing = timetable.find(
      (s) => s.day === day && s.period === periodId
    );
    setEditingSlot(existing || null);
    setSlotDay(day);
    setSlotPeriod(periodId);
    setSlotSubject(existing?.subject || '');
    setSlotSection(existing?.section || selectedTeacher?.section || 'A');
    setShowSlotModal(true);
  }

  async function saveSlot() {
    if (!slotSubject.trim()) {
      showAlert('Error', 'Please enter a subject name');
      return;
    }
    if (!selectedTeacher) return;
    setSlotSaving(true);
    const { error } = await upsertTimetableSlot({
      teacher_id: selectedTeacher.id,
      day: slotDay,
      period: slotPeriod,
      subject: slotSubject.trim(),
      section: slotSection,
    });
    setSlotSaving(false);
    if (error) {
      showAlert('Error', 'Failed to save timetable slot. Please try again.');
      return;
    }
    setShowSlotModal(false);
    loadTimetable();
  }

  async function handleDeleteSlot() {
    if (!editingSlot?.id) {
      setShowSlotModal(false);
      return;
    }
    showAlert('Delete Slot', `Remove ${editingSlot.subject} on ${slotDay} Period ${slotPeriod}?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          await deleteTimetableSlot(editingSlot.id);
          setShowSlotModal(false);
          loadTimetable();
        },
      },
    ]);
  }

  function getSlot(day: string, periodId: number) {
    return timetable.find((s) => s.day === day && s.period === periodId);
  }

  function getSubjectColor(subject: string) {
    let hash = 0;
    for (let i = 0; i < subject.length; i++) hash = subject.charCodeAt(i) + ((hash << 5) - hash);
    return SUBJECT_COLORS[Math.abs(hash) % SUBJECT_COLORS.length];
  }

  const filteredTeachers = teachers.filter((t) =>
    !teacherSearch ||
    t.name?.toLowerCase().includes(teacherSearch.toLowerCase()) ||
    t.mobile?.includes(teacherSearch)
  );

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {/* Header */}
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} hitSlop={8} style={styles.backBtn}>
          <MaterialIcons name="arrow-back" size={22} color={Colors.white} />
        </Pressable>
        <View style={styles.headerCenter}>
          <Text style={styles.headerTitle}>Timetable Manager</Text>
          <Text style={styles.headerSub}>Assign schedules to teachers</Text>
        </View>
        <MaterialIcons name="table-chart" size={22} color={Colors.accent} />
      </View>

      {/* Teacher Selector */}
      <Pressable style={styles.teacherSelector} onPress={() => setShowTeacherPicker(true)}>
        {selectedTeacher ? (
          <View style={styles.selectedTeacherInfo}>
            <View style={styles.teacherAvatar}>
              <Text style={styles.teacherAvatarText}>
                {selectedTeacher.name?.charAt(0)?.toUpperCase() || 'T'}
              </Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.selectedTeacherName}>{selectedTeacher.name || 'Unnamed Teacher'}</Text>
              <Text style={styles.selectedTeacherSub}>
                {selectedTeacher.mobile}
                {selectedTeacher.section ? ` · Section ${selectedTeacher.section}` : ''}
              </Text>
            </View>
            <MaterialIcons name="swap-horiz" size={20} color={Colors.primary} />
          </View>
        ) : (
          <View style={styles.noTeacherRow}>
            <MaterialIcons name="person-search" size={22} color={Colors.textSecondary} />
            <Text style={styles.noTeacherText}>Select a Teacher</Text>
            <MaterialIcons name="arrow-forward-ios" size={14} color={Colors.textSecondary} />
          </View>
        )}
      </Pressable>

      {/* Loading Teachers */}
      {loadingTeachers && (
        <View style={styles.centerLoader}>
          <ActivityIndicator color={Colors.primary} size="large" />
          <Text style={styles.loadingText}>Loading teachers...</Text>
        </View>
      )}

      {/* No Teacher Selected */}
      {!loadingTeachers && !selectedTeacher && (
        <View style={styles.emptyState}>
          <MaterialIcons name="table-chart" size={60} color={Colors.border} />
          <Text style={styles.emptyTitle}>No Teacher Selected</Text>
          <Text style={styles.emptySub}>Tap above to select a teacher and manage their timetable</Text>
        </View>
      )}

      {/* Timetable Grid */}
      {selectedTeacher && (
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: 40 }}
        >
          {/* Stats bar */}
          {!loadingTimetable && (
            <View style={styles.statsBar}>
              <View style={styles.statItem}>
                <Text style={styles.statValue}>{timetable.length}</Text>
                <Text style={styles.statLabel}>Total Slots</Text>
              </View>
              <View style={styles.statDivider} />
              <View style={styles.statItem}>
                <Text style={styles.statValue}>
                  {new Set(timetable.map((t) => t.subject)).size}
                </Text>
                <Text style={styles.statLabel}>Subjects</Text>
              </View>
              <View style={styles.statDivider} />
              <View style={styles.statItem}>
                <Text style={styles.statValue}>
                  {new Set(timetable.map((t) => t.day)).size}
                </Text>
                <Text style={styles.statLabel}>Days Active</Text>
              </View>
            </View>
          )}

          {loadingTimetable ? (
            <View style={styles.centerLoader}>
              <ActivityIndicator color={Colors.primary} size="large" />
              <Text style={styles.loadingText}>Loading timetable...</Text>
            </View>
          ) : (
            <>
              <Text style={styles.sectionLabel}>Tap any cell to add or edit a period</Text>
              {/* Day-by-day schedule */}
              {DAYS.map((day, di) => (
                <View key={day} style={styles.dayCard}>
                  <View style={styles.dayHeader}>
                    <Text style={styles.dayName}>{day}</Text>
                    <Text style={styles.daySlotCount}>
                      {timetable.filter((s) => s.day === day).length} periods
                    </Text>
                  </View>
                  <View style={styles.periodsGrid}>
                    {PERIODS.map((period) => {
                      const slot = getSlot(day, period.id);
                      const color = slot ? getSubjectColor(slot.subject) : null;
                      return (
                        <Pressable
                          key={period.id}
                          style={({ pressed }) => [
                            styles.periodCell,
                            slot ? { backgroundColor: color + '18', borderColor: color + '60' } : styles.emptyCell,
                            pressed && { opacity: 0.7 },
                          ]}
                          onPress={() => openNewSlot(day, period.id)}
                        >
                          <Text style={styles.periodNum}>H{period.id}</Text>
                          <Text style={styles.periodTime}>{period.label.split(' ')[0]}</Text>
                          {slot ? (
                            <>
                              <View style={[styles.subjectDot, { backgroundColor: color! }]} />
                              <Text style={[styles.subjectName, { color: color! }]} numberOfLines={1}>
                                {slot.subject}
                              </Text>
                              <Text style={styles.slotSection}>§ {slot.section}</Text>
                            </>
                          ) : (
                            <MaterialIcons name="add" size={16} color={Colors.border} />
                          )}
                        </Pressable>
                      );
                    })}
                  </View>
                </View>
              ))}
            </>
          )}
        </ScrollView>
      )}

      {/* ── Teacher Picker Modal ── */}
      <Modal visible={showTeacherPicker} transparent animationType="slide" onRequestClose={() => setShowTeacherPicker(false)}>
        <Pressable style={styles.backdrop} onPress={() => setShowTeacherPicker(false)} />
        <View style={[styles.sheet, { paddingBottom: insets.bottom + 24 }]}>
          <View style={styles.sheetHandle} />
          <Text style={styles.sheetTitle}>Select Teacher</Text>
          <View style={styles.searchBox}>
            <MaterialIcons name="search" size={18} color={Colors.textSecondary} />
            <TextInput
              style={styles.searchInput}
              placeholder="Search by name or mobile..."
              placeholderTextColor={Colors.textLight}
              value={teacherSearch}
              onChangeText={setTeacherSearch}
            />
          </View>
          <FlatList
            data={filteredTeachers}
            keyExtractor={(t) => t.id}
            showsVerticalScrollIndicator={false}
            ListEmptyComponent={
              <Text style={styles.emptyListText}>No teachers found</Text>
            }
            renderItem={({ item }) => (
              <Pressable
                style={[styles.teacherRow, selectedTeacher?.id === item.id && styles.teacherRowActive]}
                onPress={() => {
                  setSelectedTeacher(item);
                  setShowTeacherPicker(false);
                  setTeacherSearch('');
                }}
              >
                <View style={[
                  styles.teacherAvatarSm,
                  selectedTeacher?.id === item.id && { backgroundColor: Colors.primary }
                ]}>
                  <Text style={styles.teacherAvatarSmText}>
                    {item.name?.charAt(0)?.toUpperCase() || 'T'}
                  </Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.teacherRowName}>{item.name || 'Unnamed Teacher'}</Text>
                  <Text style={styles.teacherRowSub}>
                    {item.mobile}
                    {item.section ? ` · Section ${item.section}` : ' · No section assigned'}
                  </Text>
                </View>
                {selectedTeacher?.id === item.id && (
                  <MaterialIcons name="check-circle" size={20} color={Colors.primary} />
                )}
              </Pressable>
            )}
          />
        </View>
      </Modal>

      {/* ── Add/Edit Slot Modal ── */}
      <Modal visible={showSlotModal} transparent animationType="slide" onRequestClose={() => setShowSlotModal(false)}>
        <Pressable style={styles.backdrop} onPress={() => setShowSlotModal(false)} />
        <View style={[styles.sheet, { paddingBottom: insets.bottom + 24 }]}>
          <View style={styles.sheetHandle} />
          <Text style={styles.sheetTitle}>
            {editingSlot ? 'Edit Period' : 'Add Period'}
          </Text>
          <Text style={styles.sheetSub}>
            {slotDay} · Period {slotPeriod} ({PERIODS.find((p) => p.id === slotPeriod)?.label})
          </Text>

          {/* Day Picker */}
          <Text style={styles.fieldLabel}>Day</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipScroll}>
            {DAYS.map((d) => (
              <Pressable
                key={d}
                style={[styles.chip, slotDay === d && styles.chipActive]}
                onPress={() => setSlotDay(d)}
              >
                <Text style={[styles.chipText, slotDay === d && styles.chipTextActive]}>
                  {DAY_SHORT[DAYS.indexOf(d)]}
                </Text>
              </Pressable>
            ))}
          </ScrollView>

          {/* Period Picker */}
          <Text style={styles.fieldLabel}>Period</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipScroll}>
            {PERIODS.map((p) => (
              <Pressable
                key={p.id}
                style={[styles.chip, slotPeriod === p.id && styles.chipActive]}
                onPress={() => setSlotPeriod(p.id)}
              >
                <Text style={[styles.chipText, slotPeriod === p.id && styles.chipTextActive]}>
                  H{p.id}
                </Text>
              </Pressable>
            ))}
          </ScrollView>

          {/* Subject */}
          <Text style={styles.fieldLabel}>Subject Name</Text>
          <TextInput
            style={styles.input}
            value={slotSubject}
            onChangeText={setSlotSubject}
            placeholder="e.g. Data Structures, Physics, Maths..."
            placeholderTextColor={Colors.textLight}
            autoCapitalize="words"
          />

          {/* Section */}
          <Text style={styles.fieldLabel}>Section</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipScroll}>
            {SECTIONS.map((s) => (
              <Pressable
                key={s}
                style={[styles.chip, slotSection === s && styles.chipActive]}
                onPress={() => setSlotSection(s)}
              >
                <Text style={[styles.chipText, slotSection === s && styles.chipTextActive]}>{s}</Text>
              </Pressable>
            ))}
          </ScrollView>

          {/* Action buttons */}
          <View style={styles.modalActions}>
            {editingSlot && (
              <Pressable style={styles.deleteBtn} onPress={handleDeleteSlot}>
                <MaterialIcons name="delete-outline" size={20} color={Colors.error} />
                <Text style={styles.deleteBtnText}>Delete</Text>
              </Pressable>
            )}
            <Pressable
              style={[styles.saveBtn, slotSaving && { opacity: 0.7 }]}
              onPress={saveSlot}
              disabled={slotSaving}
            >
              {slotSaving ? (
                <ActivityIndicator color={Colors.white} size="small" />
              ) : (
                <>
                  <MaterialIcons name="save" size={18} color={Colors.white} />
                  <Text style={styles.saveBtnText}>Save Slot</Text>
                </>
              )}
            </Pressable>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },

  // Header
  header: {
    backgroundColor: Colors.primaryDark, flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: Spacing.md, paddingVertical: Spacing.md, gap: Spacing.sm,
  },
  backBtn: { padding: 4 },
  headerCenter: { flex: 1 },
  headerTitle: { ...Typography.heading3, color: Colors.white },
  headerSub: { ...Typography.small, color: 'rgba(255,255,255,0.65)', marginTop: 2 },

  // Teacher selector
  teacherSelector: {
    backgroundColor: Colors.surface, marginHorizontal: Spacing.md, marginTop: Spacing.md,
    borderRadius: Radius.lg, padding: Spacing.md, ...Shadow.small,
    borderWidth: 1.5, borderColor: Colors.border,
  },
  selectedTeacherInfo: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  teacherAvatar: {
    width: 44, height: 44, borderRadius: Radius.full,
    backgroundColor: Colors.primary, justifyContent: 'center', alignItems: 'center',
  },
  teacherAvatarText: { ...Typography.heading3, color: Colors.white },
  selectedTeacherName: { ...Typography.captionMedium, color: Colors.text },
  selectedTeacherSub: { ...Typography.small, color: Colors.textSecondary, marginTop: 2 },
  noTeacherRow: {
    flexDirection: 'row', alignItems: 'center', gap: Spacing.sm,
  },
  noTeacherText: { ...Typography.body, color: Colors.textSecondary, flex: 1 },

  // Stats bar
  statsBar: {
    flexDirection: 'row', backgroundColor: Colors.surface,
    marginHorizontal: Spacing.md, marginTop: Spacing.sm,
    borderRadius: Radius.lg, ...Shadow.small, overflow: 'hidden',
  },
  statItem: { flex: 1, alignItems: 'center', paddingVertical: Spacing.md },
  statValue: { fontSize: 22, fontWeight: '700', color: Colors.primary },
  statLabel: { ...Typography.small, color: Colors.textSecondary, marginTop: 2 },
  statDivider: { width: 1, backgroundColor: Colors.border, marginVertical: Spacing.sm },

  sectionLabel: {
    ...Typography.small, color: Colors.textSecondary,
    textAlign: 'center', paddingVertical: Spacing.sm,
  },

  // Day card
  dayCard: {
    backgroundColor: Colors.surface, marginHorizontal: Spacing.md, marginBottom: Spacing.md,
    borderRadius: Radius.lg, ...Shadow.small, overflow: 'hidden',
  },
  dayHeader: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    backgroundColor: Colors.primaryDark, paddingHorizontal: Spacing.md, paddingVertical: 10,
  },
  dayName: { ...Typography.captionMedium, color: Colors.white },
  daySlotCount: { ...Typography.small, color: 'rgba(255,255,255,0.6)' },
  periodsGrid: {
    flexDirection: 'row', flexWrap: 'wrap', padding: Spacing.sm, gap: 8,
  },
  periodCell: {
    width: '22%', minHeight: 90, borderRadius: Radius.md,
    alignItems: 'center', justifyContent: 'center', padding: 6,
    borderWidth: 1.5, gap: 3,
  },
  emptyCell: {
    backgroundColor: Colors.surfaceAlt, borderColor: Colors.border,
    borderStyle: 'dashed',
  },
  periodNum: { ...Typography.smallMedium, color: Colors.textSecondary },
  periodTime: { fontSize: 9, color: Colors.textLight, textAlign: 'center' },
  subjectDot: { width: 6, height: 6, borderRadius: 3 },
  subjectName: { fontSize: 10, fontWeight: '700', textAlign: 'center' },
  slotSection: { fontSize: 9, color: Colors.textLight },

  // Empty / loading states
  centerLoader: { padding: 60, alignItems: 'center', gap: 12 },
  loadingText: { ...Typography.body, color: Colors.textSecondary },
  emptyState: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 40, gap: 12 },
  emptyTitle: { ...Typography.heading3, color: Colors.textSecondary },
  emptySub: { ...Typography.body, color: Colors.textLight, textAlign: 'center' },
  emptyListText: { ...Typography.body, color: Colors.textSecondary, textAlign: 'center', padding: 24 },

  // Backdrop / Sheet
  backdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.5)' },
  sheet: {
    position: 'absolute', bottom: 0, left: 0, right: 0,
    backgroundColor: Colors.surface,
    borderTopLeftRadius: Radius.xxl, borderTopRightRadius: Radius.xxl,
    padding: Spacing.lg, maxHeight: '88%', ...Shadow.large,
  },
  sheetHandle: { width: 40, height: 4, borderRadius: 2, backgroundColor: Colors.border, alignSelf: 'center', marginBottom: Spacing.md },
  sheetTitle: { ...Typography.heading3, color: Colors.text, marginBottom: 4 },
  sheetSub: { ...Typography.body, color: Colors.textSecondary, marginBottom: Spacing.md },

  // Teacher picker
  searchBox: {
    flexDirection: 'row', alignItems: 'center', gap: Spacing.sm,
    backgroundColor: Colors.background, borderRadius: Radius.md,
    borderWidth: 1.5, borderColor: Colors.border,
    paddingHorizontal: Spacing.sm, marginBottom: Spacing.md,
  },
  searchInput: { flex: 1, ...Typography.body, color: Colors.text, paddingVertical: 10 },
  teacherRow: {
    flexDirection: 'row', alignItems: 'center', gap: Spacing.sm,
    paddingVertical: Spacing.md, borderBottomWidth: 1, borderBottomColor: Colors.border,
  },
  teacherRowActive: { backgroundColor: Colors.surfaceAlt, marginHorizontal: -Spacing.md, paddingHorizontal: Spacing.md },
  teacherAvatarSm: {
    width: 40, height: 40, borderRadius: Radius.full,
    backgroundColor: Colors.surfaceAlt, justifyContent: 'center', alignItems: 'center',
  },
  teacherAvatarSmText: { ...Typography.captionMedium, color: Colors.primary },
  teacherRowName: { ...Typography.captionMedium, color: Colors.text },
  teacherRowSub: { ...Typography.small, color: Colors.textSecondary, marginTop: 2 },

  // Slot modal fields
  fieldLabel: { ...Typography.smallMedium, color: Colors.textSecondary, marginBottom: 6, marginTop: Spacing.sm },
  chipScroll: { marginBottom: 4 },
  chip: {
    paddingHorizontal: 14, paddingVertical: 8,
    borderRadius: Radius.full, backgroundColor: Colors.surfaceAlt,
    marginRight: 8, borderWidth: 1.5, borderColor: Colors.border,
  },
  chipActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  chipText: { ...Typography.captionMedium, color: Colors.textSecondary },
  chipTextActive: { color: Colors.white },
  input: {
    backgroundColor: Colors.background, borderRadius: Radius.md,
    borderWidth: 1.5, borderColor: Colors.border,
    paddingHorizontal: Spacing.md, paddingVertical: 12,
    ...Typography.body, color: Colors.text, marginBottom: 4,
  },
  modalActions: {
    flexDirection: 'row', gap: Spacing.sm, marginTop: Spacing.md,
  },
  deleteBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    borderWidth: 1.5, borderColor: Colors.error, borderRadius: Radius.md,
    paddingHorizontal: Spacing.md, height: 50, justifyContent: 'center',
  },
  deleteBtnText: { ...Typography.buttonSm, color: Colors.error },
  saveBtn: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 8, backgroundColor: Colors.primary, borderRadius: Radius.md, height: 50,
    ...Shadow.small,
  },
  saveBtnText: { ...Typography.button, color: Colors.white },
});
