import React, { useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView, Pressable, KeyboardAvoidingView, Platform,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { Colors, Typography, Spacing, Radius, Shadow } from '@/constants/theme';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { loginAdmin } from '@/services/database';
import { loginAdminLive } from '@/services/live_attendance';
import { useApp } from '@/hooks/useApp';
import { useAlert } from '@/template';

export default function AdminLoginScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { setSession } = useApp();
  const { showAlert } = useAlert();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleLogin() {
    if (!username || !password) {
      showAlert('Error', 'Please enter username and password');
      return;
    }
    setLoading(true);
    // ── Check Live RTDB First (Workaround for Firestore Lock) ──
    let { data, error } = await loginAdminLive(username.trim(), password.trim());
    
    // Fallback to Firestore
    if (error || !data) {
      const fs = await loginAdmin(username.trim(), password.trim());
      data = fs.data;
      error = fs.error;
    }
    setLoading(false);

    if (error || !data) {
      showAlert('Login Failed', 'Invalid username or password');
      return;
    }
    await setSession({ role: 'admin', id: data.id || 'admin', name: data.name || 'Administrator' });
    setTimeout(() => router.replace('/admin-dashboard'), 50);
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <LinearGradient colors={[Colors.primaryDark, Colors.primary]} style={[styles.headerGrad, { paddingTop: insets.top + 8 }]}>
        <Pressable onPress={() => router.back()} hitSlop={8} style={styles.backBtn}>
          <MaterialIcons name="arrow-back" size={22} color={Colors.white} />
        </Pressable>
        <View style={styles.headerContent}>
          <View style={styles.adminIcon}>
            <MaterialIcons name="admin-panel-settings" size={40} color={Colors.accent} />
          </View>
          <Text style={styles.headerTitle}>Admin Portal</Text>
          <Text style={styles.headerSub}>SSEC Attendora System</Text>
        </View>
      </LinearGradient>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 40 }]}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.card}>
          <Text style={styles.formTitle}>Administrator Login</Text>
          <Text style={styles.formSub}>Restricted access — authorized personnel only</Text>


          <Input
            label="Username"
            placeholder="Enter admin username"
            value={username}
            onChangeText={setUsername}
            autoCapitalize="none"
            icon="person"
            required
          />
          <Input
            label="Password"
            placeholder="Enter password"
            value={password}
            onChangeText={setPassword}
            icon="lock"
            secureToggle
            required
          />
          <Button title="Login as Admin" onPress={handleLogin} loading={loading} />
        </View>

        <View style={styles.securityNote}>
          <MaterialIcons name="security" size={20} color={Colors.textLight} />
          <Text style={styles.securityText}>
            This portal provides full access to all attendance data, student profiles, and system reports.
          </Text>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  headerGrad: { paddingHorizontal: Spacing.md, paddingBottom: Spacing.xl },
  backBtn: { marginBottom: Spacing.md },
  headerContent: { alignItems: 'center', gap: Spacing.sm, paddingBottom: Spacing.md },
  adminIcon: {
    width: 80, height: 80, borderRadius: 40,
    backgroundColor: 'rgba(245,166,35,0.2)',
    justifyContent: 'center', alignItems: 'center',
    borderWidth: 2, borderColor: 'rgba(245,166,35,0.4)',
  },
  headerTitle: { ...Typography.heading2, color: Colors.white },
  headerSub: { ...Typography.caption, color: 'rgba(255,255,255,0.7)' },
  scroll: { flex: 1, backgroundColor: Colors.background },
  content: { padding: Spacing.md, gap: Spacing.md },
  card: {
    backgroundColor: Colors.surface, borderRadius: Radius.xl,
    padding: Spacing.lg, ...Shadow.medium,
  },
  formTitle: { ...Typography.heading3, color: Colors.text, marginBottom: 4 },
  formSub: { ...Typography.caption, color: Colors.textSecondary, marginBottom: Spacing.lg },
  defaultCred: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: Colors.warningLight, borderRadius: Radius.sm,
    padding: Spacing.sm, marginBottom: Spacing.md,
  },
  credText: { ...Typography.small, color: Colors.text, fontWeight: '600' },
  securityNote: {
    flexDirection: 'row', alignItems: 'flex-start', gap: 10,
    backgroundColor: Colors.surface, borderRadius: Radius.md,
    padding: Spacing.md, ...Shadow.small,
  },
  securityText: { ...Typography.caption, color: Colors.textSecondary, flex: 1, lineHeight: 20 },
});
