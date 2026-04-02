import React, { useState } from 'react';
import {
  View, Text, StyleSheet, Pressable, Modal, TouchableOpacity,
  Platform,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { Colors, Typography, Spacing, Radius, Shadow } from '@/constants/theme';

export default function RoleSelectScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <View style={[styles.container, { paddingTop: insets.top, paddingBottom: insets.bottom + 24 }]}>
      {/* Header */}
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.backBtn} hitSlop={8}>
          <MaterialIcons name="arrow-back" size={22} color={Colors.white} />
        </Pressable>
        <View style={styles.headerTitle}>
          <Text style={styles.headerText}>SSEC</Text>
          <Text style={styles.headerSub}>Select Your Role</Text>
        </View>
        <Pressable onPress={() => setMenuOpen(true)} style={styles.menuBtn} hitSlop={8}>
          <MaterialIcons name="menu" size={26} color={Colors.white} />
        </Pressable>
      </View>

      {/* Hero */}
      <LinearGradient
        colors={[Colors.primary, Colors.primaryLight]}
        style={styles.hero}
      >
        <MaterialIcons name="how-to-reg" size={64} color={Colors.accent} />
        <Text style={styles.heroTitle}>Who are you?</Text>
        <Text style={styles.heroSubtitle}>Select your role to continue with{'\n'}digital attendance management</Text>
      </LinearGradient>

      {/* Role Cards */}
      <View style={styles.cards}>
        <RoleCard
          icon="person"
          title="Student"
          subtitle="Mark your daily attendance"
          color={Colors.info}
          onPress={() => router.push('/student-login')}
        />
        <RoleCard
          icon="person-search"
          title="Teacher"
          subtitle="Manage class attendance hourly"
          color={Colors.success}
          onPress={() => router.push('/teacher-login')}
        />
      </View>

      {/* Hamburger Menu Modal */}
      <Modal
        visible={menuOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setMenuOpen(false)}
      >
        <Pressable style={styles.backdrop} onPress={() => setMenuOpen(false)} />
        <View style={[styles.drawer, { paddingBottom: insets.bottom + 24 }]}>
          <View style={styles.drawerHandle} />
          <Text style={styles.drawerTitle}>Login Options</Text>

          {[
            { icon: 'person', label: 'Student Login', route: '/student-login' },
            { icon: 'person-search', label: 'Teacher Login', route: '/teacher-login' },
            { icon: 'admin-panel-settings', label: 'Admin Login', route: '/admin-login' },
          ].map((item) => (
            <TouchableOpacity
              key={item.label}
              style={styles.drawerItem}
              onPress={() => { setMenuOpen(false); router.push(item.route as any); }}
              activeOpacity={0.7}
            >
              <View style={styles.drawerIconWrap}>
                <MaterialIcons name={item.icon as any} size={22} color={Colors.primary} />
              </View>
              <Text style={styles.drawerItemText}>{item.label}</Text>
              <MaterialIcons name="chevron-right" size={20} color={Colors.textLight} />
            </TouchableOpacity>
          ))}
        </View>
      </Modal>
    </View>
  );
}

function RoleCard({ icon, title, subtitle, color, onPress }: {
  icon: string; title: string; subtitle: string; color: string; onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.card, pressed && { transform: [{ scale: 0.97 }], opacity: 0.9 }]}
    >
      <View style={[styles.cardIcon, { backgroundColor: color + '20' }]}>
        <MaterialIcons name={icon as any} size={40} color={color} />
      </View>
      <View style={styles.cardBody}>
        <Text style={styles.cardTitle}>{title}</Text>
        <Text style={styles.cardSub}>{subtitle}</Text>
      </View>
      <View style={[styles.cardArrow, { backgroundColor: color }]}>
        <MaterialIcons name="arrow-forward" size={18} color={Colors.white} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.primary,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.md,
    gap: Spacing.sm,
  },
  backBtn: { padding: 4 },
  headerTitle: { flex: 1 },
  headerText: { ...Typography.heading4, color: Colors.white, letterSpacing: 2 },
  headerSub: { ...Typography.small, color: 'rgba(255,255,255,0.7)' },
  menuBtn: { padding: 4 },
  hero: {
    marginHorizontal: Spacing.md,
    marginTop: Spacing.md,
    borderRadius: Radius.xl,
    padding: Spacing.xl,
    alignItems: 'center',
    gap: Spacing.sm,
  },
  heroTitle: { ...Typography.heading2, color: Colors.white },
  heroSubtitle: { ...Typography.body, color: 'rgba(255,255,255,0.75)', textAlign: 'center', lineHeight: 24 },
  cards: { flex: 1, padding: Spacing.md, gap: Spacing.md, justifyContent: 'center' },
  card: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.xl,
    padding: Spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    ...Shadow.medium,
  },
  cardIcon: {
    width: 72,
    height: 72,
    borderRadius: Radius.lg,
    justifyContent: 'center',
    alignItems: 'center',
  },
  cardBody: { flex: 1 },
  cardTitle: { ...Typography.heading3, color: Colors.text },
  cardSub: { ...Typography.caption, color: Colors.textSecondary, marginTop: 4 },
  cardArrow: {
    width: 36,
    height: 36,
    borderRadius: Radius.full,
    justifyContent: 'center',
    alignItems: 'center',
  },
  backdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.4)' },
  drawer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: Colors.surface,
    borderTopLeftRadius: Radius.xxl,
    borderTopRightRadius: Radius.xxl,
    padding: Spacing.lg,
    ...Shadow.large,
  },
  drawerHandle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: Colors.border,
    alignSelf: 'center',
    marginBottom: Spacing.md,
  },
  drawerTitle: { ...Typography.heading3, color: Colors.text, marginBottom: Spacing.md },
  drawerItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  drawerIconWrap: {
    width: 44,
    height: 44,
    borderRadius: Radius.md,
    backgroundColor: Colors.surfaceAlt,
    justifyContent: 'center',
    alignItems: 'center',
  },
  drawerItemText: { ...Typography.bodyMedium, color: Colors.text, flex: 1 },
});
