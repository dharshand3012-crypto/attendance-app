import React, { createContext, useState, useEffect, ReactNode, useCallback } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { router } from 'expo-router';
import { SESSION_KEY } from '@/constants/config';

export type UserRole = 'student' | 'teacher' | 'admin';

export interface SessionUser {
  role: UserRole;
  id: string;
  name?: string;
  section?: string;
  reg_number?: string;
  hostel_status?: string;
  department?: string;
  year?: string;
  mobile?: string;
  gmail?: string;
  dob?: string;
  assigned_periods?: number[];
  is_alternate?: boolean;
}

interface AppContextType {
  session: SessionUser | null;
  setSession: (user: SessionUser) => Promise<void>;
  loading: boolean;
  logout: () => Promise<void>;
}

export const AppContext = createContext<AppContextType | undefined>(undefined);

export function AppProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<{
    session: SessionUser | null;
    loading: boolean;
  }>({
    session: null,
    loading: true,
  });

  const loadSession = useCallback(async () => {
    try {
      const stored = await AsyncStorage.getItem(SESSION_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (parsed && parsed.role && parsed.id) {
          setState({ session: parsed, loading: false });
          return;
        }
      }
    } catch (_) {
      try { await AsyncStorage.removeItem(SESSION_KEY); } catch (_) {}
    }
    setState({ session: null, loading: false });
  }, []);

  useEffect(() => {
    loadSession();
  }, [loadSession]);

  const setSession = useCallback(async (user: SessionUser) => {
    try {
      await AsyncStorage.setItem(SESSION_KEY, JSON.stringify(user));
      setState({ session: user, loading: false });
    } catch (e) {
      console.error('Failed to set session:', e);
      setState({ session: user, loading: false });
    }
  }, []);

  const logout = useCallback(async () => {
    try {
      // 1. Remove from storage first
      await AsyncStorage.removeItem(SESSION_KEY);
      
      // 2. Clear state - this will trigger a re-render
      // We rely on the layout/screen-level <Redirect /> components OR
      // the root index.jsx to handle redirection based on the null session.
      // Explicitly calling router.replace here often causes "Maximum update depth"
      // because it conflicts with the Screen unmounting or Redirect rendering.
      setState({ session: null, loading: false });
    } catch (error) {
      console.error('Logout error:', error);
      setState({ session: null, loading: false });
    }
  }, []);

  const contextValue = React.useMemo(() => ({
    session: state.session,
    setSession,
    loading: state.loading,
    logout
  }), [state.session, state.loading, setSession, logout]);

  return (
    <AppContext.Provider value={contextValue}>
      {children}
    </AppContext.Provider>
  );
}
