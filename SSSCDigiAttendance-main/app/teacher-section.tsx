import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Text, StyleSheet, ScrollView, Pressable, ActivityIndicator,
  RefreshControl, Modal, TextInput, Linking,
} from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { Colors, Typography, Spacing, Radius, Shadow } from '@/constants/theme';
import { PERIODS, SECTION_COLORS, getTodayDate, getCurrentPeriod, getTodayDay, isPeriodGraceOver } from '@/constants/config';
import {
  getSectionStudentsWithAttendance, submitTeacherAttendance, getTeacherSubmissions, updateStudent,
  getStudentAttendanceStats, updateAttendanceApproval,
  markAttendance, checkTimetableAccess, autoMarkSectionAbsent,
  generateTeacherOtp, verifyTeacherOtp, getAttendanceByDateRange,
} from '@/services/database';
import { exportAttendanceToCSV } from '@/services/exportService';
import { useApp } from '@/hooks/useApp';
import { useAlert } from '@/template';

export default function TeacherSectionScreen() {
  const router = useRouter();
  const { section } = useLocalSearchParams<{ section: string }>();
  const insets = useSafeAreaInsets();
  const { session } = useApp();
  const { showAlert } = useAlert();
  const [selectedPeriod, setSelectedPeriod] = useState(getCurrentPeriod() || 1);
  const [students, setStudents] = useState<any[]>([]);
  const [submissions, setSubmissions] = useState<number[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [editStudent, setEditStudent] = useState<any>(null);
  const [editForm, setEditForm] = useState<any>({});
  const [showEdit, setShowEdit] = useState(false);
  const [studentStats, setStudentStats] = useState<Record<string, { monthlyPct: number; overallPct: number }>>({});
  const [timetableAccess, setTimetableAccess] = useState<{ allowed: boolean; message?: string; subject?: string } | null>(null);
  const [timetableLoading, setTimetableLoading] = useState(true);

  // Absent detail modal
  const [showAbsentDetail, setShowAbsentDetail] = useState(false);
  const [selectedAbsent, setSelectedAbsent] = useState<any>(null);
  const [approvingId, setApprovingId] = useState<string | null>(null);

  // ── Attendance Edit Modal (Teacher only) ──
  const [showAttEdit, setShowAttEdit] = useState(false);
  const [attEditStudent, setAttEditStudent] = useState<any>(null);
  const [attEditStatus, setAttEditStatus] = useState<'present' | 'absent' | 'od'>('present');
  const [attEditReason, setAttEditReason] = useState('');
  const [attEditVenue, setAttEditVenue] = useState('');
  const [attEditApplyAll, setAttEditApplyAll] = useState(false);
  const [attEditSaving, setAttEditSaving] = useState(false);

  // ── OTP Verification State ──
  const [showOtpModal, setShowOtpModal] = useState(false);
  const [otpValue, setOtpValue] = useState('');
  const [verifyingOtp, setVerifyingOtp] = useState(false);
  
  // ── Export Report State ──
  const [showExportModal, setShowExportModal] = useState(false);
  const [exportStartDate, setExportStartDate] = useState(() => {
    const d = new Date();
    d.setDate(1);
    return d.toISOString().split('T')[0];
  });
  const [exportEndDate, setExportEndDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [exporting, setExporting] = useState(false);

  const today = getTodayDate();
  const normalizedSection = (section || 'A').replace(/^SEC-/, '');
  const color = SECTION_COLORS[normalizedSection] || SECTION_COLORS['A'] || Colors.primary;

  // ── Timetable access guard ──
  useEffect(() => {
    async function verifyTimetable() {
      if (!session || !section) return;
      setTimetableLoading(true);
      const res = await checkTimetableAccess(session.id, section, getTodayDay(), selectedPeriod);
      setTimetableAccess({
        allowed: res.allowed,
        message: res.message,
        subject: res.data?.subject
      });
      setTimetableLoading(false);
    }
    verifyTimetable();
  }, [session, section, selectedPeriod]);

  const loadData = useCallback(async () => {
    if (!section) return;
    const [stuRes, subRes] = await Promise.all([
      getSectionStudentsWithAttendance(section, today, selectedPeriod),
      getTeacherSubmissions(section, today),
    ]);

    // --- Automatic Absent Marking (3 min Grace) ---
    if (today === getTodayDate() && isPeriodGraceOver(selectedPeriod)) {
      const unmarked = (stuRes.data || []).filter((s: any) => !s.attendance);
      if (unmarked.length > 0) {
        console.log(`[TeacherSection] Auto-marking ${unmarked.length} students as Absent (Grace Period Over)`);
        await autoMarkSectionAbsent(section, today, selectedPeriod);
        // Re-load students after auto-mark
        const refreshedStu = await getSectionStudentsWithAttendance(section, today, selectedPeriod);
        if (refreshedStu.data) stuRes.data = refreshedStu.data;
      }
    }

    if (stuRes.data) {
      setStudents(stuRes.data);
    }
    if (subRes.data) setSubmissions(subRes.data.map((s: any) => s.period));
    setLoading(false);
    setRefreshing(false);
  }, [section, today, selectedPeriod]);

  useEffect(() => { loadData(); }, [loadData]);

  // ── Section access guard ──
  const assignedSection = session?.section as string | undefined;
  const isSectionAllowed = !assignedSection || assignedSection === section;

  // Define all helper functions and computed values before early returns
  const presentStudents = (students || []).filter((s) => s.attendance?.status === 'present');
  const absentStudents = (students || []).filter((s) => s.attendance?.status === 'absent');
  const odStudents = (students || []).filter((s) => s.attendance?.status === 'od');
  const unmarkedStudents = (students || []).filter((s) => !s.attendance);
  const isSubmitted = submissions.includes(selectedPeriod);

  async function handleSubmit() {
    if (!session || !section) return;
    if (isSubmitted) {
      showAlert('Already Submitted', `Period ${selectedPeriod} already submitted for Section ${section}`);
      return;
    }
    
    // Step 1: Request OTP
    setSubmitting(true);
    const { error: otpError } = await generateTeacherOtp(session.id, session.mobile || '');
    setSubmitting(false);

    if (otpError) {
      showAlert('OTP Failed', 'Could not generate OTP. Please check your network and try again.');
      return;
    }

    setOtpValue('');
    setShowOtpModal(true);
  }

  async function handleVerifyAndSubmit() {
    if (!session || !section) return;
    if (!otpValue || otpValue.length < 6) {
      showAlert('Required', 'Please enter the 6-digit OTP sent to your mobile.');
      return;
    }

    setVerifyingOtp(true);
    const { error: verifyError } = await verifyTeacherOtp(session.id, otpValue);
    
    if (verifyError) {
      setVerifyingOtp(false);
      showAlert('Invalid OTP', 'The OTP you entered is incorrect or has expired. Please try again.');
      return;
    }

    // Step 2: Finalize Submission
    const { error: submitError } = await submitTeacherAttendance(session.id, section, today, selectedPeriod);
    setVerifyingOtp(false);

    if (submitError) {
      showAlert('Error', 'OTP verified but submission failed. Please try again.');
      return;
    }

    setShowOtpModal(false);
    showAlert('Submitted!', `Period ${selectedPeriod} attendance submitted for Section ${section}`);
    loadData();
  }

  function openAbsentDetail(student: any) {
    setSelectedAbsent(student);
    setShowAbsentDetail(true);
  }

  async function handleApproval(student: any, action: 'approved' | 'disapproved') {
    setApprovingId(student.id + action);
    const { error } = await updateAttendanceApproval(student.id, today, action);
    setApprovingId(null);
    if (error) {
      showAlert('Error', 'Failed to update approval');
      return;
    }
    setShowAbsentDetail(false);
    showAlert(
      action === 'approved' ? 'Absence Approved' : 'Absence Disapproved',
      `${student.name}'s absence has been ${action === 'approved' ? 'approved' : 'disapproved'}.`
    );
    loadData();
  }

  function openEdit(student: any) {
    setEditStudent(student);
    setEditForm({
      name: student.name, department: student.department, year: student.year,
      mobile: student.mobile, hostel_status: student.hostel_status,
      gmail: student.gmail, reg_number: student.reg_number, section: student.section,
    });
    setShowEdit(true);
  }

  function openAttendanceEdit(student: any, initialStatus?: 'present' | 'absent' | 'od') {
    setAttEditStudent(student);
    setAttEditStatus(initialStatus || student.attendance?.status || 'present');
    setAttEditReason(student.attendance?.reason || '');
    setAttEditVenue(student.attendance?.venue || '');
    setAttEditApplyAll(false);
    setShowAttEdit(true);
  }

  async function saveAttendanceEdit() {
    if (!attEditStudent || !session) return;
    setAttEditSaving(true);
    const periodsToMark = attEditApplyAll ? PERIODS.map(p => p.id) : [selectedPeriod];
    
    // Determine reason/venue to send based on status
    let finalReason = attEditStatus === 'absent' ? (attEditReason.trim() || null) : null;
    let finalVenue = attEditStatus === 'od' ? (attEditVenue.trim() || null) : null;

    for (const p of periodsToMark) {
      const { error } = await markAttendance({
        student_id: attEditStudent.id, 
        period: p,
        date: today, 
        status: attEditStatus,
        reason: finalReason,
        venue: finalVenue,
        teacher_submitted: true,
      });

      if (error) {
        console.error(`[TeacherSection] Save fail for period ${p}:`, error);
        setAttEditSaving(false);
        showAlert('Error', `Failed to update attendance for period ${p}.`);
        return;
      }
    }
    setAttEditSaving(false);
    setShowAttEdit(false);
    showAlert('Attendance Updated', `${attEditStudent.name}'s attendance changed.`);
    loadData();
  }

  function statusColor(s: string) {
    if (s === 'present') return Colors.present;
    if (s === 'absent') return Colors.absent;
    if (s === 'od') return Colors.od;
    return Colors.border;
  }

  function statusLabel(s: string) {
    if (s === 'present') return 'P';
    if (s === 'absent') return 'A';
    if (s === 'od') return 'OD';
    return '—';
  }

  function approvalColor(status: string) {
    if (status === 'approved') return Colors.success;
    if (status === 'disapproved') return Colors.absent;
    return Colors.warning;
  }

  function approvalLabel(status: string) {
    if (status === 'approved') return 'Approved';
    if (status === 'disapproved') return 'Disapproved';
    return 'Pending';
  }

  async function saveEdit() {
    if (!editStudent) return;
    const { error } = await updateStudent(editStudent.id, editForm);
    if (error) {
      showAlert('Error', 'Failed to update student profile');
      return;
    }
    setShowEdit(false);
    showAlert('Updated', 'Student profile updated successfully');
    loadData();
  }

  function PctBadge({ value, label }: { value: number; label: string }) {
    const c = value >= 75 ? '#16A34A' : '#DC2626';
    const bg = value >= 75 ? '#DCFCE7' : '#FEE2E2';
    return (
      <View style={[styles.pctBadge, { backgroundColor: bg }]}>
        <Text style={[styles.pctBadgeValue, { color: c }]}>{value}%</Text>
        <Text style={[styles.pctBadgeLabel, { color: c }]}>{label}</Text>
      </View>
    );
  }

  function StudentRow({ student, isAbsent }: { student: any; isAbsent?: boolean }) {
    const att = student.attendance;
    const sc = att ? statusColor(att.status) : Colors.border;
    const stats = studentStats[student.id];

    return (
      <View style={styles.studentRow}>
        <View style={[styles.statusDot, { backgroundColor: sc }]} />
        <View style={{ flex: 1 }}>
          <Text style={styles.studentName} numberOfLines={1}>{student.name}</Text>
          <Text style={styles.studentReg}>{student.reg_number}</Text>
          {att?.reason ? (
            <Text style={styles.studentReason} numberOfLines={1}>
              {att.status === 'od' ? 'Venue: ' : 'Reason: '}{att.reason || att.venue}
            </Text>
          ) : null}
          {isAbsent ? (
             <View style={styles.absenceMetaRow}>
               <View style={[styles.approvalBadge, { backgroundColor: approvalColor(att?.approval_status || 'pending') + '20' }]}>
                 <Text style={[styles.approvalBadgeText, { color: approvalColor(att?.approval_status || 'pending') }]}>
                   {approvalLabel(att?.approval_status || 'pending')}
                 </Text>
               </View>
               <View style={styles.hostelTag}>
                 <Text style={styles.hostelTagText}>{student.hostel_status}</Text>
               </View>
             </View>
          ) : null}
          {stats && (
            <View style={styles.pctRow}>
              <PctBadge value={stats.monthlyPct} label="M" />
              <PctBadge value={stats.overallPct} label="OA" />
            </View>
          )}
        </View>

        {/* --- Quick Status Switches --- */}
        <View style={styles.quickActions}>
          {(['present', 'absent', 'od'] as const).map((s) => {
            const isMatch = att?.status === s;
            const c = statusColor(s);
            return (
              <Pressable
                key={s}
                style={[styles.quickStatusBtn, isMatch && { backgroundColor: c, borderColor: c }]}
                onPress={() => {
                  if (isSubmitted) {
                    showAlert('Hour Submitted', 'You cannot change attendance once this hour is submitted.');
                    return;
                  }
                  if (isMatch) return;
                  if (s === 'present') {
                    markAttendance({
                      student_id: student.id, date: today,
                      period: selectedPeriod, status: 'present',
                      teacher_submitted: true,
                    }).then(() => loadData());
                  } else {
                    openAttendanceEdit(student, s);
                  }
                }}
              >
                <Text style={[styles.quickStatusText, isMatch && { color: Colors.white }]}>{statusLabel(s)}</Text>
              </Pressable>
            );
          })}
        </View>

        <Pressable 
          style={[styles.attEditBtn, isSubmitted && { opacity: 0.4 }]} 
          onPress={() => {
            if (isSubmitted) {
              showAlert('Hour Submitted', 'You cannot edit attendance once this hour is submitted.');
              return;
            }
            openAttendanceEdit(student, att?.status);
          }}
        >
          <MaterialIcons name="edit-note" size={24} color={color} />
        </Pressable>
      </View>
    );
  }

  // --- RENDERING LOGIC ---
  if (!isSectionAllowed) {
    return (
      <View style={[styles.container, { paddingTop: insets.top, justifyContent: 'center', alignItems: 'center' }]}>
        <MaterialIcons name="lock" size={64} color={Colors.absent} />
        <Text style={styles.accessDeniedTitle}>Access Denied</Text>
        <Text style={styles.accessDeniedSub}>Only assigned to Section {assignedSection}.</Text>
        <Pressable style={styles.accessDeniedBtn} onPress={() => router.back()}>
          <Text style={styles.accessDeniedBtnText}>Go Back</Text>
        </Pressable>
      </View>
    );
  }

  if (timetableLoading) {
    return (
      <View style={[styles.container, { paddingTop: insets.top, justifyContent: 'center', alignItems: 'center' }]}>
        <ActivityIndicator size="large" color={color} />
        <Text style={{ marginTop: 12 }}>Check Timetable...</Text>
      </View>
    );
  }

  if (timetableAccess && !timetableAccess.allowed) {
    return (
      <View style={[styles.container, { paddingTop: insets.top, justifyContent: 'center', alignItems: 'center' }]}>
        <MaterialIcons name="schedule" size={64} color={Colors.warning} />
        <Text style={styles.accessDeniedTitle}>Not Your Hour</Text>
        <Text style={styles.accessDeniedSub}>{timetableAccess.message}</Text>
        <Pressable style={styles.accessDeniedBtn} onPress={() => router.back()}>
          <Text style={styles.accessDeniedBtnText}>Go Back</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {/* Header */}
      <View style={[styles.header, { backgroundColor: color }]}>
        <Pressable onPress={() => router.back()} hitSlop={8}>
          <MaterialIcons name="arrow-back" size={22} color={Colors.white} />
        </Pressable>
        <View style={styles.headerTitle}>
          <Text style={styles.headerText}>Section {section}</Text>
          <Text style={styles.headerSub}>{students.length} students • {today}</Text>
        </View>
        <View style={{ flexDirection: 'row', gap: 15 }}>
          <Pressable onPress={() => { setRefreshing(true); loadData(); }} hitSlop={8}>
            <MaterialIcons name="refresh" size={22} color={Colors.white} />
          </Pressable>
          <Pressable onPress={() => setShowExportModal(true)} hitSlop={8}>
            <MaterialIcons name="file-download" size={24} color={Colors.white} />
          </Pressable>
        </View>
      </View>

      {/* Period Selector */}
      <View style={styles.periodBar}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.periodBarContent}>
          {PERIODS.map((p) => {
            const submitted = submissions.includes(p.id);
            const isActive = p.id === selectedPeriod;
            return (
              <Pressable
                key={p.id}
                style={[styles.periodChip, isActive && { backgroundColor: color }, submitted && styles.submittedChip]}
                onPress={() => setSelectedPeriod(p.id)}
              >
                <Text style={[styles.periodChipText, isActive && { color: Colors.white }]}>H{p.id}</Text>
                {submitted ? <View style={styles.submittedDot} /> : null}
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); loadData(); }} tintColor={color} />}
        contentContainerStyle={{ paddingBottom: 110 }}
      >
        {/* Stats bar */}
        <View style={styles.statsBar}>
          {[
            { label: 'Total', value: students.length, color: Colors.primary },
            { label: 'Present', value: presentStudents.length, color: Colors.present },
            { label: 'Absent', value: absentStudents.length, color: Colors.absent },
            { label: 'OD', value: odStudents.length, color: Colors.od },
          ].map((s) => (
            <View key={s.label} style={styles.statBox}>
              <Text style={[styles.statValue, { color: s.color }]}>{s.value}</Text>
              <Text style={styles.statLabel}>{s.label}</Text>
            </View>
          ))}
        </View>

        {loading ? (
          <ActivityIndicator color={color} style={{ margin: 40 }} />
        ) : (
          <>
            {/* Present */}
            {presentStudents.length > 0 ? (
              <View style={styles.groupCard}>
                <View style={[styles.groupHeader, { borderLeftColor: Colors.present }]}>
                  <MaterialIcons name="check-circle" size={18} color={Colors.present} />
                  <Text style={[styles.groupTitle, { color: Colors.present }]}>Present ({presentStudents.length})</Text>
                </View>
                {presentStudents.map((s) => <StudentRow key={s.id} student={s} />)}
              </View>
            ) : null}

            {/* Absent — with approve/disapprove */}
            {absentStudents.length > 0 ? (
              <View style={styles.groupCard}>
                <View style={[styles.groupHeader, { borderLeftColor: Colors.absent }]}>
                  <MaterialIcons name="cancel" size={18} color={Colors.absent} />
                  <Text style={[styles.groupTitle, { color: Colors.absent }]}>Absent ({absentStudents.length})</Text>
                  <Text style={styles.tapHint}>Tap to approve/disapprove</Text>
                </View>
                {absentStudents.map((s) => <StudentRow key={s.id} student={s} isAbsent />)}
                <View style={styles.absentRegNos}>
                  <Text style={styles.regNosLabel}>Absent Reg. Numbers:</Text>
                  <Text style={styles.regNos}>{absentStudents.map((s) => s.reg_number).join(', ')}</Text>
                </View>
              </View>
            ) : null}

            {/* On Duty */}
            {odStudents.length > 0 ? (
              <View style={styles.groupCard}>
                <View style={[styles.groupHeader, { borderLeftColor: Colors.od }]}>
                  <MaterialIcons name="work" size={18} color={Colors.od} />
                  <Text style={[styles.groupTitle, { color: Colors.od }]}>On Duty ({odStudents.length})</Text>
                </View>
                {odStudents.map((s) => <StudentRow key={s.id} student={s} />)}
                <View style={styles.absentRegNos}>
                  <Text style={styles.regNosLabel}>OD Reg. Numbers:</Text>
                  <Text style={styles.regNos}>{odStudents.map((s) => s.reg_number).join(', ')}</Text>
                </View>
              </View>
            ) : null}

            {/* Not marked */}
            {unmarkedStudents.length > 0 ? (
              <View style={styles.groupCard}>
                <View style={[styles.groupHeader, { borderLeftColor: Colors.border }]}>
                  <MaterialIcons name="help-outline" size={18} color={Colors.textLight} />
                  <Text style={[styles.groupTitle, { color: Colors.textSecondary }]}>Not Marked ({unmarkedStudents.length})</Text>
                </View>
                {unmarkedStudents.map((s) => <StudentRow key={s.id} student={s} />)}
              </View>
            ) : null}
          </>
        )}
      </ScrollView>

      {/* Submit Button */}
      <View style={[styles.submitBar, { paddingBottom: insets.bottom + 12 }]}>
        <Pressable
          style={[styles.submitBtn, { backgroundColor: isSubmitted ? Colors.success : color }, submitting && { opacity: 0.7 }]}
          onPress={handleSubmit}
          disabled={submitting || isSubmitted}
        >
          {submitting ? (
            <ActivityIndicator color={Colors.white} />
          ) : (
            <>
              <MaterialIcons name={isSubmitted ? 'check-circle' : 'send'} size={20} color={Colors.white} />
              <Text style={styles.submitText}>
                {isSubmitted ? `Period ${selectedPeriod} Submitted` : `Submit Period ${selectedPeriod} Attendance`}
              </Text>
            </>
          )}
        </Pressable>
      </View>

      {/* Absent Detail / Approve Modal */}
      <Modal visible={showAbsentDetail} transparent animationType="slide" onRequestClose={() => setShowAbsentDetail(false)}>
        <Pressable style={styles.modalBackdrop} onPress={() => setShowAbsentDetail(false)} />
        {selectedAbsent ? (
          <View style={[styles.modalSheet, { paddingBottom: insets.bottom + 24 }]}>
            <View style={styles.modalHandle} />

            {/* Student info */}
            <View style={styles.absentModalHeader}>
              <View style={styles.absentAvatar}>
                <MaterialIcons name="person" size={28} color={Colors.absent} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.absentName}>{selectedAbsent.name}</Text>
                <Text style={styles.absentReg}>{selectedAbsent.reg_number} • {selectedAbsent.department}</Text>
                <View style={styles.absenceMetaRow}>
                  {selectedAbsent.hostel_status === 'hosteler' ? (
                    <View style={styles.hostelTag}>
                      <MaterialIcons name="hotel" size={10} color="#92400E" />
                      <Text style={styles.hostelTagText}>Hosteler</Text>
                    </View>
                  ) : (
                    <View style={[styles.hostelTag, { backgroundColor: '#EFF6FF' }]}>
                      <MaterialIcons name="directions-walk" size={10} color="#1D4ED8" />
                      <Text style={[styles.hostelTagText, { color: '#1D4ED8' }]}>Day Scholar</Text>
                    </View>
                  )}
                </View>
              </View>
            </View>

            {/* Reason */}
            {selectedAbsent.attendance?.reason ? (
              <View style={styles.reasonBox}>
                <Text style={styles.reasonLabel}>Reason Provided:</Text>
                <Text style={styles.reasonText}>{selectedAbsent.attendance.reason}</Text>
              </View>
            ) : (
              <View style={[styles.reasonBox, { backgroundColor: '#FEF2F2' }]}>
                <MaterialIcons name="warning" size={16} color={Colors.absent} />
                <Text style={[styles.reasonText, { color: Colors.absent }]}>No reason provided</Text>
              </View>
            )}

            {/* Proof document */}
            {selectedAbsent.attendance?.file_url ? (
              <Pressable
                style={styles.proofBtn}
                onPress={() => Linking.openURL(selectedAbsent.attendance.file_url)}
              >
                <MaterialIcons name="attach-file" size={18} color={Colors.primary} />
                <Text style={styles.proofText}>View Proof Document</Text>
                <MaterialIcons name="open-in-new" size={14} color={Colors.primary} />
              </Pressable>
            ) : selectedAbsent.hostel_status === 'hosteler' ? (
              <View style={[styles.reasonBox, { backgroundColor: '#FEF3C7' }]}>
                <MaterialIcons name="warning" size={16} color="#92400E" />
                <Text style={[styles.reasonText, { color: '#92400E' }]}>No proof document uploaded (hosteler)</Text>
              </View>
            ) : null}

            {/* Current status */}
            <View style={styles.currentStatusRow}>
              <Text style={styles.reasonLabel}>Current Status:</Text>
              <View style={[styles.approvalBadge, { backgroundColor: approvalColor(selectedAbsent.attendance?.approval_status || 'pending') + '20' }]}>
                <Text style={[styles.approvalBadgeText, { color: approvalColor(selectedAbsent.attendance?.approval_status || 'pending') }]}>
                  {approvalLabel(selectedAbsent.attendance?.approval_status || 'pending')}
                </Text>
              </View>
            </View>

            {/* Action buttons — only teachers can approve/disapprove */}
            <Text style={styles.actionLabel}>Teacher Action:</Text>
            <View style={styles.actionBtnRow}>
              <Pressable
                style={[styles.approveBtn, approvingId === selectedAbsent.id + 'approved' && { opacity: 0.7 }]}
                onPress={() => handleApproval(selectedAbsent, 'approved')}
                disabled={approvingId !== null}
              >
                {approvingId === selectedAbsent.id + 'approved'
                  ? <ActivityIndicator color={Colors.white} size="small" />
                  : (
                    <>
                      <MaterialIcons name="check-circle" size={20} color={Colors.white} />
                      <Text style={styles.actionBtnText}>Approve</Text>
                    </>
                  )}
              </Pressable>

              <Pressable
                style={[styles.disapproveBtn, approvingId === selectedAbsent.id + 'disapproved' && { opacity: 0.7 }]}
                onPress={() => handleApproval(selectedAbsent, 'disapproved')}
                disabled={approvingId !== null}
              >
                {approvingId === selectedAbsent.id + 'disapproved'
                  ? <ActivityIndicator color={Colors.white} size="small" />
                  : (
                    <>
                      <MaterialIcons name="cancel" size={20} color={Colors.white} />
                      <Text style={styles.actionBtnText}>Disapprove</Text>
                    </>
                  )}
              </Pressable>
            </View>

            <Pressable style={styles.cancelBtn} onPress={() => setShowAbsentDetail(false)}>
              <Text style={styles.cancelText}>Close</Text>
            </Pressable>
          </View>
        ) : null}
      </Modal>

      {/* Edit Student Profile Modal */}
      <Modal visible={showEdit} transparent animationType="slide" onRequestClose={() => setShowEdit(false)}>
        <Pressable style={styles.modalBackdrop} onPress={() => setShowEdit(false)} />
        <View style={[styles.modalSheet, { paddingBottom: insets.bottom + 24 }]}>
          <View style={styles.modalHandle} />
          <Text style={styles.modalTitle}>Edit Student Profile</Text>
          <ScrollView showsVerticalScrollIndicator={false}>
            {[
              { key: 'name', label: 'Name' }, { key: 'department', label: 'Department' },
              { key: 'year', label: 'Year' }, { key: 'mobile', label: 'Mobile' },
              { key: 'gmail', label: 'Gmail' }, { key: 'reg_number', label: 'Reg. Number' },
              { key: 'section', label: 'Section' }, { key: 'hostel_status', label: 'Hostel Status' },
            ].map((f) => (
              <View key={f.key} style={styles.editField}>
                <Text style={styles.editLabel}>{f.label}</Text>
                <TextInput
                  style={styles.editInput}
                  value={editForm[f.key] || ''}
                  onChangeText={(v) => setEditForm((prev: any) => ({ ...prev, [f.key]: v }))}
                  placeholderTextColor={Colors.textLight}
                />
              </View>
            ))}
            <Pressable style={[styles.saveBtn, { backgroundColor: color }]} onPress={saveEdit}>
              <Text style={styles.saveBtnText}>Save Changes</Text>
            </Pressable>
            <Pressable style={styles.cancelBtn} onPress={() => setShowEdit(false)}>
              <Text style={styles.cancelText}>Cancel</Text>
            </Pressable>
          </ScrollView>
        </View>
      </Modal>

      {/* ── Teacher Attendance Edit Modal ── */}
      <Modal visible={showAttEdit} transparent animationType="slide" onRequestClose={() => setShowAttEdit(false)}>
        <Pressable style={styles.modalBackdrop} onPress={() => setShowAttEdit(false)} />
        {attEditStudent ? (
          <View style={[styles.modalSheet, { paddingBottom: insets.bottom + 24 }]}>
            <View style={styles.modalHandle} />

            {/* Header */}
            <View style={styles.attEditHeader}>
              <View style={[styles.attEditAvatar, { backgroundColor: color + '20' }]}>
                <MaterialIcons name="person" size={26} color={color} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.attEditName}>{attEditStudent.name}</Text>
                <Text style={styles.attEditSub}>
                  {attEditStudent.reg_number} • Section {section} • Period {selectedPeriod}
                </Text>
              </View>
              <View style={[styles.attEditTeacherBadge, { backgroundColor: color + '15' }]}>
                <MaterialIcons name="verified" size={13} color={color} />
                <Text style={[styles.attEditTeacherBadgeText, { color }]}>Teacher Edit</Text>
              </View>
            </View>

            {/* Current status indicator */}
            {attEditStudent.attendance ? (
              <View style={styles.currentAttRow}>
                <Text style={styles.currentAttLabel}>Current:</Text>
                <View style={[styles.statusBadge, { backgroundColor: statusColor(attEditStudent.attendance.status) + '20' }]}>
                  <Text style={[styles.statusBadgeText, { color: statusColor(attEditStudent.attendance.status) }]}>
                    {attEditStudent.attendance.status.toUpperCase()}
                  </Text>
                </View>
                {attEditStudent.attendance.status === 'absent' && (
                  <View style={[styles.approvalBadge, { backgroundColor: approvalColor(attEditStudent.attendance.approval_status || 'pending') + '20', marginLeft: 8 }]}>
                    <Text style={[styles.approvalBadgeText, { color: approvalColor(attEditStudent.attendance.approval_status || 'pending') }]}>
                      {approvalLabel(attEditStudent.attendance.approval_status || 'pending')}
                    </Text>
                  </View>
                )}
                <MaterialIcons name="arrow-forward" size={16} color={Colors.textLight} />
                <Text style={styles.currentAttLabel}>Change to:</Text>
              </View>
            ) : (
              <View style={styles.currentAttRow}>
                <MaterialIcons name="info-outline" size={15} color={Colors.textSecondary} />
                <Text style={styles.currentAttLabel}>No attendance marked. Set status:</Text>
              </View>
            )}

            {/* Proof & Reason View (if exists) */}
            {attEditStudent.attendance?.reason && (
              <View style={styles.attEditDetailBox}>
                <Text style={styles.attEditDetailLabel}>
                  {attEditStudent.attendance.status === 'od' ? 'OD Venue/Reason:' : 'Reason Provided:'}
                </Text>
                <Text style={styles.attEditDetailText}>"{attEditStudent.attendance.reason || attEditStudent.attendance.venue}"</Text>
                
                {attEditStudent.attendance.file_url && (
                  <Pressable 
                    style={styles.attEditProofBtn}
                    onPress={() => Linking.openURL(attEditStudent.attendance.file_url)}
                  >
                    <MaterialIcons name="attach-file" size={14} color={Colors.primary} />
                    <Text style={styles.attEditProofTxt}>View Proof Document</Text>
                  </Pressable>
                )}

                {/* Approve/Disapprove Actions inside edit modal */}
                {attEditStudent.attendance.status === 'absent' && (
                  <View style={styles.attEditActionRow}>
                    <Pressable
                      style={[styles.attEditActionBtn, { backgroundColor: Colors.success + '15' }]}
                      onPress={() => handleApproval(attEditStudent, 'approved')}
                      disabled={approvingId !== null}
                    >
                      <MaterialIcons name="check-circle" size={16} color={Colors.success} />
                      <Text style={[styles.attEditActionText, { color: Colors.success }]}>Approve</Text>
                    </Pressable>
                    <Pressable
                      style={[styles.attEditActionBtn, { backgroundColor: Colors.absent + '15' }]}
                      onPress={() => handleApproval(attEditStudent, 'disapproved')}
                      disabled={approvingId !== null}
                    >
                      <MaterialIcons name="cancel" size={16} color={Colors.absent} />
                      <Text style={[styles.attEditActionText, { color: Colors.absent }]}>Disapprove</Text>
                    </Pressable>
                  </View>
                )}
              </View>
            )}

            {/* Status Picker */}
            <View style={styles.statusPickerRow}>
              {(['present', 'absent', 'od'] as const).map((s) => {
                const sc = statusColor(s);
                const isSelected = attEditStatus === s;
                const icons: Record<string, string> = { present: 'check-circle', absent: 'cancel', od: 'work' };
                const labels = { present: 'Present', absent: 'Absent', od: 'On Duty' };
                return (
                  <Pressable
                    key={s}
                    style={[styles.statusPickerChip, isSelected && { backgroundColor: sc, borderColor: sc }]}
                    onPress={() => setAttEditStatus(s)}
                  >
                    <MaterialIcons name={icons[s] as any} size={22} color={isSelected ? Colors.white : sc} />
                    <Text style={[styles.statusPickerText, { color: isSelected ? Colors.white : sc }]}>
                      {labels[s]}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {/* Reason field (for absent/od) */}
            {(attEditStatus === 'absent' || attEditStatus === 'od') && (
              <>
                <Text style={styles.attEditFieldLabel}>
                  {attEditStatus === 'od' ? 'Update OD Venue / Event' : 'Update Reason for Absence'}
                </Text>
                <TextInput
                  style={styles.attEditInput}
                  value={attEditStatus === 'od' ? attEditVenue : attEditReason}
                  onChangeText={attEditStatus === 'od' ? setAttEditVenue : setAttEditReason}
                  placeholder={attEditStatus === 'od' ? 'e.g. Sports meet, Symposium...' : 'e.g. Sick, Family emergency...'}
                  placeholderTextColor={Colors.textLight}
                  multiline
                  numberOfLines={2}
                />
              </>
            )}

            {/* Apply to all periods */}
            <Pressable 
              style={styles.applyAllRow} 
              onPress={() => setAttEditApplyAll(!attEditApplyAll)}
            >
              <MaterialIcons 
                name={attEditApplyAll ? "check-box" : "check-box-outline-blank"} 
                size={22} 
                color={attEditApplyAll ? color : Colors.textLight} 
              />
              <Text style={styles.applyAllText}>Apply to all 8 periods (Full Day)</Text>
            </Pressable>

            {/* Save / Cancel */}
            <View style={styles.attEditActions}>
              <Pressable style={styles.attEditCancelBtn} onPress={() => setShowAttEdit(false)}>
                <Text style={styles.attEditCancelText}>Cancel</Text>
              </Pressable>
              <Pressable
                style={[styles.attEditSaveBtn, { backgroundColor: color }, attEditSaving && { opacity: 0.7 }]}
                onPress={saveAttendanceEdit}
                disabled={attEditSaving}
              >
                {attEditSaving
                  ? <ActivityIndicator color={Colors.white} size="small" />
                  : <>
                      <MaterialIcons name="save" size={18} color={Colors.white} />
                      <Text style={styles.attEditSaveText}>Save Changes</Text>
                    </>
                }
              </Pressable>
            </View>
          </View>
        ) : null}
      </Modal>

      {/* ── OTP Verification Modal ── */}
      <Modal visible={showOtpModal} transparent animationType="fade" onRequestClose={() => setShowOtpModal(false)}>
        <View style={styles.otpOverlay}>
          <View style={styles.otpCard}>
            <View style={styles.otpHeader}>
              <View style={[styles.otpIconWrap, { backgroundColor: color + '15' }]}>
                <MaterialIcons name="vibration" size={24} color={color} />
              </View>
              <Text style={styles.otpTitle}>Final Verification</Text>
            </View>

            <Text style={styles.otpSub}>
              A 6-digit OTP has been sent to your registered mobile number: 
              <Text style={{ fontWeight: '700', color: Colors.text }}> +91 {session?.mobile || 'XXXXX XXXXX'}</Text>
            </Text>

            <TextInput
              style={styles.otpInput}
              value={otpValue}
              onChangeText={setOtpValue}
              placeholder="Enter 6-digit OTP"
              keyboardType="number-pad"
              maxLength={6}
              textAlign="center"
              placeholderTextColor={Colors.textLight}
              autoFocus
            />

            <View style={styles.otpActions}>
              <Pressable style={styles.otpCancelBtn} onPress={() => setShowOtpModal(false)}>
                <Text style={styles.otpCancelText}>Cancel</Text>
              </Pressable>
              
              <Pressable 
                style={[styles.otpVerifyBtn, { backgroundColor: color }]} 
                onPress={handleVerifyAndSubmit}
                disabled={verifyingOtp}
              >
                {verifyingOtp ? (
                  <ActivityIndicator color={Colors.white} size="small" />
                ) : (
                  <>
                    <MaterialIcons name="verified-user" size={20} color={Colors.white} />
                    <Text style={styles.otpVerifyText}>Verify & Submit</Text>
                  </>
                )}
              </Pressable>
            </View>
            
            <Text style={styles.otpNotice}>
              Verification is required to ensure the finality of Section {section} Period {selectedPeriod} attendance records.
            </Text>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  header: {
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: Spacing.md, paddingVertical: Spacing.md, gap: Spacing.md,
  },
  headerTitle: { flex: 1 },
  headerText: { ...Typography.heading3, color: Colors.white },
  headerSub: { ...Typography.small, color: 'rgba(255,255,255,0.75)', marginTop: 2 },
  periodBar: { backgroundColor: Colors.surface, ...Shadow.small },
  periodBarContent: {
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: Spacing.md, paddingVertical: 10, gap: 8,
  },
  periodChip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: Radius.full, backgroundColor: Colors.surfaceAlt, position: 'relative' },
  periodChipText: { ...Typography.captionMedium, color: Colors.primary },
  submittedChip: { borderWidth: 1.5, borderColor: Colors.success },
  submittedDot: { position: 'absolute', top: 2, right: 2, width: 6, height: 6, borderRadius: 3, backgroundColor: Colors.success },
  statsBar: {
    flexDirection: 'row', backgroundColor: Colors.surface,
    marginHorizontal: Spacing.md, marginTop: Spacing.md,
    borderRadius: Radius.lg, padding: Spacing.md,
    justifyContent: 'space-around', ...Shadow.small,
  },
  statBox: { alignItems: 'center', gap: 2 },
  statValue: { fontSize: 22, fontWeight: '700' },
  statLabel: { ...Typography.small, color: Colors.textSecondary },
  groupCard: {
    backgroundColor: Colors.surface, marginHorizontal: Spacing.md,
    marginTop: Spacing.md, borderRadius: Radius.lg,
    padding: Spacing.md, ...Shadow.small,
  },
  groupHeader: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    borderLeftWidth: 3, paddingLeft: 8, marginBottom: Spacing.sm,
  },
  groupTitle: { ...Typography.heading4, flex: 1 },
  tapHint: { ...Typography.small, color: Colors.textLight, fontStyle: 'italic' },
  studentRow: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: Colors.border,
  },
  statusDot: { width: 8, height: 8, borderRadius: 4 },
  studentName: { ...Typography.captionMedium, color: Colors.text },
  studentReg: { ...Typography.small, color: Colors.textSecondary },
  studentReason: { ...Typography.small, color: Colors.textLight, fontStyle: 'italic', marginTop: 2 },
  absenceMetaRow: { flexDirection: 'row', gap: 6, alignItems: 'center', marginTop: 3 },
  approvalBadge: { borderRadius: 4, paddingHorizontal: 6, paddingVertical: 2 },
  approvalBadgeText: { fontSize: 10, fontWeight: '700' },
  hostelTag: {
    flexDirection: 'row', alignItems: 'center', gap: 3,
    backgroundColor: '#FEF3C7', borderRadius: 4, paddingHorizontal: 5, paddingVertical: 2,
  },
  hostelTagText: { fontSize: 9, fontWeight: '600', color: '#92400E' },
  pctRow: { flexDirection: 'row', gap: 4, marginTop: 4 },
  pctBadge: { borderRadius: 4, paddingHorizontal: 5, paddingVertical: 2, alignItems: 'center', flexDirection: 'row', gap: 2 },
  pctBadgeValue: { fontSize: 10, fontWeight: '700' },
  pctBadgeLabel: { fontSize: 9, fontWeight: '500' },
  statusBadge: { borderRadius: Radius.sm, paddingHorizontal: 8, paddingVertical: 4 },
  statusBadgeText: { ...Typography.smallMedium },
  absentRegNos: { backgroundColor: Colors.background, borderRadius: Radius.sm, padding: Spacing.sm, marginTop: Spacing.sm },
  regNosLabel: { ...Typography.small, color: Colors.textSecondary, marginBottom: 4 },
  regNos: { ...Typography.caption, color: Colors.text, fontWeight: '600' },
  submitBar: {
    position: 'absolute', bottom: 0, left: 0, right: 0,
    backgroundColor: Colors.surface, paddingHorizontal: Spacing.md, paddingTop: 12,
    ...Shadow.large,
  },
  submitBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 10, height: 52, borderRadius: Radius.lg,
  },
  submitText: { ...Typography.button, color: Colors.white },

  // Absent Detail Modal
  absentModalHeader: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, marginBottom: Spacing.md },
  absentAvatar: {
    width: 52, height: 52, borderRadius: 26,
    backgroundColor: Colors.absent + '15', justifyContent: 'center', alignItems: 'center',
  },
  absentName: { ...Typography.heading4, color: Colors.text },
  absentReg: { ...Typography.small, color: Colors.textSecondary, marginTop: 2 },
  reasonBox: {
    backgroundColor: Colors.surfaceAlt, borderRadius: Radius.md,
    padding: Spacing.md, marginBottom: Spacing.sm, flexDirection: 'row', gap: 8, alignItems: 'flex-start',
  },
  reasonLabel: { ...Typography.captionMedium, color: Colors.text, marginBottom: 4 },
  reasonText: { ...Typography.body, color: Colors.text, flex: 1 },
  proofBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: Colors.primary + '10', borderRadius: Radius.md, padding: Spacing.md,
    marginBottom: Spacing.sm, borderWidth: 1, borderColor: Colors.primary + '30',
  },
  proofText: { ...Typography.captionMedium, color: Colors.primary, flex: 1 },
  currentStatusRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: Spacing.md },
  actionLabel: { ...Typography.captionMedium, color: Colors.text, marginBottom: 8 },
  actionBtnRow: { flexDirection: 'row', gap: 12, marginBottom: Spacing.md },
  approveBtn: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    backgroundColor: Colors.success, borderRadius: Radius.lg, height: 50, ...Shadow.small,
  },
  disapproveBtn: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    backgroundColor: Colors.absent, borderRadius: Radius.lg, height: 50, ...Shadow.small,
  },
  actionBtnText: { ...Typography.button, color: Colors.white },

  modalBackdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.5)' },
  modalSheet: {
    position: 'absolute', bottom: 0, left: 0, right: 0,
    backgroundColor: Colors.surface,
    borderTopLeftRadius: Radius.xxl, borderTopRightRadius: Radius.xxl,
    padding: Spacing.lg, maxHeight: '85%', ...Shadow.large,
  },
  modalHandle: { width: 40, height: 4, borderRadius: 2, backgroundColor: Colors.border, alignSelf: 'center', marginBottom: Spacing.md },
  modalTitle: { ...Typography.heading3, color: Colors.text, marginBottom: Spacing.md },
  editField: { marginBottom: Spacing.sm },
  editLabel: { ...Typography.small, color: Colors.textSecondary, marginBottom: 4 },
  editInput: {
    backgroundColor: Colors.background, borderRadius: Radius.md,
    borderWidth: 1.5, borderColor: Colors.border, padding: 12,
    ...Typography.body, color: Colors.text,
  },
  saveBtn: { height: 50, borderRadius: Radius.md, justifyContent: 'center', alignItems: 'center', marginTop: Spacing.md },
  saveBtnText: { ...Typography.button, color: Colors.white },
  cancelBtn: { height: 44, justifyContent: 'center', alignItems: 'center', marginTop: 8 },
  cancelText: { ...Typography.bodyMedium, color: Colors.textSecondary },

  // Access denied screen
  accessDeniedBody: {
    flex: 1, alignItems: 'center', justifyContent: 'center',
    padding: Spacing.xl, gap: Spacing.md,
  },
  accessDeniedTitle: { ...Typography.heading2, color: Colors.text },
  accessDeniedSub: {
    ...Typography.body, color: Colors.textSecondary,
    textAlign: 'center', lineHeight: 24,
  },
  accessDeniedBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: Colors.primary, borderRadius: Radius.lg,
    paddingHorizontal: Spacing.xl, paddingVertical: 14,
    marginTop: Spacing.sm, ...Shadow.small,
  },
  accessDeniedBtnText: { ...Typography.button, color: Colors.white },

  // Per-student edit-attendance icon
  attEditBtn: {
    padding: 6, borderRadius: Radius.sm,
    backgroundColor: Colors.surfaceAlt, marginLeft: 4,
  },

  // Attendance Edit Modal
  attEditHeader: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: Spacing.md },
  attEditAvatar: {
    width: 48, height: 48, borderRadius: 24,
    justifyContent: 'center', alignItems: 'center',
  },
  attEditName: { ...Typography.heading4, color: Colors.text },
  attEditSub: { ...Typography.small, color: Colors.textSecondary, marginTop: 2 },
  attEditTeacherBadge: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    borderRadius: Radius.full, paddingHorizontal: 8, paddingVertical: 4,
  },
  attEditTeacherBadgeText: { fontSize: 10, fontWeight: '700' },

  currentAttRow: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: Colors.surfaceAlt, borderRadius: Radius.md,
    padding: Spacing.sm, marginBottom: Spacing.md,
  },
  currentAttLabel: { ...Typography.small, color: Colors.textSecondary },

  statusPickerRow: { flexDirection: 'row', gap: 10, marginBottom: Spacing.md },
  statusPickerChip: {
    flex: 1, alignItems: 'center', gap: 6, paddingVertical: 14,
    borderRadius: Radius.lg, borderWidth: 2, borderColor: Colors.border,
    backgroundColor: Colors.surfaceAlt,
  },
  statusPickerText: { ...Typography.smallMedium },

  attEditFieldLabel: { ...Typography.smallMedium, color: Colors.textSecondary, marginBottom: 6 },
  attEditInput: {
    backgroundColor: Colors.background, borderRadius: Radius.md,
    borderWidth: 1.5, borderColor: Colors.border,
    paddingHorizontal: Spacing.md, paddingVertical: 10,
    ...Typography.body, color: Colors.text,
    marginBottom: Spacing.md, minHeight: 60, textAlignVertical: 'top',
  },
  attEditActions: { flexDirection: 'row', gap: 12, marginTop: Spacing.sm },
  attEditCancelBtn: {
    flex: 0.4, height: 50, borderRadius: Radius.lg,
    justifyContent: 'center', alignItems: 'center',
    backgroundColor: Colors.surfaceAlt,
  },
  attEditCancelText: { ...Typography.buttonSm, color: Colors.textSecondary },
  attEditSaveBtn: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 8, height: 50, borderRadius: Radius.lg, ...Shadow.small,
  },
  attEditSaveText: { ...Typography.button, color: Colors.white },
  applyAllRow: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    backgroundColor: Colors.surfaceAlt, borderRadius: Radius.md,
    padding: Spacing.md, marginBottom: Spacing.md,
  },
  applyAllText: { ...Typography.captionMedium, color: Colors.text, flex: 1 },
  
  // New Attendance Edit UI styles
  attEditDetailBox: {
    backgroundColor: Colors.surfaceAlt, marginHorizontal: 20,
    marginTop: 12, borderRadius: Radius.md, padding: 12,
    borderWidth: 1, borderColor: Colors.border,
  },
  attEditDetailLabel: { ...Typography.smallMedium, color: Colors.textSecondary, marginBottom: 4 },
  attEditDetailText: { ...Typography.body, color: Colors.text, fontStyle: 'italic' },
  attEditProofBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    marginTop: 8, paddingVertical: 4,
  },
  attEditProofTxt: { ...Typography.captionMedium, color: Colors.primary, textDecorationLine: 'underline' },
  attEditActionRow: {
    flexDirection: 'row', gap: 10, marginTop: 12,
    paddingTop: 12, borderTopWidth: 1, borderTopColor: Colors.border,
  },
  attEditActionBtn: {
    flex: 1, flexDirection: 'row', alignItems: 'center',
    justifyContent: 'center', gap: 6, paddingVertical: 8,
    borderRadius: Radius.md,
  },
  attEditActionText: { ...Typography.captionMedium, fontWeight: '700' },
  iconWrap: {
    width: 96, height: 96, borderRadius: 48,
    backgroundColor: '#DCFCE7', justifyContent: 'center', alignItems: 'center', ...Shadow.small,
  },
  restrictedInfo: {
    backgroundColor: Colors.surfaceAlt,
    borderRadius: Radius.md,
    padding: Spacing.md,
    marginTop: Spacing.sm,
    width: '100%',
    borderLeftWidth: 3,
    borderLeftColor: Colors.warning,
  },
  restrictedInfoText: {
    ...Typography.body,
    color: Colors.text,
    lineHeight: 22,
  },
  quickActions: {
    flexDirection: 'row',
    gap: 4,
    alignItems: 'center',
    marginHorizontal: 4,
  },
  quickStatusBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: Colors.surfaceAlt,
    borderWidth: 1.5,
    borderColor: Colors.border,
  },
  quickStatusText: {
    fontSize: 10,
    fontWeight: '800',
    color: Colors.textSecondary,
  },

  // OTP Verification UI
  otpOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'center', alignItems: 'center', padding: Spacing.xl },
  otpCard: { backgroundColor: Colors.surface, borderRadius: Radius.xxl, padding: Spacing.xl, width: '100%', maxWidth: 400, ...Shadow.large },
  otpHeader: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: Spacing.lg },
  otpIconWrap: { width: 48, height: 48, borderRadius: 24, justifyContent: 'center', alignItems: 'center' },
  otpTitle: { ...Typography.heading3, color: Colors.text },
  otpSub: { ...Typography.body, color: Colors.textSecondary, textAlign: 'center', lineHeight: 22, marginBottom: Spacing.xl },
  otpInput: {
    backgroundColor: Colors.surfaceAlt, borderRadius: Radius.lg,
    borderWidth: 2, borderColor: Colors.border,
    height: 64, fontSize: 24, fontWeight: '700', color: Colors.primary,
    marginBottom: Spacing.xl,
  },
  otpActions: { flexDirection: 'row', gap: 12, marginBottom: Spacing.md },
  otpCancelBtn: { flex: 0.4, height: 50, borderRadius: Radius.lg, justifyContent: 'center', alignItems: 'center', backgroundColor: Colors.surfaceAlt },
  otpCancelText: { ...Typography.buttonSm, color: Colors.textSecondary },
  otpVerifyBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, height: 50, borderRadius: Radius.lg, ...Shadow.small },
  otpVerifyText: { ...Typography.button, color: Colors.white },
  otpNotice: { ...Typography.caption, color: Colors.textLight, textAlign: 'center', lineHeight: 18, marginTop: 4 },

  // Export Styles
  dateRow: { flexDirection: 'row', gap: 12, marginBottom: Spacing.md },
  dateField: { flex: 1 },
  exportBtnLarge: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 10, height: 54, borderRadius: Radius.lg, ...Shadow.medium,
  },
  exportBtnText: { ...Typography.button, color: Colors.white },
  btnGroup: { gap: 12 },
  exportNoteBox: {
    flexDirection: 'row', gap: 10, backgroundColor: Colors.surfaceAlt,
    borderRadius: Radius.md, padding: Spacing.md, marginTop: Spacing.lg,
    alignItems: 'center',
  },
  exportNoteText: { ...Typography.small, color: Colors.textSecondary, flex: 1, lineHeight: 18 },
});
