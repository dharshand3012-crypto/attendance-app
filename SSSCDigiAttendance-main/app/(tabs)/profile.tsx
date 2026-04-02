import React, { useState, useEffect } from 'react';
import {
  View, Text, StyleSheet, ScrollView, Pressable, ActivityIndicator,
  Modal, TextInput,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { Colors, Typography, Spacing, Radius, Shadow } from '@/constants/theme';
import {
  getStudentOverallAttendance, getStudentMonthlyAttendance,
  calculateAttendancePercentage, getStudentAttendanceAll,
  changeStudentPassword
} from '@/services/database';
import { PERIODS } from '@/constants/config';
import { useApp } from '@/hooks/useApp';
import { useAlert } from '@/template';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';

export default function ProfileScreen() {
  const insets = useSafeAreaInsets();
  const { session, logout } = useApp();
  const { showAlert } = useAlert();
  const [monthlyPct, setMonthlyPct] = useState(0);
  const [overallPct, setOverallPct] = useState(0);
  const [recentRecords, setRecentRecords] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [updateLoading, setUpdateLoading] = useState(false);

  useEffect(() => {
    loadStats();
  }, []);

  async function loadStats() {
    if (!session) return;
    setLoading(true);
    const [month, overall, all] = await Promise.all([
      getStudentMonthlyAttendance(session.id, new Date().getFullYear(), new Date().getMonth() + 1),
      getStudentOverallAttendance(session.id),
      getStudentAttendanceAll(session.id),
    ]);
    if (month.data) setMonthlyPct(calculateAttendancePercentage(month.data));
    if (overall.data) setOverallPct(calculateAttendancePercentage(overall.data));
    if (all.data) setRecentRecords(all.data.slice(0, 20));
    setLoading(false);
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
    const { error } = await changeStudentPassword(session!.id, newPassword.trim());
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

  function InfoRow({ icon, label, value }: { icon: string; label: string; value: string }) {
    return (
      <View style={styles.infoRow}>
        <MaterialIcons name={icon as any} size={18} color={Colors.primary} />
        <View style={{ flex: 1 }}>
          <Text style={styles.infoLabel}>{label}</Text>
          <Text style={styles.infoValue}>{value}</Text>
        </View>
      </View>
    );
  }

  function statusColor(s: string) {
    if (s === 'present') return Colors.present;
    if (s === 'absent') return Colors.absent;
    if (s === 'od') return Colors.od;
    return Colors.border;
  }

  // Group records by date (show unique dates)
  const byDate: Record<string, any[]> = {};
  for (const r of recentRecords) {
    if (!byDate[r.date]) byDate[r.date] = [];
    byDate[r.date].push(r);
  }
  const uniqueDates = Object.keys(byDate).sort((a, b) => b.localeCompare(a));

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>My Profile</Text>
        <Pressable onPress={() => showAlert('Logout', 'Are you sure?', [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Logout', style: 'destructive', onPress: logout },
        ])} hitSlop={8}>
          <MaterialIcons name="logout" size={24} color={Colors.white} />
        </Pressable>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 30 }}>
        {/* Avatar + name */}
        <View style={styles.avatarSection}>
          <View style={styles.avatar}>
            <Text style={styles.avatarInitial}>
              {session?.name?.charAt(0).toUpperCase() || 'S'}
            </Text>
          </View>
          <Text style={styles.name}>{session?.name}</Text>
          <Text style={styles.regNo}>{session?.reg_number}</Text>
          <View style={styles.sectionBadge}>
            <Text style={styles.sectionBadgeText}>Section {session?.section}</Text>
          </View>
        </View>

        {/* Attendance Stats */}
        <View style={styles.statsCard}>
          <Text style={styles.sectionTitle}>Attendance Statistics</Text>
          <View style={styles.statsGrid}>
            <View style={styles.statItem}>
              <Text style={[styles.statValue, { color: monthlyPct >= 75 ? Colors.success : Colors.error }]}>
                {monthlyPct}%
              </Text>
              <Text style={styles.statLabel}>Monthly</Text>
              <Text style={styles.statSub}>{new Date().toLocaleString('default', { month: 'long' })}</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statItem}>
              <Text style={[styles.statValue, { color: overallPct >= 75 ? Colors.success : Colors.error }]}>
                {overallPct}%
              </Text>
              <Text style={styles.statLabel}>Overall</Text>
              <Text style={styles.statSub}>All time</Text>
            </View>
          </View>
          {overallPct < 75 ? (
            <View style={styles.alert}>
              <MaterialIcons name="warning" size={16} color={Colors.warning} />
              <Text style={styles.alertText}>Below 75% threshold — contact your HOD</Text>
            </View>
          ) : (
            <View style={[styles.alert, { backgroundColor: Colors.successLight }]}>
              <MaterialIcons name="check-circle" size={16} color={Colors.success} />
              <Text style={[styles.alertText, { color: Colors.success }]}>Good attendance — keep it up!</Text>
            </View>
          )}
        </View>

        {/* Personal Info */}
        <View style={styles.infoCard}>
          <Text style={styles.sectionTitle}>Personal Information</Text>
          <InfoRow icon="person" label="Full Name" value={session?.name || '-'} />
          <InfoRow icon="badge" label="Registration No." value={session?.reg_number || '-'} />
          <InfoRow icon="school" label="Department" value={session?.department || '-'} />
          <InfoRow icon="grade" label="Year" value={session?.year || '-'} />
          <InfoRow icon="groups" label="Section" value={session?.section || '-'} />
          <InfoRow icon="phone" label="Mobile" value={session?.mobile || '-'} />
          <InfoRow icon="email" label="Gmail" value={session?.gmail || '-'} />
          <InfoRow icon="home" label="Hostel Status" value={session?.hostel_status === 'hosteler' ? 'Hosteler' : 'Day Scholar'} />
          
          <View style={{ marginTop: Spacing.md }}>
            <Button 
              title="Change Password" 
              onPress={() => setShowPasswordModal(true)} 
              variant="outline"
            />
          </View>
        </View>

        {/* Attendance History */}
        {loading ? (
          <ActivityIndicator color={Colors.primary} style={{ margin: 24 }} />
        ) : uniqueDates.length > 0 ? (
          <View style={styles.historyCard}>
            <Text style={styles.sectionTitle}>Attendance History</Text>
            {uniqueDates.map((date) => {
              const recs = byDate[date];
              const s = recs[0]?.status;
              const formatted = new Date(date).toLocaleDateString('en-IN', {
                weekday: 'short', day: 'numeric', month: 'short',
              });
              const presentCount = recs.filter((r) => r.status === 'present').length;
              return (
                <View key={date} style={styles.histRow}>
                  <View style={[styles.statusDot, { backgroundColor: statusColor(s) }]} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.histDate}>{formatted}</Text>
                    <Text style={styles.histPeriods}>{recs.length} period{recs.length !== 1 ? 's' : ''} recorded</Text>
                  </View>
                  <View style={[styles.statusBadge, { backgroundColor: statusColor(s) + '20' }]}>
                    <Text style={[styles.statusBadgeText, { color: statusColor(s) }]}>
                      {s === 'present' ? 'Present' : s === 'od' ? 'OD' : 'Absent'}
                    </Text>
                  </View>
                </View>
              );
            })}
          </View>
        ) : null}
      </ScrollView>

      {/* Password Change Modal */}
      <Modal
        visible={showPasswordModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowPasswordModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Change Password</Text>
              <Pressable onPress={() => setShowPasswordModal(false)}>
                <MaterialIcons name="close" size={24} color={Colors.textSecondary} />
              </Pressable>
            </View>

            <View style={styles.modalBody}>
              <Input
                label="New Password"
                placeholder="Enter new password"
                value={newPassword}
                onChangeText={setNewPassword}
                secureToggle
                autoFocus
              />
              <Input
                label="Confirm Password"
                placeholder="Repeat new password"
                value={confirmPassword}
                onChangeText={setConfirmPassword}
                secureToggle
              />
              
              <View style={styles.modalActions}>
                <View style={{ flex: 1 }}>
                  <Button 
                    title="Cancel" 
                    onPress={() => setShowPasswordModal(false)} 
                    variant="ghost"
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Button 
                    title="Update" 
                    onPress={handlePasswordChange} 
                    loading={updateLoading}
                  />
                </View>
              </View>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  header: {
    backgroundColor: Colors.primary, flexDirection: 'row',
    alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: Spacing.md, paddingVertical: Spacing.md,
  },
  headerTitle: { ...Typography.heading3, color: Colors.white },
  avatarSection: {
    backgroundColor: Colors.primary, alignItems: 'center',
    paddingBottom: Spacing.xl, gap: Spacing.sm,
  },
  avatar: {
    width: 80, height: 80, borderRadius: 40,
    backgroundColor: Colors.accent, justifyContent: 'center', alignItems: 'center',
    borderWidth: 3, borderColor: Colors.white,
  },
  avatarInitial: { fontSize: 36, fontWeight: '700', color: Colors.primary },
  name: { ...Typography.heading3, color: Colors.white },
  regNo: { ...Typography.caption, color: 'rgba(255,255,255,0.7)' },
  sectionBadge: {
    backgroundColor: Colors.accent, borderRadius: Radius.full,
    paddingHorizontal: 16, paddingVertical: 4,
  },
  sectionBadgeText: { ...Typography.captionMedium, color: Colors.primary },
  statsCard: {
    backgroundColor: Colors.surface, margin: Spacing.md,
    borderRadius: Radius.xl, padding: Spacing.lg, ...Shadow.medium,
  },
  sectionTitle: { ...Typography.heading4, color: Colors.text, marginBottom: Spacing.md },
  statsGrid: { flexDirection: 'row', justifyContent: 'space-around', marginBottom: Spacing.md },
  statItem: { alignItems: 'center', gap: 4 },
  statValue: { fontSize: 36, fontWeight: '700' },
  statLabel: { ...Typography.captionMedium, color: Colors.text },
  statSub: { ...Typography.small, color: Colors.textSecondary },
  statDivider: { width: 1, backgroundColor: Colors.border },
  alert: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: Colors.warningLight, borderRadius: Radius.sm, padding: Spacing.sm,
  },
  alertText: { ...Typography.caption, color: Colors.text, flex: 1 },
  infoCard: {
    backgroundColor: Colors.surface, marginHorizontal: Spacing.md,
    borderRadius: Radius.xl, padding: Spacing.lg, ...Shadow.small, marginBottom: Spacing.md,
  },
  infoRow: {
    flexDirection: 'row', alignItems: 'flex-start', gap: 12,
    paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: Colors.border,
  },
  infoLabel: { ...Typography.small, color: Colors.textSecondary },
  infoValue: { ...Typography.captionMedium, color: Colors.text, marginTop: 2 },
  historyCard: {
    backgroundColor: Colors.surface, marginHorizontal: Spacing.md,
    borderRadius: Radius.xl, padding: Spacing.lg, ...Shadow.small,
  },
  histRow: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: Colors.border,
  },
  statusDot: { width: 10, height: 10, borderRadius: 5 },
  histDate: { ...Typography.captionMedium, color: Colors.text },
  histPeriods: { ...Typography.small, color: Colors.textSecondary },
  statusBadge: { borderRadius: Radius.full, paddingHorizontal: 10, paddingVertical: 4 },
  statusBadgeText: { ...Typography.smallMedium },

  // Modal Styles
  modalOverlay: {
    flex: 1, backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center', alignItems: 'center', padding: Spacing.lg,
  },
  modalContent: {
    backgroundColor: Colors.surface, borderRadius: Radius.xl,
    width: '100%', maxWidth: 400, ...Shadow.large, overflow: 'hidden',
  },
  modalHeader: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    padding: Spacing.lg, borderBottomWidth: 1, borderBottomColor: Colors.border,
  },
  modalTitle: { ...Typography.heading4, color: Colors.text },
  modalBody: { padding: Spacing.lg, gap: Spacing.md },
  modalActions: { flexDirection: 'row', gap: Spacing.sm, marginTop: Spacing.md },
});
