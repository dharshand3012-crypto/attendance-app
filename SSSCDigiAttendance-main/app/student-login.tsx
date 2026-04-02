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
import { loginStudent } from '@/services/database';
import { loginStudentLive } from '@/services/live_attendance';
import { useApp } from '@/hooks/useApp';
import { useAlert } from '@/template';

export default function StudentLoginScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { setSession } = useApp();
  const { showAlert } = useAlert();
  const [loading, setLoading] = useState(false);
  const [regNumber, setRegNumber] = useState('');
  const [password, setPassword] = useState('');

  async function handleLogin() {
    if (!regNumber.trim() || !password.trim()) {
      showAlert('Error', 'Please enter your register number and password');
      return;
    }

    setLoading(true);
    // Aggressively clean: Remove all whitespace and non-alphanumeric (keep only letters and digits)
    const cleanReg = regNumber.trim().replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
    console.log(`[Login Attempt] Formatted Reg Number: "${cleanReg}" (Original: "${regNumber}")`);
    
    // ── Login via Supabase ──
    const { data, error } = await loginStudent(cleanReg, password.trim());

    setLoading(false);
    
    // Show descriptive error for debugging
    if (error || !data) {
      const debugInfo = error?.message || 'Check your Register Number and DOB.';
      const dbUrl = process.env.EXPO_PUBLIC_SUPABASE_URL || 'MISSING URL';
      showAlert(
        'Login Failed',
        `${debugInfo}\n\n[Debug] Link: ${dbUrl}\n[Debug] ID: ${cleanReg}`
      );
      return;
    }

    await setSession({
      role: 'student',
      id: data.id,
      name: data.name,
      section: data.section,
      reg_number: data.reg_number,
      hostel_status: data.hostel_status,
      department: data.department,
      year: data.year,
      mobile: data.mobile,
      gmail: data.gmail,
      dob: data.dob,
    });
    setTimeout(() => router.replace('/(tabs)'), 50);
  }

  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      {/* Header */}
      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <Pressable onPress={() => router.back()} hitSlop={8}>
          <MaterialIcons name="arrow-back" size={22} color={Colors.white} />
        </Pressable>
        <Text style={styles.headerTitle}>Student Portal</Text>
        <View style={{ width: 22 }} />
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 40 }]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* Icon + Title */}
        <View style={styles.heroSection}>
          <View style={styles.iconWrap}>
            <MaterialIcons name="school" size={52} color={Colors.primary} />
          </View>
          <Text style={styles.heroTitle}>Student Login</Text>
          <Text style={styles.heroSub}>
            Only registered students can access the portal.{'\n'}
            Contact your admin if you cannot log in.
          </Text>
        </View>

        <View style={styles.infoBox}>
          <MaterialIcons name="info-outline" size={18} color={Colors.info} />
          <Text style={styles.infoText}>
            <Text style={{ fontWeight: '700' }}>Register Number</Text> as User ID
            {'  ·  '}
            <Text style={{ fontWeight: '700' }}>DOB (YYYY-MM-DD)</Text> as password for first login.
          </Text>
        </View>

        <View style={styles.formCard}>
          <Input
            label="Register Number"
            placeholder="Enter your register number"
            value={regNumber}
            onChangeText={setRegNumber}
            icon="badge"
            required
          />
          <Input
            label="Password"
            placeholder="DOB (YYYY-MM-DD) or custom"
            value={password}
            onChangeText={setPassword}
            icon="lock"
            secureToggle
            required
          />
          <Button title="Login" onPress={handleLogin} loading={loading} />
        </View>

        {/* Footer note */}
        <View style={styles.footerNote}>
          <MaterialIcons name="lock" size={15} color={Colors.textLight} />
          <Text style={styles.footerText}>
            Registration is done by your college admin only.{'\n'}
            You cannot self-register.
          </Text>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  header: {
    backgroundColor: Colors.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.md,
    paddingBottom: Spacing.md,
  },
  headerTitle: { ...Typography.heading4, color: Colors.white },
  scroll: { flex: 1, backgroundColor: Colors.background },
  content: { padding: Spacing.lg },

  heroSection: { alignItems: 'center', gap: Spacing.sm, paddingTop: Spacing.lg, marginBottom: Spacing.lg },
  iconWrap: {
    width: 96, height: 96, borderRadius: 48,
    backgroundColor: Colors.surfaceAlt,
    justifyContent: 'center', alignItems: 'center', ...Shadow.small,
  },
  heroTitle: { ...Typography.heading2, color: Colors.text },
  heroSub: {
    ...Typography.body, color: Colors.textSecondary,
    textAlign: 'center', lineHeight: 22,
  },

  infoBox: {
    flexDirection: 'row', gap: 10, alignItems: 'center',
    backgroundColor: Colors.infoLight, borderRadius: Radius.md,
    padding: Spacing.md, borderLeftWidth: 3, borderLeftColor: Colors.info,
    marginBottom: Spacing.md,
  },
  infoText: { ...Typography.caption, color: Colors.text, flex: 1, lineHeight: 20 },

  formCard: {
    backgroundColor: Colors.surface, borderRadius: Radius.xl,
    padding: Spacing.lg, ...Shadow.medium, gap: 4,
  },

  footerNote: {
    flexDirection: 'row', alignItems: 'flex-start', gap: 8,
    marginTop: Spacing.xl, paddingHorizontal: Spacing.sm,
  },
  footerText: { ...Typography.small, color: Colors.textLight, flex: 1, lineHeight: 18 },
});
