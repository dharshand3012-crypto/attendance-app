import React, { useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView, Pressable,
  KeyboardAvoidingView, Platform,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { Colors, Typography, Spacing, Radius, Shadow } from '@/constants/theme';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { loginTeacher, generateStaffOtp, verifyStaffOtp, getTeacherByMobile, changeTeacherPasswordByMobile } from '@/services/database';
import { useApp } from '@/hooks/useApp';
import { useAlert } from '@/template';

type Mode = 'login' | 'alt_staff' | 'alt_otp' | 'set_password';

export default function TeacherLoginScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { setSession } = useApp();
  const { showAlert } = useAlert();
  const [mode, setMode] = useState<Mode>('login');
  const [loading, setLoading] = useState(false);

  // Login state
  const [userId, setUserId] = useState('');
  const [loginDob, setLoginDob] = useState('');

  // Alternative staff state
  const [altStaffName, setAltStaffName] = useState('');
  const [altTeacherMobile, setAltTeacherMobile] = useState('');
  const [altOtp, setAltOtp] = useState('');
  const [generatedOtpInfo, setGeneratedOtpInfo] = useState<{ otp: string } | null>(null);

  // First login / Set password state
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [pendingTeacher, setPendingTeacher] = useState<any>(null);

  async function handleLogin() {
    if (!userId.trim() || !loginDob.trim()) {
      showAlert('Error', 'Please enter your User ID and password');
      return;
    }
    if (!/^\d{10}$/.test(userId.trim())) {
      showAlert('Invalid ID', 'User ID must be your 10-digit mobile number');
      return;
    }
    setLoading(true);

    // 1. Find teacher by mobile number
    const { data: teacher, error: fetchError } = await getTeacherByMobile(userId.trim());

    if (fetchError || !teacher) {
      setLoading(false);
      showAlert(
        'Access Denied',
        'This mobile number is not registered in the master list.'
      );
      return;
    }

    // 2. Check for FIRST login (if password is not set)
    if (!teacher.password || teacher.password === "") {
      // Verify the initial 123456 PIN
      if (loginDob.trim() !== "123456") {
        setLoading(false);
        showAlert('Access Denied', 'Please enter the initial PIN (123456) for your first login.');
        return;
      }
      setLoading(false);
      setPendingTeacher(teacher);
      setMode('set_password');
      return;
    }

    // 3. Normal Login
    const { data, error } = await loginTeacher(userId.trim(), loginDob.trim());
    setLoading(false);

    if (error || !data) {
      showAlert(
        'Access Denied',
        'Incorrect password. Please try again.'
      );
      return;
    }

    await setSession({
      role: 'teacher',
      id: data.id,
      name: data.name || `Teacher (${data.mobile})`,
      mobile: data.mobile,
      section: data.section,
      assigned_periods: data.assigned_periods || [],
    });
    setTimeout(() => router.replace('/teacher-dashboard'), 50);
  }

  async function handleSetNewPassword() {
    if (!newPassword.trim()) {
      showAlert('Error', 'Please enter a new password');
      return;
    }
    if (newPassword !== confirmPassword) {
      showAlert('Error', 'Passwords do not match');
      return;
    }
    if (newPassword.length < 6) {
      showAlert('Error', 'Password should be at least 6 characters long');
      return;
    }

    setLoading(true);
    const { error } = await changeTeacherPasswordByMobile(userId.trim(), newPassword.trim());
    setLoading(false);

    if (error) {
      showAlert('Error', 'Could not update password. Please try again.');
      return;
    }

    showAlert('Success', 'Password set successfully! You can now log in.');
    setNewPassword('');
    setConfirmPassword('');
    setMode('login');
  }

  async function handleRequestOtp() {
    if (!altStaffName.trim()) {
      showAlert('Error', 'Please enter your name');
      return;
    }
    if (!altTeacherMobile.trim() || !/^\d{10}$/.test(altTeacherMobile.trim())) {
      showAlert('Error', "Please enter the regular teacher's 10-digit mobile number");
      return;
    }
    setLoading(true);
    const { data, error } = await generateStaffOtp(altTeacherMobile.trim(), altStaffName.trim());
    setLoading(false);
    if (error || !data) {
      showAlert('Error', 'Teacher not found. Please check the mobile number.');
      return;
    }
    setGeneratedOtpInfo({ otp: data.otp });
    setMode('alt_otp');
    showAlert(
      'OTP Generated',
      `OTP: ${data.otp}\n\nThe regular teacher must share this with you. Valid for 30 minutes.`
    );
  }

  async function handleVerifyOtp() {
    if (!altOtp.trim() || altOtp.trim().length !== 6) {
      showAlert('Error', 'Please enter the 6-digit OTP');
      return;
    }
    setLoading(true);
    const { data, error } = await verifyStaffOtp(altTeacherMobile.trim(), altOtp.trim());
    setLoading(false);
    if (error || !data) {
      showAlert('Invalid OTP', 'OTP is incorrect or expired. Please try again.');
      return;
    }
    await setSession({
      role: 'teacher',
      id: data.teacher.id,
      name: `${altStaffName} (Alt. for ${data.teacher.name || data.teacher.mobile})`,
      mobile: data.teacher.mobile,
      section: data.teacher.section,
      assigned_periods: data.teacher.assigned_periods || [],
    });
    setTimeout(() => router.replace('/teacher-dashboard'), 50);
  }

  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      {/* Header */}
      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <Pressable
          onPress={() => (mode === 'login' ? router.back() : setMode('login'))}
          hitSlop={8}
        >
          <MaterialIcons name="arrow-back" size={22} color={Colors.white} />
        </Pressable>
        <Text style={styles.headerTitle}>
          {mode === 'alt_staff' || mode === 'alt_otp' ? 'Alternative Staff' : mode === 'set_password' ? 'Setup Password' : 'Teacher Portal'}
        </Text>
        <View style={{ width: 22 }} />
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 40 }]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >

        {/* ── LOGIN MODE ── */}
        {mode === 'login' && (
          <>
            {/* Hero */}
            <View style={styles.heroSection}>
              <View style={styles.iconWrap}>
                <MaterialIcons name="person-search" size={52} color="#1B7F4A" />
              </View>
              <Text style={styles.heroTitle}>Teacher Login</Text>
              <Text style={styles.heroSub}>
                Only admin-registered teachers can access this portal.
              </Text>
            </View>

            {/* Info box */}
            <View style={styles.infoBox}>
              <MaterialIcons name="info-outline" size={18} color={Colors.info} />
              <Text style={styles.infoText}>
                <Text style={{ fontWeight: '700' }}>Mobile number</Text> as User ID
                {'  ·  '}
                <Text style={{ fontWeight: '700' }}>DOB/Password</Text> for first/subsequent login
              </Text>
            </View>

            {/* Form */}
            <View style={styles.formCard}>
              <Input
                label="User ID (Mobile Number)"
                placeholder="10-digit mobile number"
                value={userId}
                onChangeText={setUserId}
                keyboardType="phone-pad"
                icon="phone"
                required
              />
              <Input
                label="Password"
                placeholder="Enter your password or DOB (YYYY-MM-DD)"
                value={loginDob}
                onChangeText={setLoginDob}
                icon="lock"
                secureToggle
                required
              />
              <Button title="Login" onPress={handleLogin} loading={loading} />
            </View>

            {/* Alternative staff option */}
            <View style={styles.altDivider}>
              <View style={styles.line} />
              <Text style={styles.orText}>substitute?</Text>
              <View style={styles.line} />
            </View>
            <Pressable style={styles.altStaffBtn} onPress={() => setMode('alt_staff')}>
              <MaterialIcons name="supervised-user-circle" size={22} color="#7C3AED" />
              <View style={{ flex: 1 }}>
                <Text style={styles.altStaffTitle}>Alternative Staff Login</Text>
                <Text style={styles.altStaffSub}>Covering for a teacher on leave</Text>
              </View>
              <MaterialIcons name="chevron-right" size={20} color="#7C3AED" />
            </Pressable>

            {/* Footer */}
            <View style={styles.footerNote}>
              <MaterialIcons name="lock" size={15} color={Colors.textLight} />
              <Text style={styles.footerText}>
                Teacher accounts are created by the college admin only.{'\n'}
                You cannot self-register.
              </Text>
            </View>
          </>
        )}

        {/* ── ALTERNATIVE STAFF MODE ── */}
        {mode === 'alt_staff' && (
          <View>
            <View style={styles.altHeader}>
              <View style={styles.altIconWrap}>
                <MaterialIcons name="supervised-user-circle" size={44} color="#7C3AED" />
              </View>
              <Text style={styles.altTitle}>Alternative Staff Login</Text>
              <Text style={styles.altSub}>
                Covering for a teacher on leave? Enter your name and the absent
                teacher&apos;s mobile number to generate an OTP.
              </Text>
            </View>

            <View style={styles.stepsBox}>
              {[
                'Enter your name',
                "Enter the teacher's mobile number",
                'Get OTP from the teacher',
                'Login successfully',
              ].map((s, i) => (
                <View key={i} style={styles.step}>
                  <View style={styles.stepNum}>
                    <Text style={styles.stepNumText}>{i + 1}</Text>
                  </View>
                  <Text style={styles.stepText}>{s}</Text>
                </View>
              ))}
            </View>

            <Input
              label="Your Name *"
              placeholder="Enter your full name"
              value={altStaffName}
              onChangeText={setAltStaffName}
              icon="person"
              required
            />
            <Input
              label="Teacher's Mobile Number *"
              placeholder="10-digit mobile of the absent teacher"
              value={altTeacherMobile}
              onChangeText={setAltTeacherMobile}
              keyboardType="phone-pad"
              icon="phone"
              required
            />
            <Button title="Generate OTP" onPress={handleRequestOtp} loading={loading} />
            <Button title="Back" onPress={() => setMode('login')} variant="ghost" />
          </View>
        )}

        {/* ── ALT OTP VERIFICATION MODE ── */}
        {mode === 'alt_otp' && (
          <View>
            <View style={styles.altHeader}>
              <View style={[styles.altIconWrap, { backgroundColor: '#EDE9FE' }]}>
                <MaterialIcons name="lock-open" size={44} color="#7C3AED" />
              </View>
              <Text style={styles.altTitle}>Enter OTP</Text>
              <Text style={styles.altSub}>
                Get the 6-digit OTP from the regular teacher and enter it below.
              </Text>
            </View>

            {generatedOtpInfo && (
              <View style={styles.otpDisplayBox}>
                <MaterialIcons name="info-outline" size={18} color="#7C3AED" />
                <View style={{ flex: 1 }}>
                  <Text style={styles.otpDisplayLabel}>OTP to share with staff:</Text>
                  <Text style={styles.otpDisplayValue}>{generatedOtpInfo.otp}</Text>
                  <Text style={styles.otpDisplaySub}>Valid for 30 minutes</Text>
                </View>
              </View>
            )}

            <Input
              label="Enter OTP *"
              placeholder="6-digit OTP from teacher"
              value={altOtp}
              onChangeText={setAltOtp}
              keyboardType="number-pad"
              icon="lock"
              required
            />
            <Button title="Verify & Login" onPress={handleVerifyOtp} loading={loading} />
            <Button title="Go Back" onPress={() => setMode('alt_staff')} variant="ghost" />
          </View>
        )}
        {/* ── SET PASSWORD MODE (First Login) ── */}
        {mode === 'set_password' && (
          <View>
            <View style={styles.heroSection}>
              <View style={[styles.iconWrap, { backgroundColor: '#EDE9FE' }]}>
                <MaterialIcons name="security" size={52} color="#7C3AED" />
              </View>
              <Text style={styles.heroTitle}>First Login!</Text>
              <Text style={styles.heroSub}>
                Welcome {pendingTeacher?.name || ''}. Please set a secure password for your account.
              </Text>
            </View>

            <View style={styles.formCard}>
              <Input
                label="New Password"
                placeholder="Minimum 6 characters"
                value={newPassword}
                onChangeText={setNewPassword}
                icon="lock"
                secureToggle
                required
              />
              <Input
                label="Confirm Password"
                placeholder="Repeat your password"
                value={confirmPassword}
                onChangeText={setConfirmPassword}
                icon="lock-outline"
                secureToggle
                required
              />
              <Button title="Set Password & Login" onPress={handleSetNewPassword} loading={loading} />
              <Button title="Cancel" onPress={() => setMode('login')} variant="ghost" />
            </View>
          </View>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  header: {
    backgroundColor: '#1B7F4A',
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: Spacing.md, paddingBottom: Spacing.md,
  },
  headerTitle: { ...Typography.heading4, color: Colors.white },
  scroll: { flex: 1, backgroundColor: Colors.background },
  content: { padding: Spacing.lg },

  heroSection: { alignItems: 'center', gap: Spacing.sm, paddingTop: Spacing.lg, marginBottom: Spacing.lg },
  iconWrap: {
    width: 96, height: 96, borderRadius: 48,
    backgroundColor: '#DCFCE7', justifyContent: 'center', alignItems: 'center', ...Shadow.small,
  },
  heroTitle: { ...Typography.heading2, color: Colors.text },
  heroSub: { ...Typography.body, color: Colors.textSecondary, textAlign: 'center', lineHeight: 22 },

  infoBox: {
    flexDirection: 'row', gap: 10, alignItems: 'center',
    backgroundColor: Colors.infoLight, borderRadius: Radius.md,
    padding: Spacing.md, borderLeftWidth: 3, borderLeftColor: Colors.info,
    marginBottom: Spacing.md,
  },
  infoText: { ...Typography.caption, color: Colors.text, flex: 1, lineHeight: 20 },

  formCard: {
    backgroundColor: Colors.surface, borderRadius: Radius.xl,
    padding: Spacing.lg, ...Shadow.medium, gap: 4, marginBottom: Spacing.md,
  },

  altDivider: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, marginVertical: Spacing.md },
  line: { flex: 1, height: 1, backgroundColor: Colors.border },
  orText: { ...Typography.caption, color: Colors.textLight },

  altStaffBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    backgroundColor: '#F5F3FF', borderRadius: Radius.lg,
    padding: Spacing.md, borderWidth: 1.5, borderColor: '#DDD6FE', ...Shadow.small,
  },
  altStaffTitle: { ...Typography.captionMedium, color: '#5B21B6' },
  altStaffSub: { ...Typography.small, color: '#7C3AED', marginTop: 2 },

  footerNote: {
    flexDirection: 'row', alignItems: 'flex-start', gap: 8,
    marginTop: Spacing.xl, paddingHorizontal: Spacing.sm,
  },
  footerText: { ...Typography.small, color: Colors.textLight, flex: 1, lineHeight: 18 },

  // Alternative staff
  altHeader: { alignItems: 'center', gap: Spacing.sm, marginBottom: Spacing.lg },
  altIconWrap: {
    width: 80, height: 80, borderRadius: 40,
    backgroundColor: '#F5F3FF', justifyContent: 'center', alignItems: 'center', ...Shadow.small,
  },
  altTitle: { ...Typography.heading2, color: Colors.text, textAlign: 'center' },
  altSub: { ...Typography.body, color: Colors.textSecondary, textAlign: 'center', lineHeight: 22 },

  stepsBox: {
    backgroundColor: Colors.surface, borderRadius: Radius.lg,
    padding: Spacing.md, gap: 12, marginBottom: Spacing.lg, ...Shadow.small,
  },
  step: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  stepNum: {
    width: 28, height: 28, borderRadius: 14,
    backgroundColor: '#7C3AED', justifyContent: 'center', alignItems: 'center',
  },
  stepNumText: { ...Typography.smallMedium, color: Colors.white },
  stepText: { ...Typography.body, color: Colors.text, flex: 1 },

  otpDisplayBox: {
    flexDirection: 'row', gap: 12, alignItems: 'flex-start',
    backgroundColor: '#EDE9FE', borderRadius: Radius.lg,
    padding: Spacing.md, marginBottom: Spacing.md,
    borderWidth: 1, borderColor: '#C4B5FD',
  },
  otpDisplayLabel: { ...Typography.small, color: '#5B21B6' },
  otpDisplayValue: { fontSize: 28, fontWeight: '800', color: '#4C1D95', letterSpacing: 6, marginVertical: 4 },
  otpDisplaySub: { ...Typography.small, color: '#7C3AED' },
});
