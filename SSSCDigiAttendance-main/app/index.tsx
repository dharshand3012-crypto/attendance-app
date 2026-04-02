import React, { useEffect } from 'react';
import {
  View, Text, StyleSheet, Pressable, Dimensions,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { Colors, Typography, Spacing, Radius, Shadow } from '@/constants/theme';
import { useApp } from '@/hooks/useApp';

const { width, height } = Dimensions.get('window');

export default function LandingScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { session, loading } = useApp();

  useEffect(() => {
    if (loading) return;
    if (session?.role === 'student') router.replace('/(tabs)');
    else if (session?.role === 'teacher') router.replace('/teacher-dashboard');
    else if (session?.role === 'admin') router.replace('/admin-dashboard');
  }, [session, loading]);

  if (loading) return null;

  return (
    <View style={styles.container}>
      {/* New hero background */}
      <Image
        source={require('@/assets/attendora-hero.png')}
        style={styles.heroBg}
        contentFit="cover"
      />

      {/* Bottom gradient for CTA area */}
      <LinearGradient
        colors={['transparent', 'rgba(15, 35, 71, 0.55)', 'rgba(15, 35, 71, 0.92)']}
        style={styles.bottomGrad}
      />

      {/* Top status area */}
      <View style={[styles.topBar, { paddingTop: insets.top + 12 }]}>
        <View style={styles.badge}>
          <MaterialIcons name="school" size={14} color={Colors.accent} />
          <Text style={styles.badgeText}>Sree Sakthi Engineering College</Text>
        </View>
      </View>

      {/* Bottom CTA area */}
      <View style={[styles.bottomArea, { paddingBottom: insets.bottom + 32 }]}>
        <View style={styles.features}>
          {[
            { icon: 'location-on', text: 'GPS-Verified Attendance' },
            { icon: 'groups', text: '13 Sections · All Departments' },
            { icon: 'schedule', text: '8 Academic Periods Daily' },
          ].map((f) => (
            <View key={f.text} style={styles.feature}>
              <View style={styles.featureIcon}>
                <MaterialIcons name={f.icon as any} size={14} color={Colors.accent} />
              </View>
              <Text style={styles.featureText}>{f.text}</Text>
            </View>
          ))}
        </View>

        <Pressable
          style={({ pressed }) => [styles.cta, pressed && { opacity: 0.9 }]}
          onPress={() => router.push('/role-select')}
        >
          <Text style={styles.ctaText}>Get Started</Text>
          <MaterialIcons name="arrow-forward" size={20} color={Colors.primary} />
        </Pressable>

        <Text style={styles.footer}>Powered by OnSpace · Secure Digital Attendance</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F0F6FF' },
  heroBg: {
    position: 'absolute',
    top: 0, left: 0, right: 0,
    height: height * 0.72,
  },
  bottomGrad: {
    position: 'absolute',
    bottom: 0, left: 0, right: 0,
    height: height * 0.45,
  },
  topBar: {
    paddingHorizontal: Spacing.lg,
    alignItems: 'flex-end',
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(15,35,71,0.75)',
    borderRadius: Radius.full,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderWidth: 1,
    borderColor: 'rgba(245,166,35,0.4)',
  },
  badgeText: { ...Typography.smallMedium, color: Colors.accent },
  bottomArea: {
    position: 'absolute',
    bottom: 0, left: 0, right: 0,
    paddingHorizontal: Spacing.xl,
    gap: Spacing.md,
  },
  features: { gap: 8, marginBottom: 4 },
  feature: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  featureIcon: {
    width: 28, height: 28, borderRadius: Radius.sm,
    backgroundColor: 'rgba(245,166,35,0.2)',
    justifyContent: 'center', alignItems: 'center',
  },
  featureText: { ...Typography.caption, color: 'rgba(255,255,255,0.85)' },
  cta: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 10, backgroundColor: Colors.accent,
    borderRadius: Radius.lg, height: 56, ...Shadow.large,
  },
  ctaText: { fontSize: 18, fontWeight: '700', color: Colors.primary },
  footer: {
    ...Typography.small, color: 'rgba(255,255,255,0.45)', textAlign: 'center',
  },
});
