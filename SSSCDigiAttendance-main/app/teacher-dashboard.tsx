import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Text, StyleSheet, ScrollView, Pressable, ActivityIndicator,
  RefreshControl, Modal, TextInput,
} from 'react-native';
import { useRouter, Redirect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { Colors, Typography, Spacing, Radius, Shadow } from '@/constants/theme';
import { SECTIONS, SECTION_COLORS, getTodayDate, PERIODS, getCurrentPeriod, getTodayDay } from '@/constants/config';
import { getAllSectionStats, getStudentsBySection, createTeacherAssignment, getTimetableForTeacherOnDay, changeTeacherPassword, generateTeacherOtp, verifyTeacherOtp } from '@/services/database';
import { useApp } from '@/hooks/useApp';
import { useAlert } from '@/template';

export default function TeacherDashboardScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { session, logout, loading: authLoading } = useApp();
  const { showAlert } = useAlert();

  const [stats, setStats] = useState<Record<string, any>>({});
  const [sectionCounts, setSectionCounts] = useState<Record<string, number>>({});
  const [dataLoading, setDataLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [showAssign, setShowAssign] = useState(false);
  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [passwordStep, setPasswordStep] = useState<'request' | 'verify' | 'change'>('request');
  const [passwordOtp, setPasswordOtp] = useState('');
  const [passwordOtpLoading, setPasswordOtpLoading] = useState(false);
  const [assignStaffName, setAssignStaffName] = useState('');
  const [assignLoading, setAssignLoading] = useState(false);
  const [updateLoading, setUpdateLoading] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [generatedOtp, setGeneratedOtp] = useState<string | null>(null);
  const [currentSlot, setCurrentSlot] = useState<any>(null);

  const today = getTodayDate();

  const loadData = useCallback(async () => {
    const teacherSection = session?.section as string | undefined;
    const visibleSections = teacherSection ? [teacherSection] : [];
    if (visibleSections.length === 0) {
      setDataLoading(false);
      setRefreshing(false);
      return;
    }

    const [statsRes, ...countResults] = await Promise.all([
      getAllSectionStats(today),
      ...visibleSections.map((s) => getStudentsBySection(s)),
    ]);
    if (statsRes.data) setStats(statsRes.data);
    const counts: Record<string, number> = {};
    visibleSections.forEach((s, i) => { counts[s] = countResults[i]?.data?.length || 0; });
    setSectionCounts(counts);

    // Fetch current timetable slot
    if (session?.id) {
      const day = getTodayDay();
      const period = getCurrentPeriod();
      if (period) {
        const ttRes = await getTimetableForTeacherOnDay(session.id, day);
        if (ttRes.data) {
          const active = ttRes.data.find((s: any) => s.period === period);
          setCurrentSlot(active || null);
        }
      }
    }
    setDataLoading(false);
    setRefreshing(false);
  }, [session, today]);

  useEffect(() => {
    if (authLoading || !session || session.role !== 'teacher') return;
    setDataLoading(true);
    loadData();
  }, [loadData, authLoading, session]);

  if (authLoading) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
        <ActivityIndicator size="large" color={Colors.primary} />
      </View>
    );
  }
  
  if (!session || session.role !== 'teacher') {
    return <Redirect href="/" />;
  }
  const teacherSection = session?.section as string | undefined;
  const assignedPeriods: number[] = (session?.assigned_periods as number[]) || [];
  // Only show the ASSIGNED section — empty if no section assigned yet
  const visibleSections = teacherSection ? [teacherSection] : [];

  const totalPresent = visibleSections.reduce((a, s) => a + (stats[s.replace(/^SEC-/, '')]?.present || 0), 0);
  const totalAbsent = visibleSections.reduce((a, s) => a + (stats[s.replace(/^SEC-/, '')]?.absent || 0), 0);
  const totalOD = visibleSections.reduce((a, s) => a + (stats[s.replace(/^SEC-/, '')]?.od || 0), 0);
  const totalStudents = Object.values(sectionCounts).reduce((a, v) => a + v, 0);

  async function handleAssignStaff() {
    if (!assignStaffName.trim()) {
      showAlert('Error', 'Please enter the alternate staff member name');
      return;
    }
    if (!session?.id) return;
    setAssignLoading(true);
    const { data, error } = await createTeacherAssignment(session.id as string, assignStaffName.trim());
    setAssignLoading(false);
    if (error || !data) {
      showAlert('Error', 'Could not create assignment. Please try again.');
      return;
    }
    setGeneratedOtp(data.otp);
  }

  async function handleSendPasswordOtp() {
    if (!session?.id || !session?.mobile) return;
    setPasswordOtpLoading(true);
    const { otp, error } = await generateTeacherOtp(session.id, session.mobile);
    setPasswordOtpLoading(false);
    if (error) {
      showAlert('Error', 'Failed to generate OTP');
      return;
    }
    setPasswordStep('verify');
    showAlert('OTP Sent', `A verification code has been sent to ${session.mobile}.\n\n(For demo: ${otp})`);
  }

  async function handleVerifyPasswordOtp() {
    if (!session?.id || !passwordOtp.trim()) {
      showAlert('Error', 'Please enter the OTP');
      return;
    }
    setPasswordOtpLoading(true);
    const { error } = await verifyTeacherOtp(session.id, passwordOtp.trim());
    setPasswordOtpLoading(false);
    if (error) {
      showAlert('Error', 'Invalid or expired OTP');
      return;
    }
    setPasswordStep('change');
  }

  async function handlePasswordChange() {
    if (!newPassword.trim() || !confirmPassword.trim()) {
      showAlert('Error', 'Please fill in both fields');
      return;
    }
    if (newPassword !== confirmPassword) {
      showAlert('Error', 'Passwords do not match');
      return;
    }
    if (newPassword.length < 4) {
      showAlert('Error', 'Password must be at least 4 characters');
      return;
    }

    setUpdateLoading(true);
    const { error } = await changeTeacherPassword(session!.id, newPassword.trim());
    setUpdateLoading(false);

    if (error) {
      showAlert('Error', 'Failed to update password');
    } else {
      showAlert('Success', 'Password updated successfully');
      setShowPasswordModal(false);
      setNewPassword('');
      setConfirmPassword('');
    }
  }

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {/* Header */}
      <View style={styles.header}>
        <Pressable onPress={() => showAlert('Logout', 'Are you sure?', [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Logout', style: 'destructive', onPress: logout },
        ])} hitSlop={8} style={styles.logoutBtn}>
          <MaterialIcons name="logout" size={22} color={Colors.white} />
        </Pressable>
        <View style={styles.headerCenter}>
          <Text style={styles.headerTitle}>Teacher Dashboard</Text>
          <Text style={styles.headerSub}>
            {session?.name || 'Teacher'}
            {teacherSection ? ` · Section ${teacherSection}` : ''}
            {' · '}{new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}
          </Text>
        </View>
        <View style={styles.headerActions}>
          <Pressable
            onPress={() => { 
              setShowPasswordModal(true); 
              setPasswordStep('request');
              setPasswordOtp('');
              setNewPassword(''); 
              setConfirmPassword(''); 
            }}
            hitSlop={8}
            style={styles.headerActionBtn}
          >
            <MaterialIcons name="lock" size={20} color={Colors.white} />
          </Pressable>
          <Pressable
            onPress={() => { setShowAssign(true); setGeneratedOtp(null); setAssignStaffName(''); }}
            hitSlop={8}
            style={styles.headerActionBtn}
          >
            <MaterialIcons name="supervised-user-circle" size={24} color={Colors.accent} />
          </Pressable>
          <Pressable
            onPress={() => router.push('/live-monitor')}
            hitSlop={8}
            style={styles.headerActionBtn}
          >
            <View style={styles.liveIndicator}>
              <MaterialIcons name="sensors" size={20} color={Colors.white} />
              <View style={styles.liveDot} />
            </View>
          </Pressable>
        </View>
      </View>

      {/* Assigned section/period banner */}
      {currentSlot ? (
        <Pressable 
          style={[styles.assignmentBanner, { backgroundColor: '#ECFDF5', borderBottomColor: '#10B981' }]}
          onPress={() => router.push({ pathname: '/teacher-section', params: { section: currentSlot.section } })}
        >
          <MaterialIcons name="stars" size={18} color="#059669" />
          <View style={{ flex: 1 }}>
            <Text style={[styles.assignmentText, { color: '#065F46' }]}>
              Current Class: <Text style={{ fontWeight: '800' }}>Section {currentSlot.section}</Text> • {currentSlot.subject}
            </Text>
            <Text style={{ fontSize: 10, color: '#059669' }}>Period {currentSlot.period} (Active Now)</Text>
          </View>
          <MaterialIcons name="chevron-right" size={20} color="#059669" />
        </Pressable>
      ) : teacherSection ? (
        <View style={styles.assignmentBanner}>
          <MaterialIcons name="assignment-ind" size={16} color={Colors.primary} />
          <Text style={styles.assignmentText}>
            Assigned: Section {teacherSection}
            {assignedPeriods.length > 0 ? ` · Periods: ${assignedPeriods.map((p) => `H${p}`).join(', ')}` : ''}
          </Text>
        </View>
      ) : (
        // ── No section assigned — block access ──
        <View style={styles.noSectionContainer}>
          <MaterialIcons name="assignment-late" size={72} color={Colors.border} />
          <Text style={styles.noSectionTitle}>No Section Assigned</Text>
          <Text style={styles.noSectionSub}>
            {`Your account has not been assigned a section yet.\nPlease contact your admin to get your section assigned.`}
          </Text>
          <View style={styles.noSectionInfoBox}>
            <MaterialIcons name="info-outline" size={16} color={Colors.info} />
            <Text style={styles.noSectionInfoText}>
              Admin can assign your section from the{' '}
              <Text style={{ fontWeight: '700' }}>Admin Dashboard → Register Users → Teacher</Text>.
            </Text>
          </View>
          <Pressable style={styles.noSectionLogoutBtn} onPress={() => showAlert('Logout', 'Are you sure?', [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Logout', style: 'destructive', onPress: logout },
          ])}>
            <MaterialIcons name="logout" size={18} color={Colors.white} />
            <Text style={styles.noSectionLogoutText}>Logout</Text>
          </Pressable>
        </View>
      )}

      <ScrollView
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); loadData(); }} tintColor={Colors.primary} />}
        contentContainerStyle={{ paddingBottom: 30 }}
      >
        {/* Summary */}
        <View style={styles.summaryCard}>
          <Text style={styles.summaryTitle}>Today's Summary</Text>
          <View style={styles.summaryRow}>
            <SumStat value={totalStudents} label="Total" color={Colors.primary} icon="groups" />
            <SumStat value={totalPresent} label="Present" color={Colors.present} icon="check-circle" />
            <SumStat value={totalAbsent} label="Absent" color={Colors.absent} icon="cancel" />
            <SumStat value={totalOD} label="On Duty" color={Colors.od} icon="work" />
          </View>
        </View>

        {/* Period schedule reminder */}
        {assignedPeriods.length > 0 ? (
          <View style={styles.scheduleCard}>
            <Text style={styles.scheduleTitle}>Your Periods Today</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.scheduleRow}>
              {PERIODS.filter((p) => assignedPeriods.includes(p.id)).map((p) => (
                <View key={p.id} style={styles.scheduleChip}>
                  <Text style={styles.scheduleChipNum}>H{p.id}</Text>
                  <Text style={styles.scheduleChipTime}>{p.label}</Text>
                </View>
              ))}
            </ScrollView>
          </View>
        ) : null}

        {/* Section heading */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionHeaderText}>
            {teacherSection ? `Section ${teacherSection}` : 'All Sections'}
          </Text>
          <Text style={styles.sectionHeaderSub}>
            {visibleSections.length} section{visibleSections.length > 1 ? 's' : ''} · Tap to manage
          </Text>
        </View>

        {dataLoading ? (
          <ActivityIndicator color={Colors.primary} style={{ margin: 40 }} />
        ) : (
          <View style={styles.grid}>
            {visibleSections.map((section) => {
              const normalizedSection = section.replace(/^SEC-/, '');
              const s = stats[normalizedSection] || { present: 0, absent: 0, od: 0 };
              const total = sectionCounts[section] || 0;
              const color = SECTION_COLORS[normalizedSection] || Colors.primary;
              const presentPct = total > 0 ? Math.round((s.present / total) * 100) : 0;

              return (
                <Pressable
                  key={section}
                  style={({ pressed }) => [
                    styles.sectionCard,
                    teacherSection ? styles.sectionCardFull : styles.sectionCardHalf,
                    pressed && { opacity: 0.85 },
                  ]}
                  onPress={() => router.push({ pathname: '/teacher-section', params: { section } })}
                >
                  <View style={[styles.sectionLetter, { backgroundColor: color }]}>
                    <Text style={styles.sectionLetterText}>{normalizedSection}</Text>
                  </View>
                  <Text style={styles.sectionCardTitle}>Section {normalizedSection}</Text>
                  <Text style={styles.sectionCardTotal}>{total} students</Text>
                  <View style={styles.miniBar}>
                    <View style={[styles.miniBarFill, { flex: s.present, backgroundColor: Colors.present }]} />
                    <View style={[styles.miniBarFill, { flex: s.absent, backgroundColor: Colors.absent }]} />
                    <View style={[styles.miniBarFill, { flex: s.od, backgroundColor: Colors.od }]} />
                    <View style={[styles.miniBarFill, { flex: Math.max(0, total - s.present - s.absent - s.od), backgroundColor: Colors.border }]} />
                  </View>
                  <Text style={[styles.presentPct, { color: presentPct >= 75 ? Colors.present : Colors.absent }]}>
                    {presentPct}% present
                  </Text>
                  <View style={styles.sectionStats}>
                    <Text style={[styles.statChip, { color: Colors.present }]}>P:{s.present}</Text>
                    <Text style={[styles.statChip, { color: Colors.absent }]}>A:{s.absent}</Text>
                    <Text style={[styles.statChip, { color: Colors.od }]}>OD:{s.od}</Text>
                  </View>
                  <View style={styles.manageRow}>
                    <Text style={[styles.manageText, { color }]}>Manage</Text>
                    <MaterialIcons name="arrow-forward" size={13} color={color} />
                  </View>
                </Pressable>
              );
            })}
          </View>
        )}
      </ScrollView>

      {/* Assign Staff Modal */}
      <Modal visible={showAssign} transparent animationType="slide" onRequestClose={() => setShowAssign(false)}>
        <Pressable style={styles.modalBackdrop} onPress={() => setShowAssign(false)} />
        <View style={[styles.modalSheet, { paddingBottom: insets.bottom + 24 }]}>
          <View style={styles.modalHandle} />
          <Text style={styles.modalTitle}>Assign Alternate Staff</Text>
          <Text style={styles.modalSub}>
            Going on leave? Assign a substitute staff member. Share the generated OTP with them so they can login as your replacement.
          </Text>

          {!generatedOtp ? (
            <>
              <Text style={styles.inputLabel}>Alternate Staff Name</Text>
              <TextInput
                style={styles.textInput}
                value={assignStaffName}
                onChangeText={setAssignStaffName}
                placeholder="e.g. Mr. Ramesh Kumar"
                placeholderTextColor={Colors.textLight}
              />
              <Pressable
                style={[styles.generateBtn, assignLoading && { opacity: 0.7 }]}
                onPress={handleAssignStaff}
                disabled={assignLoading}
              >
                {assignLoading ? <ActivityIndicator color={Colors.white} /> : (
                  <>
                    <MaterialIcons name="key" size={20} color={Colors.white} />
                    <Text style={styles.generateBtnText}>Generate OTP</Text>
                  </>
                )}
              </Pressable>
            </>
          ) : (
            <View style={styles.otpResult}>
              <MaterialIcons name="check-circle" size={40} color={Colors.success} />
              <Text style={styles.otpResultLabel}>OTP for {assignStaffName}</Text>
              <Text style={styles.otpResultValue}>{generatedOtp}</Text>
              <Text style={styles.otpResultSub}>Share this OTP with {assignStaffName}.{'\n'}Valid for 8 hours.</Text>
              <View style={styles.otpInstructions}>
                <MaterialIcons name="info-outline" size={15} color={Colors.textSecondary} />
                <Text style={styles.otpInstructionsText}>
                  Staff should go to Teacher Login → Alternative Staff → enter your mobile number and this OTP.
                </Text>
              </View>
            </View>
          )}

          <Pressable style={styles.cancelBtn} onPress={() => setShowAssign(false)}>
            <Text style={styles.cancelText}>{generatedOtp ? 'Done' : 'Cancel'}</Text>
          </Pressable>
        </View>
      </Modal>

      {/* Change Password Modal */}
      <Modal visible={showPasswordModal} transparent animationType="slide" onRequestClose={() => setShowPasswordModal(false)}>
        <Pressable style={styles.modalBackdrop} onPress={() => setShowPasswordModal(false)} />
        <View style={[styles.modalSheet, { paddingBottom: insets.bottom + 24 }]}>
          <View style={styles.modalHandle} />
          <Text style={styles.modalTitle}>Change Password</Text>
          <Text style={styles.modalSub}>
            {passwordStep === 'request' && 'Verify your mobile number to change your password.'}
            {passwordStep === 'verify' && 'Enter the 6-digit OTP sent to your mobile.'}
            {passwordStep === 'change' && 'Set a new password for your account.'}
          </Text>

          {passwordStep === 'request' && (
            <View style={styles.otpStepWrap}>
              <View style={styles.infoBox}>
                <MaterialIcons name="phone-android" size={20} color={Colors.primary} />
                <Text style={styles.infoText}>OTP will be sent to your registered mobile: {session?.mobile || 'N/A'}</Text>
              </View>
              <Pressable style={styles.generateBtn} onPress={handleSendPasswordOtp} disabled={passwordOtpLoading}>
                {passwordOtpLoading ? <ActivityIndicator color={Colors.white} /> : (
                  <Text style={styles.generateBtnText}>Send OTP</Text>
                )}
              </Pressable>
            </View>
          )}

          {passwordStep === 'verify' && (
            <View style={styles.otpStepWrap}>
              <TextInput
                style={styles.textInput}
                value={passwordOtp}
                onChangeText={setPasswordOtp}
                placeholder="6-digit OTP"
                keyboardType="number-pad"
                maxLength={6}
                placeholderTextColor={Colors.textLight}
              />
              <Pressable style={styles.generateBtn} onPress={handleVerifyPasswordOtp} disabled={passwordOtpLoading}>
                {passwordOtpLoading ? <ActivityIndicator color={Colors.white} /> : (
                  <Text style={styles.generateBtnText}>Verify OTP</Text>
                )}
              </Pressable>
            </View>
          )}

          {passwordStep === 'change' && (
            <>
              <View style={styles.editField}>
                <Text style={styles.editLabel}>New Password</Text>
                <TextInput
                  style={styles.textInput}
                  value={newPassword}
                  onChangeText={setNewPassword}
                  placeholder="Min 4 characters"
                  secureTextEntry
                  placeholderTextColor={Colors.textLight}
                />
              </View>

              <View style={styles.editField}>
                <Text style={styles.editLabel}>Confirm Password</Text>
                <TextInput
                  style={styles.textInput}
                  value={confirmPassword}
                  onChangeText={setConfirmPassword}
                  placeholder="Re-enter password"
                  secureTextEntry
                  placeholderTextColor={Colors.textLight}
                />
              </View>

              <Pressable 
                style={[styles.generateBtn, { backgroundColor: Colors.primary }, updateLoading && { opacity: 0.7 }]} 
                onPress={handlePasswordChange}
                disabled={updateLoading}
              >
                {updateLoading ? <ActivityIndicator color={Colors.white} /> : (
                  <Text style={styles.generateBtnText}>Update Password</Text>
                )}
              </Pressable>
            </>
          )}

          <Pressable style={styles.cancelBtn} onPress={() => setShowPasswordModal(false)}>
            <Text style={styles.cancelText}>Cancel</Text>
          </Pressable>
        </View>
      </Modal>
    </View>
  );
}

function SumStat({ value, label, color, icon }: { value: number; label: string; color: string; icon: string }) {
  return (
    <View style={styles.sumStat}>
      <MaterialIcons name={icon as any} size={20} color={color} />
      <Text style={[styles.sumValue, { color }]}>{value}</Text>
      <Text style={styles.sumLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  header: {
    backgroundColor: '#1B7F4A', flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: Spacing.md, paddingVertical: Spacing.md, gap: Spacing.sm,
  },
  headerCenter: { flex: 1 },
  logoutBtn: { padding: 4 },
  headerTitle: { ...Typography.heading3, color: Colors.white },
  headerSub: { ...Typography.small, color: 'rgba(255,255,255,0.7)', marginTop: 2 },
  assignmentBanner: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: Colors.accentLight + '40',
    paddingHorizontal: Spacing.md, paddingVertical: 8,
    borderBottomWidth: 1, borderBottomColor: Colors.accent + '30',
  },
  assignmentText: { ...Typography.captionMedium, color: Colors.primaryDark },
  summaryCard: {
    backgroundColor: Colors.surface, margin: Spacing.md,
    borderRadius: Radius.xl, padding: Spacing.lg, ...Shadow.medium,
  },
  summaryTitle: { ...Typography.heading4, color: Colors.text, marginBottom: Spacing.md },
  summaryRow: { flexDirection: 'row', justifyContent: 'space-around' },
  sumStat: { alignItems: 'center', gap: 4 },
  sumValue: { fontSize: 24, fontWeight: '700' },
  sumLabel: { ...Typography.small, color: Colors.textSecondary },
  scheduleCard: {
    backgroundColor: Colors.surface, marginHorizontal: Spacing.md, marginBottom: Spacing.sm,
    borderRadius: Radius.lg, padding: Spacing.md, ...Shadow.small,
  },
  scheduleTitle: { ...Typography.captionMedium, color: Colors.text, marginBottom: 8 },
  scheduleRow: { flexDirection: 'row', gap: 8 },
  scheduleChip: {
    backgroundColor: Colors.primary + '15', borderRadius: Radius.md,
    paddingHorizontal: 12, paddingVertical: 8, borderWidth: 1, borderColor: Colors.primary + '30',
    alignItems: 'center',
  },
  scheduleChipNum: { ...Typography.captionMedium, color: Colors.primary },
  scheduleChipTime: { ...Typography.small, color: Colors.textSecondary, marginTop: 2 },
  sectionHeader: {
    paddingHorizontal: Spacing.md, marginBottom: Spacing.sm,
    flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between',
  },
  sectionHeaderText: { ...Typography.heading4, color: Colors.text },
  sectionHeaderSub: { ...Typography.small, color: Colors.textSecondary },
  grid: { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: Spacing.sm },
  sectionCard: {
    backgroundColor: Colors.surface, margin: 6,
    borderRadius: Radius.lg, padding: Spacing.md, ...Shadow.small,
  },
  sectionCardHalf: { width: '45%' },
  sectionCardFull: { width: '92%', marginHorizontal: Spacing.md },
  sectionLetter: {
    width: 48, height: 48, borderRadius: Radius.md,
    justifyContent: 'center', alignItems: 'center', marginBottom: 8,
  },
  sectionLetterText: { fontSize: 22, fontWeight: '800', color: Colors.white },
  sectionCardTitle: { ...Typography.captionMedium, color: Colors.text },
  sectionCardTotal: { ...Typography.small, color: Colors.textSecondary, marginBottom: 6 },
  miniBar: { flexDirection: 'row', height: 4, borderRadius: 2, overflow: 'hidden', marginBottom: 4 },
  miniBarFill: { height: 4 },
  presentPct: { ...Typography.smallMedium, marginBottom: 4 },
  sectionStats: { flexDirection: 'row', gap: 8 },
  statChip: { ...Typography.small, fontWeight: '600' },
  manageRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 8 },
  manageText: { ...Typography.small, fontWeight: '600' },

  // Modal
  modalBackdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.5)' },
  modalSheet: {
    position: 'absolute', bottom: 0, left: 0, right: 0,
    backgroundColor: Colors.surface,
    borderTopLeftRadius: Radius.xxl, borderTopRightRadius: Radius.xxl,
    padding: Spacing.lg, maxHeight: '80%', ...Shadow.large,
  },
  modalHandle: { width: 40, height: 4, borderRadius: 2, backgroundColor: Colors.border, alignSelf: 'center', marginBottom: Spacing.md },
  modalTitle: { ...Typography.heading3, color: Colors.text, marginBottom: 4 },
  modalSub: { ...Typography.body, color: Colors.textSecondary, marginBottom: Spacing.lg, lineHeight: 22 },
  inputLabel: { ...Typography.captionMedium, color: Colors.text, marginBottom: 6 },
  textInput: {
    backgroundColor: Colors.background, borderRadius: Radius.md,
    borderWidth: 1.5, borderColor: Colors.border, padding: 12,
    fontSize: 16, color: Colors.text, marginBottom: Spacing.md,
  },
  generateBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 10, backgroundColor: '#7C3AED', borderRadius: Radius.lg, height: 50,
    marginBottom: Spacing.sm, ...Shadow.small,
  },
  generateBtnText: { ...Typography.button, color: Colors.white },
  otpResult: { alignItems: 'center', gap: 10, paddingVertical: Spacing.md },
  otpResultLabel: { ...Typography.captionMedium, color: Colors.textSecondary },
  otpResultValue: { fontSize: 36, fontWeight: '800', color: '#4C1D95', letterSpacing: 8 },
  otpResultSub: { ...Typography.body, color: Colors.textSecondary, textAlign: 'center', lineHeight: 22 },
  otpInstructions: {
    flexDirection: 'row', gap: 8, alignItems: 'flex-start',
    backgroundColor: Colors.surfaceAlt, borderRadius: Radius.md, padding: Spacing.md,
  },
  otpInstructionsText: { ...Typography.small, color: Colors.textSecondary, flex: 1, lineHeight: 18 },
  cancelBtn: { height: 44, justifyContent: 'center', alignItems: 'center' },
  cancelText: { ...Typography.bodyMedium, color: Colors.textSecondary },

  // No-section-assigned screen
  noSectionContainer: {
    flex: 1, alignItems: 'center', justifyContent: 'center',
    padding: Spacing.xl, gap: Spacing.md,
    backgroundColor: Colors.background,
  },
  noSectionTitle: { ...Typography.heading2, color: Colors.text },
  noSectionSub: {
    ...Typography.body, color: Colors.textSecondary,
    textAlign: 'center', lineHeight: 24,
  },
  noSectionInfoBox: {
    flexDirection: 'row', gap: 10, alignItems: 'flex-start',
    backgroundColor: Colors.infoLight, borderRadius: Radius.md,
    padding: Spacing.md, borderLeftWidth: 3, borderLeftColor: Colors.info,
    alignSelf: 'stretch',
  },
  noSectionInfoText: { ...Typography.caption, color: Colors.text, flex: 1, lineHeight: 20 },
  noSectionLogoutBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: Colors.absent, borderRadius: Radius.lg,
    paddingHorizontal: Spacing.xl, paddingVertical: 14,
    marginTop: Spacing.sm, ...Shadow.small,
  },
  noSectionLogoutText: { ...Typography.button, color: Colors.white },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  headerActionBtn: { padding: 4 },
  editField: { marginBottom: Spacing.sm },
  editLabel: { ...Typography.captionMedium, color: Colors.text, marginBottom: 6 },
  otpStepWrap: { marginVertical: Spacing.md },
  infoBox: {
    flexDirection: 'row', gap: 10, alignItems: 'center',
    backgroundColor: Colors.infoLight, borderRadius: Radius.md,
    padding: Spacing.md, borderLeftWidth: 3, borderLeftColor: Colors.info,
    marginBottom: Spacing.lg,
  },
  infoText: { ...Typography.caption, color: Colors.text, flex: 1, lineHeight: 20 },
  liveIndicator: {
    position: 'relative',
    padding: 2,
  },
  liveDot: {
    position: 'absolute',
    top: 0,
    right: 0,
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#EF4444',
  },
});
