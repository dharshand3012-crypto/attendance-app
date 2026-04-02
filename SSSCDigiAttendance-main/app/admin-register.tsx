import React, { useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView, Pressable,
  KeyboardAvoidingView, Platform, ActivityIndicator, TextInput,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { Colors, Typography, Spacing, Radius, Shadow } from '@/constants/theme';
import { DEPARTMENTS, YEARS, SECTIONS, PERIODS, DAYS } from '@/constants/config';
import {
  registerStudent, registerTeacher,
  checkMobileExists, checkGmailExists, checkRegNumberExists,
  checkTeacherMobileExists,
} from '@/services/database';
import { useAlert } from '@/template';

type Tab = 'student' | 'teacher';

const HOSTEL_OPTIONS = ['hosteler', 'day_scholar'];

function PickerRow({
  label, options, value, onChange, required,
}: {
  label: string; options: string[]; value: string;
  onChange: (v: string) => void; required?: boolean;
}) {
  const [open, setOpen] = useState(false);
  return (
    <View style={pStyles.wrap}>
      <Text style={pStyles.label}>{label}{required ? ' *' : ''}</Text>
      <Pressable style={pStyles.selector} onPress={() => setOpen((o) => !o)}>
        <Text style={[pStyles.selectorText, !value && { color: Colors.textLight }]}>
          {value || `Select ${label}`}
        </Text>
        <MaterialIcons name={open ? 'expand-less' : 'expand-more'} size={20} color={Colors.textSecondary} />
      </Pressable>
      {open && (
        <View style={pStyles.dropdown}>
          {options.map((opt) => (
            <Pressable
              key={opt}
              style={[pStyles.option, value === opt && pStyles.optionActive]}
              onPress={() => { onChange(opt); setOpen(false); }}
            >
              <Text style={[pStyles.optionText, value === opt && { color: Colors.primary, fontWeight: '700' }]}>
                {opt}
              </Text>
              {value === opt && <MaterialIcons name="check" size={16} color={Colors.primary} />}
            </Pressable>
          ))}
        </View>
      )}
    </View>
  );
}

const pStyles = StyleSheet.create({
  wrap: { marginBottom: Spacing.sm },
  label: { ...Typography.smallMedium, color: Colors.textSecondary, marginBottom: 6 },
  selector: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    backgroundColor: Colors.background, borderRadius: Radius.md,
    borderWidth: 1.5, borderColor: Colors.border,
    paddingHorizontal: Spacing.md, paddingVertical: 12,
  },
  selectorText: { ...Typography.body, color: Colors.text },
  dropdown: {
    backgroundColor: Colors.surface, borderRadius: Radius.md,
    borderWidth: 1, borderColor: Colors.border, ...Shadow.medium,
    maxHeight: 200, overflow: 'hidden',
  },
  option: { paddingHorizontal: Spacing.md, paddingVertical: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  optionActive: { backgroundColor: Colors.surfaceAlt },
  optionText: { ...Typography.body, color: Colors.text },
});

function Field({
  label, value, onChange, placeholder, keyboardType = 'default',
  secureTextEntry = false, required = false, autoCapitalize = 'sentences',
}: any) {
  return (
    <View style={{ marginBottom: Spacing.sm }}>
      <Text style={fStyles.label}>{label}{required ? ' *' : ''}</Text>
      <TextInput
        style={fStyles.input}
        value={value}
        onChangeText={onChange}
        placeholder={placeholder}
        placeholderTextColor={Colors.textLight}
        keyboardType={keyboardType}
        secureTextEntry={secureTextEntry}
        autoCapitalize={autoCapitalize}
      />
    </View>
  );
}
const fStyles = StyleSheet.create({
  label: { ...Typography.smallMedium, color: Colors.textSecondary, marginBottom: 6 },
  input: {
    backgroundColor: Colors.background, borderRadius: Radius.md,
    borderWidth: 1.5, borderColor: Colors.border,
    paddingHorizontal: Spacing.md, paddingVertical: 12,
    ...Typography.body, color: Colors.text,
  },
});

export default function AdminRegisterScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { showAlert } = useAlert();
  const [tab, setTab] = useState<Tab>('student');
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState<string | null>(null);

  // ── Student form ──
  const [sName, setSName] = useState('');
  const [sDob, setSDob] = useState('');
  const [sDept, setSDept] = useState('');
  const [sYear, setSYear] = useState('');
  const [sSection, setSSection] = useState('');
  const [sMobile, setSMobile] = useState('');
  const [sHostel, setSHostel] = useState('');
  const [sGmail, setSGmail] = useState('');
  const [sReg, setSReg] = useState('');

  // ── Teacher form ──
  const [tName, setTName] = useState('');
  const [tMobile, setTMobile] = useState('');
  const [tDob, setTDob] = useState('');
  const [tSection, setTSection] = useState('');
  const [tDay, setTDay] = useState('');
  const [tPeriods, setTPeriods] = useState<number[]>([]);

  function resetStudent() {
    setSName(''); setSDob(''); setSDept(''); setSYear('');
    setSSection(''); setSMobile(''); setSHostel('');
    setSGmail(''); setSReg('');
  }

  function resetTeacher() {
    setTName(''); setTMobile(''); setTDob('');
    setTSection(''); setTDay(''); setTPeriods([]);
  }

  function togglePeriod(pid: number) {
    setTPeriods((p) => p.includes(pid) ? p.filter((x) => x !== pid) : [...p, pid]);
  }

  async function handleRegisterStudent() {
    if (!sName || !sDob || !sDept || !sYear || !sSection || !sMobile || !sHostel || !sGmail || !sReg) {
      showAlert('Missing Fields', 'Please fill in all required fields');
      return;
    }
    if (!/^\d{10}$/.test(sMobile)) {
      showAlert('Invalid Mobile', 'Mobile number must be 10 digits');
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(sDob)) {
      showAlert('Invalid DOB', 'Date of birth must be YYYY-MM-DD format (e.g. 2007-12-30)');
      return;
    }

    setLoading(true);
    setSuccess(null);

    // Duplicate checks
    if (await checkMobileExists(sMobile.trim())) {
      setLoading(false);
      showAlert('Already Exists', 'A student with this mobile number already exists.');
      return;
    }
    if (await checkGmailExists(sGmail.toLowerCase().trim())) {
      setLoading(false);
      showAlert('Already Exists', 'A student with this Gmail already exists.');
      return;
    }
    if (await checkRegNumberExists(sReg.trim().toUpperCase())) {
      setLoading(false);
      showAlert('Already Exists', 'A student with this registration number already exists.');
      return;
    }

    const { data, error } = await registerStudent({
      name: sName.trim(),
      dob: sDob.trim(),
      department: sDept,
      year: sYear,
      section: sSection,
      mobile: sMobile.trim(),
      hostel_status: sHostel,
      gmail: sGmail.toLowerCase().trim(),
      reg_number: sReg.trim().toUpperCase(),
    });

    setLoading(false);
    if (error || !data) {
      showAlert('Error', error?.message || 'Failed to register student');
      return;
    }

    setSuccess(`✅ Student "${sName.trim()}" registered successfully!\nLogin: Register Number + DOB`);
    resetStudent();
  }

  async function handleRegisterTeacher() {
    if (!tMobile || !tDob) {
      showAlert('Missing Fields', 'Mobile number and date of birth are required');
      return;
    }
    if (!/^\d{10}$/.test(tMobile.trim())) {
      showAlert('Invalid Mobile', 'Mobile number must be 10 digits');
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(tDob.trim())) {
      showAlert('Invalid DOB', 'Date of birth must be YYYY-MM-DD format (e.g. 2007-12-30)');
      return;
    }
    if (!tSection) {
      showAlert('Missing Section', 'Please select an assigned section');
      return;
    }

    setLoading(true);
    setSuccess(null);

    if (await checkTeacherMobileExists(tMobile.trim())) {
      setLoading(false);
      showAlert('Already Exists', 'A teacher with this mobile number is already registered.');
      return;
    }

    const { data, error } = await registerTeacher(
      tMobile.trim(), tDob.trim(),
      tName.trim() || undefined, tSection, tPeriods.sort(), tDay
    );

    setLoading(false);
    if (error || !data) {
      showAlert('Error', error?.message || 'Failed to register teacher');
      return;
    }

    setSuccess(`✅ Teacher "${tName.trim() || tMobile.trim()}" registered!\nLogin: Mobile + YYYY-MM-DD`);
    resetTeacher();
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      {/* Header */}
      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <Pressable onPress={() => router.back()} hitSlop={8}>
          <MaterialIcons name="arrow-back" size={22} color={Colors.white} />
        </Pressable>
        <Text style={styles.headerTitle}>Register Users</Text>
        <MaterialIcons name="person-add" size={22} color={Colors.accent} />
      </View>

      {/* Tab bar */}
      <View style={styles.tabBar}>
        <Pressable
          style={[styles.tab, tab === 'student' && styles.activeTab]}
          onPress={() => { setTab('student'); setSuccess(null); }}
        >
          <MaterialIcons name="school" size={18} color={tab === 'student' ? Colors.primary : Colors.textSecondary} />
          <Text style={[styles.tabText, tab === 'student' && styles.activeTabText]}>Student</Text>
        </Pressable>
        <Pressable
          style={[styles.tab, tab === 'teacher' && styles.activeTab]}
          onPress={() => { setTab('teacher'); setSuccess(null); }}
        >
          <MaterialIcons name="person" size={18} color={tab === 'teacher' ? Colors.primary : Colors.textSecondary} />
          <Text style={[styles.tabText, tab === 'teacher' && styles.activeTabText]}>Teacher</Text>
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 40 }]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* Success banner */}
        {success && (
          <View style={styles.successBanner}>
            <MaterialIcons name="check-circle" size={20} color={Colors.success} />
            <Text style={styles.successText}>{success}</Text>
          </View>
        )}

        {/* Credential info */}
        <View style={styles.credentialsCard}>
          <MaterialIcons name="key" size={18} color={Colors.accent} />
          <View style={{ flex: 1 }}>
            <Text style={styles.credTitle}>Login Credentials Assigned</Text>
            <Text style={styles.credSub}>
              Register Number / Mobile = <Text style={{ fontWeight: '700' }}>User ID</Text>
              {'\n'}Date of Birth (YYYY-MM-DD) = <Text style={{ fontWeight: '700' }}>Password</Text>
            </Text>
          </View>
        </View>

        {/* ── STUDENT FORM ── */}
        {tab === 'student' && (
          <View style={styles.formCard}>
            <Text style={styles.sectionTitle}>Student Details</Text>

            <Field label="Full Name" value={sName} onChange={setSName} placeholder="e.g. Aravind Kumar" required />
            <Field label="Date of Birth (YYYY-MM-DD)" value={sDob} onChange={setSDob} placeholder="e.g. 2007-12-30" required />
            <Field label="Mobile Number" value={sMobile} onChange={setSMobile} placeholder="10-digit number" keyboardType="phone-pad" required />
            <Field label="Gmail ID" value={sGmail} onChange={setSGmail} placeholder="student@gmail.com" keyboardType="email-address" autoCapitalize="none" required />
            <Field label="User ID (Reg. Number)" value={sReg} onChange={setSReg} placeholder="e.g. 22CSE001" autoCapitalize="characters" required />

            <PickerRow label="Department" options={DEPARTMENTS} value={sDept} onChange={setSDept} required />
            <PickerRow label="Year" options={YEARS} value={sYear} onChange={setSYear} required />
            <PickerRow label="Section" options={SECTIONS} value={sSection} onChange={setSSection} required />
            <PickerRow label="Hostel / Day Scholar" options={HOSTEL_OPTIONS} value={sHostel} onChange={setSHostel} required />

            <Pressable
              style={[styles.submitBtn, loading && { opacity: 0.7 }]}
              onPress={handleRegisterStudent}
              disabled={loading}
            >
              {loading
                ? <ActivityIndicator color={Colors.white} />
                : <>
                    <MaterialIcons name="person-add" size={20} color={Colors.white} />
                    <Text style={styles.submitBtnText}>Register Student</Text>
                  </>
              }
            </Pressable>
          </View>
        )}

        {/* ── TEACHER FORM ── */}
        {tab === 'teacher' && (
          <View style={styles.formCard}>
            <Text style={styles.sectionTitle}>Teacher Details</Text>

            <Field label="Full Name (Optional)" value={tName} onChange={setTName} placeholder="e.g. Mr. Ramesh Kumar" />
            <Field label="User ID (Mobile Number)" value={tMobile} onChange={setTMobile} placeholder="10-digit number" keyboardType="phone-pad" required />
            <Field label="Date of Birth (YYYY-MM-DD)" value={tDob} onChange={setTDob} placeholder="e.g. 2007-03-20" required />
            <PickerRow label="Assigned Section" options={SECTIONS} value={tSection} onChange={setTSection} required />
            <PickerRow label="Assigned Day" options={DAYS} value={tDay} onChange={setTDay} required />

            {/* Period picker */}
            <Text style={styles.periodsLabel}>Assigned Periods</Text>
            <Text style={styles.periodsSub}>Select which periods this teacher handles</Text>
            <View style={styles.periodsGrid}>
              {PERIODS.map((p) => {
                const selected = tPeriods.includes(p.id);
                return (
                  <Pressable
                    key={p.id}
                    style={[styles.periodChip, selected && styles.periodChipSelected]}
                    onPress={() => togglePeriod(p.id)}
                  >
                    <Text style={[styles.periodNum, selected && { color: Colors.white }]}>H{p.id}</Text>
                    <Text style={[styles.periodTime, selected && { color: 'rgba(255,255,255,0.8)' }]}>
                      {p.label.split(' ')[0]}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <Pressable
              style={[styles.submitBtn, { backgroundColor: '#1B7F4A' }, loading && { opacity: 0.7 }]}
              onPress={handleRegisterTeacher}
              disabled={loading}
            >
              {loading
                ? <ActivityIndicator color={Colors.white} />
                : <>
                    <MaterialIcons name="person-add" size={20} color={Colors.white} />
                    <Text style={styles.submitBtnText}>Register Teacher</Text>
                  </>
              }
            </Pressable>
          </View>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  header: {
    backgroundColor: Colors.primaryDark, flexDirection: 'row', alignItems: 'center',
    justifyContent: 'space-between', paddingHorizontal: Spacing.md, paddingBottom: Spacing.md,
  },
  headerTitle: { ...Typography.heading3, color: Colors.white },

  tabBar: {
    flexDirection: 'row', backgroundColor: Colors.surface,
    borderBottomWidth: 1, borderBottomColor: Colors.border,
  },
  tab: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 6, paddingVertical: 14,
  },
  activeTab: { borderBottomWidth: 2, borderBottomColor: Colors.primary },
  tabText: { ...Typography.captionMedium, color: Colors.textSecondary },
  activeTabText: { color: Colors.primary },

  content: { padding: Spacing.md },

  successBanner: {
    flexDirection: 'row', alignItems: 'flex-start', gap: 10,
    backgroundColor: Colors.successLight, borderRadius: Radius.md,
    padding: Spacing.md, borderLeftWidth: 3, borderLeftColor: Colors.success,
    marginBottom: Spacing.md,
  },
  successText: { ...Typography.caption, color: Colors.text, flex: 1, lineHeight: 20 },

  credentialsCard: {
    flexDirection: 'row', gap: 12, alignItems: 'flex-start',
    backgroundColor: Colors.warningLight, borderRadius: Radius.md,
    padding: Spacing.md, borderLeftWidth: 3, borderLeftColor: Colors.warning,
    marginBottom: Spacing.md,
  },
  credTitle: { ...Typography.captionMedium, color: Colors.text, marginBottom: 4 },
  credSub: { ...Typography.small, color: Colors.textSecondary, lineHeight: 18 },

  formCard: {
    backgroundColor: Colors.surface, borderRadius: Radius.xl,
    padding: Spacing.lg, ...Shadow.medium,
  },
  sectionTitle: { ...Typography.heading4, color: Colors.text, marginBottom: Spacing.md },

  periodsLabel: { ...Typography.smallMedium, color: Colors.textSecondary, marginTop: 4, marginBottom: 4 },
  periodsSub: { ...Typography.small, color: Colors.textLight, marginBottom: 10 },
  periodsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: Spacing.md },
  periodChip: {
    width: '22%', borderRadius: Radius.md, padding: 10, alignItems: 'center',
    backgroundColor: Colors.surfaceAlt, borderWidth: 1.5, borderColor: Colors.border,
  },
  periodChipSelected: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  periodNum: { ...Typography.captionMedium, color: Colors.primary },
  periodTime: { ...Typography.small, color: Colors.textSecondary, marginTop: 2 },

  submitBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 10, backgroundColor: Colors.primary, borderRadius: Radius.lg,
    height: 52, marginTop: Spacing.md, ...Shadow.small,
  },
  submitBtnText: { ...Typography.button, color: Colors.white },
});
