import React from 'react';
import { Stack } from 'expo-router';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AlertProvider } from '@/template';
import { AppProvider } from '@/contexts/AppContext';
import { StatusBar } from 'expo-status-bar';

export default function RootLayout() {
  return (
    <AlertProvider>
      <AppProvider>
        <SafeAreaProvider>
          <StatusBar style="light" />
          <Stack screenOptions={{ headerShown: false }}>
            <Stack.Screen name="index" options={{ headerShown: false }} />
            <Stack.Screen name="role-select" options={{ headerShown: false }} />
            <Stack.Screen name="student-login" options={{ headerShown: false }} />
            <Stack.Screen name="teacher-login" options={{ headerShown: false }} />
            <Stack.Screen name="admin-login" options={{ headerShown: false }} />
            <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
            <Stack.Screen name="teacher-dashboard" options={{ headerShown: false }} />
            <Stack.Screen name="teacher-section" options={{ headerShown: false }} />
            <Stack.Screen name="admin-dashboard" options={{ headerShown: false }} />
            <Stack.Screen name="admin-analytics" options={{ headerShown: false }} />
            <Stack.Screen name="admin-export" options={{ headerShown: false }} />
            <Stack.Screen name="admin-timetable" options={{ headerShown: false }} />
            <Stack.Screen name="admin-register" options={{ headerShown: false }} />
          </Stack>
        </SafeAreaProvider>
      </AppProvider>
    </AlertProvider>
  );
}
