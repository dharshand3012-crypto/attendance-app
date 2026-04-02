import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  View, Text, StyleSheet, ScrollView, Pressable, ActivityIndicator,
  TextInput, Modal, Platform, Animated, Linking,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import * as DocumentPicker from 'expo-document-picker';
import * as Location from 'expo-location';
import { Colors, Typography, Spacing, Radius, Shadow } from '@/constants/theme';
import { PERIODS, COLLEGE_LOCATION, getTodayDate, getCurrentPeriod, isPeriodGraceOver } from '@/constants/config';
import {
  getStudentAttendanceToday, markAttendance, getStudentMonthlyAttendance,
  getStudentOverallAttendance, calculateAttendancePercentage, uploadAttendanceFile,
} from '@/services/database';
import { markLiveAttendance } from '@/services/live_attendance';
import { useApp } from '@/hooks/useApp';
import { useAlert } from '@/template';

type Status = 'present' | 'absent' | 'od';

interface TodayRecord {
  period: number;
  status: Status;
  reason?: string;
  venue?: string;
  file_url?: string;
}

export default function AttendanceScreen() {
  const insets = useSafeAreaInsets();
  const { session, logout } = useApp();
  const { showAlert } = useAlert();
  const [todayRecords, setTodayRecords] = useState<TodayRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [monthlyPct, setMonthlyPct] = useState(0);
  const [overallPct, setOverallPct] = useState(0);

  // Marking modal state
  const [showModal, setShowModal] = useState(false);
  const [markStatus, setMarkStatus] = useState<Status>('present');
  const [reason, setReason] = useState('');
  const [venue, setVenue] = useState('');
  const [fileUri, setFileUri] = useState('');
  const [fileName, setFileName] = useState('');

  // GPS tracking state
  const [showGpsModal, setShowGpsModal] = useState(false);
  const [gpsStatus, setGpsStatus] = useState<'requesting' | 'tracking' | 'success' | 'fail'>('requesting');
  const [liveDistance, setLiveDistance] = useState<number | null>(null);
  const [liveCoords, setLiveCoords] = useState<{ lat: number; lon: number } | null>(null);
  const locationSubRef = useRef<Location.LocationSubscription | null>(null);
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const pulseLoop = useRef<Animated.CompositeAnimation | null>(null);

  const today = getTodayDate();
  const currentPeriodId = getCurrentPeriod();

  const loadData = useCallback(async () => {
    if (!session) return;
    setLoading(true);
    const [todayRes, monthRes, overallRes] = await Promise.all([
      getStudentAttendanceToday(session.id, today),
      getStudentMonthlyAttendance(session.id, new Date().getFullYear(), new Date().getMonth() + 1),
      getStudentOverallAttendance(session.id),
    ]);
    if (todayRes.data) setTodayRecords(todayRes.data as TodayRecord[]);
    if (monthRes.data) setMonthlyPct(calculateAttendancePercentage(monthRes.data));
    if (overallRes.data) setOverallPct(calculateAttendancePercentage(overallRes.data));
    setLoading(false);
  }, [session, today]);

  useEffect(() => { 
    if (session) {
      loadData(); 
    }
  }, [loadData, session]);

  useEffect(() => {
    return () => {
      stopLocationWatch();
      pulseLoop.current?.stop();
    };
  }, []);

  const isHosteler = session?.hostel_status === 'hosteler';
  const currentPeriodRecord = todayRecords.find(r => r.period === currentPeriodId);
  const isCurrentPeriodMarked = !!currentPeriodRecord;
  const isCurrentGraceOver = currentPeriodId ? isPeriodGraceOver(currentPeriodId) : false;

  function stopLocationWatch() {
    if (locationSubRef.current) {
      // Safety check for web where .remove() might behave differently or be missing from the emitter
      if (typeof locationSubRef.current.remove === 'function') {
        try {
          locationSubRef.current.remove();
        } catch (e) {
          console.log('Location cleanup warning:', e);
        }
      }
      locationSubRef.current = null;
    }
  }

  function startPulse() {
    pulseLoop.current?.stop();
    pulseAnim.setValue(1);
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, { toValue: 1.35, duration: 800, useNativeDriver: true }),
        Animated.timing(pulseAnim, { toValue: 1, duration: 800, useNativeDriver: true }),
      ])
    );
    pulseLoop.current = loop;
    loop.start();
  }

  function getDistanceMeters(lat1: number, lon1: number, lat2: number, lon2: number): number {
    const R = 6371000;
    const p1 = (lat1 * Math.PI) / 180;
    const p2 = (lat2 * Math.PI) / 180;
    const dp = ((lat2 - lat1) * Math.PI) / 180;
    const dl = ((lon2 - lon1) * Math.PI) / 180;
    const a = Math.sin(dp / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin(dl / 2) ** 2;
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }

  async function handlePresentPress() {
    if (currentPeriodId && isPeriodGraceOver(currentPeriodId)) {
      showAlert(
        'Time Expired',
        'The 3-minute grace period for marking attendance has passed. You will be automatically marked as Absent for this period. Please contact your teacher if you believe this is an error.'
      );
      return;
    }

    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== 'granted') {
      showAlert(
        'Location Required',
        'Location permission is needed to mark Present. Please enable it in your device Settings.',
        [{ text: 'OK' }]
      );
      return;
    }

    setShowGpsModal(true);
    setGpsStatus('requesting');
    setLiveDistance(null);
    setLiveCoords(null);

    stopLocationWatch();

    // Get a quick one-shot reading first so we show something fast
    try {
      const quick = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      const dist = Math.round(
        getDistanceMeters(
          quick.coords.latitude, quick.coords.longitude,
          COLLEGE_LOCATION.latitude, COLLEGE_LOCATION.longitude
        )
      );
      setLiveDistance(dist);
      setLiveCoords({ lat: quick.coords.latitude, lon: quick.coords.longitude });
      if (dist <= COLLEGE_LOCATION.radius) {
        setGpsStatus('success');
        return;
      }
    } catch (_) {
      // Ignore — fall through to watch
    }

    setGpsStatus('tracking');
    startPulse();

    try {
      const sub = await Location.watchPositionAsync(
        { accuracy: Location.Accuracy.High, distanceInterval: 3, timeInterval: 1500 },
        (loc) => {
          const dist = Math.round(
            getDistanceMeters(
              loc.coords.latitude, loc.coords.longitude,
              COLLEGE_LOCATION.latitude, COLLEGE_LOCATION.longitude
            )
          );
          setLiveDistance(dist);
          setLiveCoords({ lat: loc.coords.latitude, lon: loc.coords.longitude });

          if (dist <= COLLEGE_LOCATION.radius) {
            setGpsStatus('success');
            pulseLoop.current?.stop();
            stopLocationWatch();
          }
        }
      );
      locationSubRef.current = sub;
    } catch (e: any) {
      setGpsStatus('fail');
    }
  }

  function cancelGpsModal() {
    stopLocationWatch();
    pulseLoop.current?.stop();
    setShowGpsModal(false);
  }

  function confirmPresent() {
    cancelGpsModal();
    // Directly submit present — no extra modal needed
    doMarkPresent();
  }

  async function doMarkPresent() {
    if (!session || !currentPeriodId) return;
    setSubmitting(true);
    const { error } = await markAttendance({
      student_id: session.id,
      date: today,
      period: currentPeriodId,
      status: 'present',
      location_verified: true,
    });
    setSubmitting(false);
    if (error) {
      showAlert('Error', 'Failed to mark attendance. Please try again.');
    } else {
      // ── Live DB Sync ──
      if (session.reg_number) {
        await markLiveAttendance(session.reg_number, 'Present');
      }
      
      showAlert('Attendance Marked', `You have been marked PRESENT for Period ${currentPeriodId}.`);
      loadData();
    }
  }

  async function openMarkModal(status: Status) {
    setMarkStatus(status);
    setReason('');
    setVenue('');
    setFileUri('');
    setFileName('');
    setShowModal(true);
  }

  async function pickFile() {
    try {
      const res = await DocumentPicker.getDocumentAsync({ type: '*/*', copyToCacheDirectory: true });
      if (!res.canceled && res.assets && res.assets.length > 0) {
        setFileUri(res.assets[0].uri);
        setFileName(res.assets[0].name);
      }
    } catch (_) {
      showAlert('Error', 'Could not pick file');
    }
  }

  async function submitMark() {
    if (!session) return;

    // Validate absent
    if (markStatus === 'absent') {
      if (!reason.trim()) {
        showAlert('Required', 'Please enter a reason for absence');
        return;
      }
      if (isHosteler && !fileUri) {
        showAlert('Required', 'Hostel students must upload a leave document (e.g., parent letter, medical certificate)');
        return;
      }
    }

    // Validate OD
    if (markStatus === 'od') {
      if (!reason.trim()) {
        showAlert('Required', 'Please enter a reason for on-duty');
        return;
      }
      if (!venue.trim()) {
        showAlert('Required', 'Please enter the venue for on-duty');
        return;
      }
      if (!fileUri) {
        showAlert('Required', 'Please upload an on-duty document');
        return;
      }
    }

    setSubmitting(true);
    let fileUrl: string | undefined;

    try {
      if (fileUri && fileName) {
        const { url, error: uploadError } = await uploadAttendanceFile(fileUri, fileName, session.id);
        if (uploadError) {
          showAlert('Upload Failed', `Could not upload document: ${uploadError}. Please try again.`);
          setSubmitting(false);
          return;
        }
        fileUrl = url ?? undefined;
      }

      // Mark ONLY current period
      if (!currentPeriodId) {
        showAlert('Error', 'No active period found to mark attendance.');
        setSubmitting(false);
        return;
      }

      const { error } = await markAttendance({
        student_id: session.id,
        date: today,
        period: currentPeriodId,
        status: markStatus,
        reason: reason.trim() || undefined,
        file_url: fileUrl,
        venue: venue.trim() || undefined,
        location_verified: false,
      });

      if (error) {
        throw new Error(error.message || 'Failed to save attendance record');
      }

      // ── Live DB Sync ──
      if (session.reg_number) {
        const liveStatus = markStatus === 'od' ? 'On-Duty' : (markStatus === 'absent' ? 'Absent' : 'Present');
        await markLiveAttendance(session.reg_number, liveStatus);
      }

      setShowModal(false);
      
      showAlert(
        'Attendance Marked',
        `You have been marked as ${markStatus === 'od' ? 'On Duty' : markStatus.toUpperCase()} for Period ${currentPeriodId}.`
      );
      await loadData();
    } catch (err: any) {
      console.error('[SUBMIT] Error:', err);
      showAlert('Submission Failed', err.message || 'An unexpected error occurred. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  function getStatusColor(s: string) {
    if (s === 'present') return Colors.present;
    if (s === 'absent') return Colors.absent;
    if (s === 'od') return Colors.od;
    return Colors.border;
  }

  function getStatusLabel(s: string) {
    if (s === 'present') return 'Present';
    if (s === 'absent') return 'Absent';
    if (s === 'od') return 'On Duty';
    return 'Not Marked';
  }

  function PctCircle({ value, label, color }: { value: number; label: string; color: string }) {
    return (
      <View style={styles.pctCircle}>
        <Text style={[styles.pctValue, { color }]}>{value}%</Text>
        <Text style={styles.pctLabel}>{label}</Text>
      </View>
    );
  }

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {/* Header */}
      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <Text style={styles.welcome}>Hello, {session?.name?.split(' ')[0]} 👋</Text>
          <Text style={styles.headerSub}>Section {session?.section} • {session?.department}</Text>
        </View>
        <Pressable
          onPress={() => showAlert('Logout', 'Are you sure you want to logout?', [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Logout', style: 'destructive', onPress: logout },
          ])}
          hitSlop={8}
        >
          <MaterialIcons name="logout" size={24} color={Colors.white} />
        </Pressable>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 32 }}>
        {/* Date */}
        <View style={styles.dateBar}>
          <MaterialIcons name="today" size={16} color={Colors.primary} />
          <Text style={styles.dateText}>
            {new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
          </Text>
        </View>

        {/* Hostel badge */}
        <View style={[styles.hostelBadge, { backgroundColor: isHosteler ? '#FEF3C7' : '#EFF6FF' }]}>
          <MaterialIcons name={isHosteler ? 'hotel' : 'directions-walk'} size={16} color={isHosteler ? '#92400E' : '#1D4ED8'} />
          <Text style={[styles.hostelText, { color: isHosteler ? '#92400E' : '#1D4ED8' }]}>
            {isHosteler ? 'Hosteler — proof required for absence' : 'Day Scholar — reason required for absence'}
          </Text>
        </View>

        {/* Attendance % */}
        <View style={styles.statsCard}>
          <Text style={styles.statsTitle}>Attendance Overview</Text>
          <View style={styles.statsRow}>
            <PctCircle value={monthlyPct} label="This Month" color={monthlyPct >= 75 ? Colors.success : Colors.error} />
            <View style={styles.statsDivider} />
            <PctCircle value={overallPct} label="Overall" color={overallPct >= 75 ? Colors.success : Colors.error} />
          </View>
          {overallPct < 75 ? (
            <View style={styles.warningBanner}>
              <MaterialIcons name="warning" size={14} color={Colors.warning} />
              <Text style={styles.warningText}>Attendance below 75% — contact your department</Text>
            </View>
          ) : null}
        </View>

        {loading ? (
          <ActivityIndicator color={Colors.primary} style={{ margin: 24 }} />
        ) : (
          <>
            {todayRecords.length > 0 && (
              <View style={styles.markedCard}>
                <View style={[styles.markedBadge, { backgroundColor: getStatusColor(currentPeriodRecord?.status || todayRecords[0]?.status) + '20' }]}>
                  <MaterialIcons
                    name={(currentPeriodRecord?.status || todayRecords[0]?.status) === 'present' ? 'check-circle' : (currentPeriodRecord?.status || todayRecords[0]?.status) === 'od' ? 'work' : 'cancel'}
                    size={48}
                    color={getStatusColor(currentPeriodRecord?.status || todayRecords[0]?.status)}
                  />
                </View>
                <Text style={[styles.markedStatus, { color: getStatusColor(currentPeriodRecord?.status || todayRecords[0]?.status) }]}>
                  {currentPeriodId && currentPeriodRecord 
                    ? `You are ${getStatusLabel(currentPeriodRecord.status)} for Period ${currentPeriodId}`
                    : `Today's Attendance Summary`
                  }
                </Text>
                
                {(currentPeriodRecord?.reason || currentPeriodRecord?.venue) && (
                  <View style={styles.recordDetailBox}>
                    {currentPeriodRecord.reason && (
                      <>
                        <Text style={styles.recordDetailLabel}>Reason:</Text>
                        <Text style={styles.recordDetailText}>"{currentPeriodRecord.reason}"</Text>
                      </>
                    )}
                    {currentPeriodRecord.venue && (
                      <>
                        <Text style={[styles.recordDetailLabel, { marginTop: 8 }]}>Venue:</Text>
                        <Text style={styles.recordDetailText}>"{currentPeriodRecord.venue}"</Text>
                      </>
                    )}
                    {currentPeriodRecord.file_url && (
                      <Pressable 
                        style={styles.viewProofBtn} 
                        onPress={() => Linking.openURL(currentPeriodRecord.file_url!)}
                      >
                        <MaterialIcons name="attachment" size={16} color={Colors.primary} />
                        <Text style={styles.viewProofText}>View Uploaded Proof</Text>
                      </Pressable>
                    )}
                  </View>
                )}

                <Text style={styles.markedSub}>Attendance History for Today</Text>
                <View style={styles.periodChips}>
                  {PERIODS.map((p) => {
                    const rec = todayRecords.find((r) => r.period === p.id);
                    const isPast = p.id < (currentPeriodId || 9);
                    const isGraceOver = isPeriodGraceOver(p.id);
                    
                    let status: string = rec?.status || '';
                    if (!status && (isPast || (p.id === currentPeriodId && isGraceOver))) {
                      status = 'absent';
                    }

                    return (
                      <View
                        key={p.id}
                        style={[
                          styles.periodChip, 
                          { 
                            backgroundColor: getStatusColor(status) + '20', 
                            borderColor: getStatusColor(status),
                            opacity: status ? 1 : 0.4
                          }
                        ]}
                      >
                        <Text style={[styles.periodChipText, { color: getStatusColor(status) }]}>{p.id}</Text>
                        {status === 'absent' && !rec && (
                          <View style={styles.autoAbsentDot} />
                        )}
                      </View>
                    );
                  })}
                </View>
              </View>
            )}

            {!isCurrentPeriodMarked && currentPeriodId ? (
              <View style={styles.markSection}>
                <View style={styles.periodIndicator}>
                  <Text style={styles.periodIndicatorText}>Current: Period {currentPeriodId}</Text>
                  {isCurrentGraceOver && (
                    <View style={styles.expiredBadge}>
                      <MaterialIcons name="timer-off" size={14} color={Colors.error} />
                      <Text style={styles.expiredText}>Grace Period Over</Text>
                    </View>
                  )}
                </View>

                {isCurrentGraceOver ? (
                  <View style={styles.autoAbsentBanner}>
                    <MaterialIcons name="info" size={20} color={Colors.absent} />
                    <Text style={styles.autoAbsentText}>
                      The 3-minute grace period has ended. You are marked as Absent for this period.
                    </Text>
                  </View>
                ) : (
                  <>
                    <Text style={styles.markTitle}>
                      Mark Period {currentPeriodId} Attendance
                    </Text>
                    <Text style={styles.markSub}>
                      Select your attendance status for the current hour
                    </Text>

                    {/* PRESENT — GPS required */}
                    <Pressable
                      style={({ pressed }) => [styles.markBtn, styles.presentBtn, pressed && { opacity: 0.85 }]}
                      onPress={handlePresentPress}
                      disabled={submitting || loading}
                    >
                      {submitting ? <ActivityIndicator color={Colors.white} /> : (
                        <>
                          <MaterialIcons name="location-on" size={28} color={Colors.white} />
                          <View style={{ flex: 1 }}>
                            <Text style={styles.markBtnTitle}>Mark Present</Text>
                            <Text style={styles.markBtnSub}>GPS-verified at college campus</Text>
                          </View>
                          <MaterialIcons name="chevron-right" size={22} color="rgba(255,255,255,0.8)" />
                        </>
                      )}
                    </Pressable>

                    {/* ABSENT */}
                    <Pressable
                      style={({ pressed }) => [styles.markBtn, styles.absentBtn, pressed && { opacity: 0.85 }]}
                      onPress={() => openMarkModal('absent')}
                      disabled={submitting}
                    >
                      <MaterialIcons name="person-off" size={28} color={Colors.white} />
                      <View style={{ flex: 1 }}>
                        <Text style={styles.markBtnTitle}>Mark Absent</Text>
                        <Text style={styles.markBtnSub}>
                          {isHosteler ? 'Reason + proof document required' : 'Reason required'}
                        </Text>
                      </View>
                      <MaterialIcons name="chevron-right" size={22} color="rgba(255,255,255,0.8)" />
                    </Pressable>

                    {/* ON DUTY */}
                    <Pressable
                      style={({ pressed }) => [styles.markBtn, styles.odBtn, pressed && { opacity: 0.85 }]}
                      onPress={() => openMarkModal('od')}
                      disabled={submitting}
                    >
                      <MaterialIcons name="work-outline" size={28} color={Colors.white} />
                      <View style={{ flex: 1 }}>
                        <Text style={styles.markBtnTitle}>Mark On Duty</Text>
                        <Text style={styles.markBtnSub}>Reason + venue + document required</Text>
                      </View>
                      <MaterialIcons name="chevron-right" size={22} color="rgba(255,255,255,0.8)" />
                    </Pressable>
                  </>
                )}
              </View>
            ) : (
              <View style={[styles.markSection, styles.lockedSection]}>
                <View style={styles.lockedHeader}>
                  <MaterialIcons 
                    name={!currentPeriodId ? "schedule" : "lock"} 
                    size={20} 
                    color={Colors.textSecondary} 
                  />
                  <Text style={styles.lockedTitle}>
                    {!currentPeriodId ? "No Active Period" : "Attendance Recorded"}
                  </Text>
                </View>
                <Text style={styles.lockedSub}>
                  {!currentPeriodId 
                    ? "Next period starts soon. Check the schedule below."
                    : `You have already recorded your attendance for Period ${currentPeriodId}.`
                  }
                </Text>
              </View>
            )}
          </>
        )}

        {/* Period schedule */}
        <View style={styles.scheduleCard}>
          <Text style={styles.scheduleTitle}>Today&apos;s Schedule</Text>
          {PERIODS.map((p) => (
            <View key={p.id} style={[styles.periodRow, p.id === currentPeriodId && styles.currentPeriod]}>
              <View style={[styles.periodNum, p.id === currentPeriodId && { backgroundColor: Colors.accent }]}>
                <Text style={[styles.periodNumText, p.id === currentPeriodId && { color: Colors.primary }]}>{p.id}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.periodName}>{p.name}</Text>
                <Text style={styles.periodTime}>{p.label}</Text>
              </View>
              {p.id === currentPeriodId ? (
                <View style={styles.nowBadge}><Text style={styles.nowText}>NOW</Text></View>
              ) : null}
            </View>
          ))}
        </View>
      </ScrollView>

      {/* ── GPS Live Tracking Modal ── */}
      <Modal visible={showGpsModal} transparent animationType="fade" onRequestClose={cancelGpsModal}>
        <View style={styles.gpsOverlay}>
          <View style={styles.gpsCard}>
            <View style={styles.gpsHeader}>
              <MaterialIcons name="gps-fixed" size={22} color={Colors.present} />
              <Text style={styles.gpsTitle}>GPS Location Verification</Text>
            </View>

            {gpsStatus === 'requesting' && (
              <View style={styles.gpsCenter}>
                <ActivityIndicator size="large" color={Colors.primary} />
                <Text style={styles.gpsStatusText}>Getting your location...</Text>
              </View>
            )}

            {gpsStatus === 'tracking' && (
              <View style={styles.gpsCenter}>
                <View style={styles.pulseWrap}>
                  <Animated.View style={[styles.pulseRing, { transform: [{ scale: pulseAnim }] }]} />
                  <View style={styles.pulseCore}>
                    <MaterialIcons name="my-location" size={28} color={Colors.white} />
                  </View>
                </View>
                <Text style={styles.gpsStatusText}>Tracking your live location...</Text>
                {liveDistance !== null ? (
                  <View style={styles.distanceBox}>
                    <Text style={[styles.distanceValue, { color: liveDistance <= COLLEGE_LOCATION.radius ? Colors.present : Colors.absent }]}>
                      {liveDistance}m
                    </Text>
                    <Text style={styles.distanceLabel}>from college</Text>
                    <View style={[styles.distancePill, { backgroundColor: liveDistance <= COLLEGE_LOCATION.radius ? Colors.present + '20' : Colors.absent + '20' }]}>
                      <MaterialIcons
                        name={liveDistance <= COLLEGE_LOCATION.radius ? 'check-circle' : 'cancel'}
                        size={14}
                        color={liveDistance <= COLLEGE_LOCATION.radius ? Colors.present : Colors.absent}
                      />
                      <Text style={[styles.distancePillText, { color: liveDistance <= COLLEGE_LOCATION.radius ? Colors.present : Colors.absent }]}>
                        {liveDistance <= COLLEGE_LOCATION.radius ? 'Within range' : `Must be within ${COLLEGE_LOCATION.radius}m`}
                      </Text>
                    </View>
                  </View>
                ) : (
                  <Text style={styles.gpsWaitText}>Acquiring GPS signal...</Text>
                )}
                {liveCoords ? (
                  <Text style={styles.gpsCoordsText}>
                    {liveCoords.lat.toFixed(5)}°N, {liveCoords.lon.toFixed(5)}°E
                  </Text>
                ) : null}
                <View style={styles.gpsInfoBox}>
                  <MaterialIcons name="school" size={13} color={Colors.textSecondary} />
                  <Text style={styles.gpsInfoText}>{COLLEGE_LOCATION.name}</Text>
                </View>
              </View>
            )}

            {gpsStatus === 'success' && (
              <View style={styles.gpsCenter}>
                <View style={styles.successCircle}>
                  <MaterialIcons name="check-circle" size={72} color={Colors.present} />
                </View>
                <Text style={[styles.gpsStatusText, { color: Colors.present, fontWeight: '700', fontSize: 18 }]}>
                  Location Verified!
                </Text>
                {liveDistance !== null ? (
                  <Text style={styles.distanceLabel}>You are {liveDistance}m from college</Text>
                ) : null}
                {liveCoords ? (
                  <Text style={styles.gpsCoordsText}>
                    {liveCoords.lat.toFixed(5)}°N, {liveCoords.lon.toFixed(5)}°E
                  </Text>
                ) : null}
                <Pressable
                  style={({ pressed }) => [styles.gpsConfirmBtn, pressed && { opacity: 0.85 }]}
                  onPress={confirmPresent}
                >
                  <MaterialIcons name="fact-check" size={20} color={Colors.white} />
                  <Text style={styles.gpsConfirmText}>Confirm & Mark Present</Text>
                </Pressable>
              </View>
            )}

            {gpsStatus === 'fail' && (
              <View style={styles.gpsCenter}>
                <MaterialIcons name="location-off" size={64} color={Colors.absent} />
                <Text style={[styles.gpsStatusText, { color: Colors.absent }]}>Location Error</Text>
                <View style={styles.gpsInfoBox}>
                  <MaterialIcons name="info-outline" size={14} color={Colors.textSecondary} />
                  <Text style={styles.gpsInfoText}>
                    Could not access GPS. Please enable location in Settings and try again.
                  </Text>
                </View>
              </View>
            )}

            <Pressable style={styles.gpsCancelBtn} onPress={cancelGpsModal}>
              <Text style={styles.gpsCancelText}>Cancel</Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      {/* ── Absent / OD Mark Modal ── */}
      <Modal visible={showModal} transparent animationType="slide" onRequestClose={() => setShowModal(false)}>
        <Pressable style={styles.modalBackdrop} onPress={() => setShowModal(false)} />
        <View style={[styles.modalSheet, { paddingBottom: insets.bottom + 24 }]}>
          <View style={styles.modalHandle} />

          <View style={styles.modalTitleRow}>
            <MaterialIcons
              name={markStatus === 'absent' ? 'person-off' : 'work-outline'}
              size={22}
              color={markStatus === 'absent' ? Colors.absent : Colors.od}
            />
            <Text style={styles.modalTitle}>
              {markStatus === 'absent' ? 'Mark Absent' : 'Mark On Duty'}
            </Text>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
            {/* Hostel info banner */}
            {markStatus === 'absent' ? (
              <View style={[styles.infoNote, { backgroundColor: isHosteler ? '#FEF3C7' : '#EFF6FF', borderLeftColor: isHosteler ? '#F59E0B' : '#3B82F6' }]}>
                <MaterialIcons name={isHosteler ? 'hotel' : 'directions-walk'} size={16} color={isHosteler ? '#92400E' : '#1D4ED8'} />
                <Text style={[styles.infoNoteText, { color: isHosteler ? '#92400E' : '#1D4ED8' }]}>
                  {isHosteler
                    ? 'Hosteler: A proof document (parent letter / medical certificate) is REQUIRED'
                    : 'Day Scholar: Only a reason is required for absence'}
                </Text>
              </View>
            ) : null}

            {/* Reason */}
            <Text style={styles.inputLabel}>
              {markStatus === 'absent' ? 'Reason for Absence *' : 'Reason for On Duty *'}
            </Text>
            <TextInput
              style={styles.textArea}
              value={reason}
              onChangeText={setReason}
              placeholder={markStatus === 'od' ? 'e.g. Industrial visit, sports event...' : 'e.g. Fever, family function...'}
              multiline
              numberOfLines={3}
              placeholderTextColor={Colors.textLight}
            />

            {/* Venue (OD only) */}
            {markStatus === 'od' ? (
              <>
                <Text style={styles.inputLabel}>Venue / Location *</Text>
                <TextInput
                  style={styles.inputField}
                  value={venue}
                  onChangeText={setVenue}
                  placeholder="Enter venue or location"
                  placeholderTextColor={Colors.textLight}
                />
              </>
            ) : null}

            {/* File upload */}
            {(markStatus === 'od' || (markStatus === 'absent' && isHosteler)) ? (
              <>
                <Text style={styles.inputLabel}>
                  {markStatus === 'od' ? 'OD Document *' : 'Leave Proof Document *'}
                </Text>
                <Pressable
                  style={({ pressed }) => [styles.uploadBtn, pressed && { opacity: 0.8 }, fileUri ? styles.uploadBtnFilled : null]}
                  onPress={pickFile}
                >
                  <MaterialIcons name={fileUri ? 'attach-file' : 'upload-file'} size={20} color={fileUri ? Colors.success : Colors.primary} />
                  <Text style={[styles.uploadText, fileUri ? { color: Colors.success } : null]} numberOfLines={1}>
                    {fileName || (markStatus === 'od' ? 'Upload OD document...' : 'Upload leave proof...')}
                  </Text>
                  {fileUri ? <MaterialIcons name="check-circle" size={16} color={Colors.success} /> : null}
                </Pressable>
              </>
            ) : null}

            <View style={{ gap: 12, marginTop: 16 }}>
              <Pressable
                style={({ pressed }) => [
                  styles.submitBtn,
                  { backgroundColor: markStatus === 'od' ? Colors.od : Colors.absent },
                  pressed && { opacity: 0.85 },
                  submitting && { opacity: 0.7 },
                ]}
                onPress={submitMark}
                disabled={submitting}
              >
                {submitting
                  ? <ActivityIndicator color={Colors.white} />
                  : <Text style={styles.submitBtnText}>Confirm & Submit</Text>}
              </Pressable>
              <Pressable style={styles.cancelBtn} onPress={() => setShowModal(false)}>
                <Text style={styles.cancelText}>Cancel</Text>
              </Pressable>
            </View>
          </ScrollView>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  header: {
    backgroundColor: Colors.primary,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.md,
  },
  welcome: { ...Typography.heading3, color: Colors.white },
  headerSub: { ...Typography.small, color: 'rgba(255,255,255,0.7)', marginTop: 2 },
  hostelBadge: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    marginHorizontal: Spacing.md, marginTop: Spacing.md,
    borderRadius: Radius.md, paddingHorizontal: Spacing.md, paddingVertical: 8,
  },
  hostelText: { ...Typography.small, flex: 1, lineHeight: 18 },
  dateBar: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: Colors.surface, marginHorizontal: Spacing.md, marginTop: Spacing.sm,
    borderRadius: Radius.md, padding: Spacing.sm + 4, ...Shadow.small,
  },
  dateText: { ...Typography.captionMedium, color: Colors.text },
  statsCard: {
    backgroundColor: Colors.surface, marginHorizontal: Spacing.md, marginTop: Spacing.md,
    borderRadius: Radius.xl, padding: Spacing.lg, ...Shadow.medium, marginBottom: Spacing.md,
  },
  statsTitle: { ...Typography.heading4, color: Colors.text, marginBottom: Spacing.md },
  statsRow: { flexDirection: 'row', justifyContent: 'space-around' },
  pctCircle: { alignItems: 'center', gap: 4 },
  pctValue: { fontSize: 32, fontWeight: '700' },
  pctLabel: { ...Typography.caption, color: Colors.textSecondary },
  statsDivider: { width: 1, backgroundColor: Colors.border },
  warningBanner: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    backgroundColor: Colors.warningLight, borderRadius: Radius.sm,
    padding: Spacing.sm, marginTop: Spacing.sm,
  },
  warningText: { ...Typography.small, color: Colors.text },
  markedCard: {
    backgroundColor: Colors.surface, marginHorizontal: Spacing.md,
    borderRadius: Radius.xl, padding: Spacing.lg, alignItems: 'center',
    gap: Spacing.sm, ...Shadow.medium, marginBottom: Spacing.md,
  },
  markedBadge: { width: 96, height: 96, borderRadius: 48, justifyContent: 'center', alignItems: 'center' },
  markedStatus: { ...Typography.heading2, textAlign: 'center' },
  periodChips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, justifyContent: 'center', marginTop: 4 },
  periodChip: { width: 36, height: 36, borderRadius: 18, justifyContent: 'center', alignItems: 'center', borderWidth: 1.5 },
  periodChipText: { ...Typography.smallMedium },
  markSection: { marginHorizontal: Spacing.md, marginBottom: Spacing.md, gap: Spacing.sm },
  markTitle: { ...Typography.heading3, color: Colors.text },
  markSub: { ...Typography.caption, color: Colors.textSecondary, marginBottom: 4 },
  markBtn: {
    borderRadius: Radius.xl, padding: Spacing.lg,
    flexDirection: 'row', alignItems: 'center', gap: 12, ...Shadow.medium,
  },
  presentBtn: { backgroundColor: Colors.present },
  absentBtn: { backgroundColor: Colors.absent },
  odBtn: { backgroundColor: Colors.od },
  markBtnTitle: { ...Typography.heading4, color: Colors.white },
  markBtnSub: { ...Typography.small, color: 'rgba(255,255,255,0.8)', marginTop: 2 },
  scheduleCard: {
    backgroundColor: Colors.surface, marginHorizontal: Spacing.md,
    borderRadius: Radius.xl, padding: Spacing.lg, ...Shadow.small,
  },
  scheduleTitle: { ...Typography.heading4, color: Colors.text, marginBottom: Spacing.md },
  periodRow: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: Colors.border,
  },
  currentPeriod: { backgroundColor: Colors.accentLight + '30', borderRadius: Radius.sm, paddingHorizontal: 8 },
  periodNum: { width: 32, height: 32, borderRadius: 16, backgroundColor: Colors.surfaceAlt, justifyContent: 'center', alignItems: 'center' },
  periodNumText: { ...Typography.captionMedium, color: Colors.primary },
  periodName: { ...Typography.captionMedium, color: Colors.text },
  periodTime: { ...Typography.small, color: Colors.textSecondary },
  nowBadge: { backgroundColor: Colors.accent, borderRadius: Radius.full, paddingHorizontal: 8, paddingVertical: 2 },
  nowText: { ...Typography.smallMedium, color: Colors.primary },

  // GPS Modal
  gpsOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.65)', justifyContent: 'center', alignItems: 'center', padding: Spacing.lg },
  gpsCard: { backgroundColor: Colors.surface, borderRadius: Radius.xxl, padding: Spacing.xl, width: '100%', maxWidth: 400, ...Shadow.large },
  gpsHeader: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    borderBottomWidth: 1, borderBottomColor: Colors.border,
    paddingBottom: Spacing.md, marginBottom: Spacing.lg,
  },
  gpsTitle: { ...Typography.heading3, color: Colors.text },
  gpsCenter: { alignItems: 'center', gap: Spacing.md, paddingVertical: Spacing.sm },
  gpsStatusText: { ...Typography.bodyMedium, color: Colors.text, textAlign: 'center' },
  gpsWaitText: { ...Typography.caption, color: Colors.textSecondary },
  pulseWrap: { width: 110, height: 110, justifyContent: 'center', alignItems: 'center', marginBottom: 4 },
  pulseRing: { position: 'absolute', width: 110, height: 110, borderRadius: 55, backgroundColor: Colors.primary + '25', borderWidth: 2, borderColor: Colors.primary + '50' },
  pulseCore: { width: 68, height: 68, borderRadius: 34, backgroundColor: Colors.primary, justifyContent: 'center', alignItems: 'center', ...Shadow.small },
  distanceBox: { alignItems: 'center', gap: 6 },
  distanceValue: { fontSize: 42, fontWeight: '800', lineHeight: 48 },
  distanceLabel: { ...Typography.caption, color: Colors.textSecondary },
  distancePill: { flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: Radius.full, paddingHorizontal: 12, paddingVertical: 4 },
  distancePillText: { ...Typography.smallMedium },
  gpsCoordsText: { ...Typography.small, color: Colors.textLight, fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace', marginTop: 2 },
  gpsInfoBox: { flexDirection: 'row', gap: 6, alignItems: 'flex-start', backgroundColor: Colors.surfaceAlt, borderRadius: Radius.md, padding: Spacing.sm, marginTop: 4 },
  gpsInfoText: { ...Typography.small, color: Colors.textSecondary, flex: 1, lineHeight: 18 },
  successCircle: { marginBottom: 4 },
  gpsConfirmBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    backgroundColor: Colors.present, borderRadius: Radius.lg,
    paddingHorizontal: 28, paddingVertical: 14, marginTop: 8, ...Shadow.small,
  },
  gpsConfirmText: { ...Typography.button, color: Colors.white },
  gpsCancelBtn: { alignItems: 'center', marginTop: Spacing.lg, paddingVertical: 10, borderTopWidth: 1, borderTopColor: Colors.border },
  gpsCancelText: { ...Typography.bodyMedium, color: Colors.textSecondary },

  // Absent/OD Modal
  modalBackdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.5)' },
  modalSheet: {
    position: 'absolute', bottom: 0, left: 0, right: 0,
    backgroundColor: Colors.surface,
    borderTopLeftRadius: Radius.xxl, borderTopRightRadius: Radius.xxl,
    padding: Spacing.lg, maxHeight: '90%', ...Shadow.large,
  },
  modalHandle: { width: 40, height: 4, borderRadius: 2, backgroundColor: Colors.border, alignSelf: 'center', marginBottom: Spacing.md },
  modalTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: Spacing.md },
  modalTitle: { ...Typography.heading3, color: Colors.text },
  infoNote: {
    flexDirection: 'row', alignItems: 'flex-start', gap: 8,
    borderRadius: Radius.md, padding: Spacing.md, marginBottom: Spacing.md,
    borderLeftWidth: 3,
  },
  infoNoteText: { ...Typography.small, flex: 1, lineHeight: 20 },
  inputLabel: { ...Typography.captionMedium, color: Colors.text, marginBottom: 6 },
  textArea: {
    backgroundColor: Colors.background, borderRadius: Radius.md,
    borderWidth: 1.5, borderColor: Colors.border, padding: Spacing.md,
    ...Typography.body, color: Colors.text, minHeight: 80,
    textAlignVertical: 'top', marginBottom: Spacing.md,
  },
  inputField: {
    backgroundColor: Colors.background, borderRadius: Radius.md,
    borderWidth: 1.5, borderColor: Colors.border, padding: Spacing.md,
    ...Typography.body, color: Colors.text, height: 50, marginBottom: Spacing.md,
  },
  uploadBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    backgroundColor: Colors.surfaceAlt, borderRadius: Radius.md,
    borderWidth: 1.5, borderColor: Colors.primary, borderStyle: 'dashed',
    padding: Spacing.md, marginBottom: Spacing.md,
  },
  uploadBtnFilled: { borderStyle: 'solid', borderColor: Colors.success, backgroundColor: '#F0FDF4' },
  uploadText: { ...Typography.captionMedium, color: Colors.primary, flex: 1 },
  submitBtn: { height: 50, borderRadius: Radius.md, justifyContent: 'center', alignItems: 'center' },
  submitBtnText: { ...Typography.button, color: Colors.white },
  cancelBtn: { height: 44, justifyContent: 'center', alignItems: 'center' },
  cancelText: { ...Typography.bodyMedium, color: Colors.textSecondary },
  recordDetailBox: { 
    backgroundColor: Colors.surfaceAlt, borderRadius: Radius.md, 
    padding: Spacing.sm, marginTop: 4, marginBottom: 8, 
    width: '100%', alignItems: 'center' 
  },
  recordDetailLabel: { ...Typography.smallMedium, color: Colors.textSecondary, marginBottom: 2 },
  recordDetailText: { ...Typography.caption, color: Colors.text, textAlign: 'center', fontStyle: 'italic' },
  viewProofBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    marginTop: 10, paddingTop: 8, borderTopWidth: 1, borderTopColor: Colors.border,
  },
  viewProofText: { ...Typography.captionMedium, color: Colors.primary, textDecorationLine: 'underline' },
  markedSub: { ...Typography.caption, color: Colors.textSecondary, marginTop: Spacing.md },
  lockedSection: {
    backgroundColor: Colors.surface, padding: Spacing.lg, borderRadius: Radius.xl,
    borderWidth: 1.5, borderColor: Colors.border, borderStyle: 'dotted',
    alignItems: 'center', opacity: 0.9,
  },
  lockedHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 },
  lockedTitle: { ...Typography.heading4, color: Colors.textSecondary },
  lockedSub: { ...Typography.caption, color: Colors.textLight, textAlign: 'center', lineHeight: 18 },

  // New styles for period-by-period marking
  periodIndicator: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  periodIndicatorText: { ...Typography.captionMedium, color: Colors.primary, fontWeight: '700' },
  expiredBadge: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: Colors.error + '15', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 12 },
  expiredText: { fontSize: 11, color: Colors.error, fontWeight: '600' },
  autoAbsentBanner: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: Colors.absent + '10', padding: 16, borderRadius: Radius.md, borderLeftWidth: 4, borderLeftColor: Colors.absent, marginTop: 8 },
  autoAbsentText: { ...Typography.body, color: Colors.absent, flex: 1, fontSize: 14 },
  autoAbsentDot: { position: 'absolute', top: -2, right: -2, width: 8, height: 8, borderRadius: 4, backgroundColor: Colors.absent, borderWidth: 1, borderColor: Colors.white },
});
