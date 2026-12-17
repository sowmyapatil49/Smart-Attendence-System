import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import { auth, googleAuthProvider } from '../lib/firebase';
import { AuthUser, UserRole } from '../types/attendease';
import { apiRequest } from '../utils/api';

interface PendingGoogleProfile {
  idToken: string;
  email: string;
  fullName: string;
}

interface AuthContextValue {
  user: AuthUser | null;
  token: string | null;
  loading: boolean;
  pendingGoogleProfile: PendingGoogleProfile | null;
  loginWithCredentials: (
    identifier: string,
    password: string,
    expectedRole?: UserRole
  ) => Promise<void>;
  registerStudent: (payload: {
    fullName: string;
    usn: string;
    email: string;
    password: string;
    department: string;
    semester: number;
    section: string;
  }) => Promise<void>;
  claimPortalRole: (role: UserRole, password: string) => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  completeGoogleProfile: (payload: {
    usn: string;
    department: string;
    semester: number;
    section: string;
  }) => Promise<void>;
  cancelPendingGoogle: () => Promise<void>;
  refreshUser: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [pendingGoogleProfile, setPendingGoogleProfile] = useState<PendingGoogleProfile | null>(
    null
  );

  // Sync Firebase auth session on mount (if user already signed in via Google)
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      if (!fbUser) {
        setLoading(false);
        return;
      }
      try {
        const idToken = await fbUser.getIdToken();
        const res = await apiRequest<{
          needsStudentProfile: boolean;
          user?: AuthUser;
          email?: string;
          fullName?: string;
        }>('/api/auth/firebase-sync', {
          method: 'POST',
          token: idToken,
          body: {},
        });
        if (res.needsStudentProfile) {
          setPendingGoogleProfile({
            idToken,
            email: res.email || fbUser.email || '',
            fullName: res.fullName || fbUser.displayName || '',
          });
        } else if (res.user) {
          setToken(idToken);
          setUser(res.user);
          setPendingGoogleProfile(null);
        }
      } catch (err) {
        console.error('Firebase session sync error:', err);
      } finally {
        setLoading(false);
      }
    });
    return () => unsub();
  }, []);

  const loginWithCredentials = useCallback(
    async (identifier: string, password: string, expectedRole?: UserRole) => {
      const res = await apiRequest<{ token: string; user: AuthUser }>('/api/auth/login', {
        method: 'POST',
        body: { identifier, password, expectedRole },
      });
      setToken(res.token);
      setUser(res.user);
      setPendingGoogleProfile(null);
    },
    []
  );

  const registerStudent = useCallback(
    async (payload: {
      fullName: string;
      usn: string;
      email: string;
      password: string;
      department: string;
      semester: number;
      section: string;
    }) => {
      const res = await apiRequest<{ token: string; user: AuthUser }>('/api/auth/register', {
        method: 'POST',
        body: payload,
      });
      setToken(res.token);
      setUser(res.user);
      setPendingGoogleProfile(null);
    },
    []
  );

  const claimPortalRole = useCallback(async (role: UserRole, password: string) => {
    const res = await apiRequest<{ token: string; user: AuthUser }>('/api/auth/claim-role', {
      method: 'POST',
      body: { role, password },
    });
    setToken(res.token);
    setUser(res.user);
    setPendingGoogleProfile(null);
  }, []);

  const signInWithGoogle = useCallback(async () => {
    const cred = await signInWithPopup(auth, googleAuthProvider);
    const idToken = await cred.user.getIdToken();
    const res = await apiRequest<{
      needsStudentProfile: boolean;
      user?: AuthUser;
      email?: string;
      fullName?: string;
    }>('/api/auth/firebase-sync', {
      method: 'POST',
      token: idToken,
      body: {},
    });
    if (res.needsStudentProfile) {
      setPendingGoogleProfile({
        idToken,
        email: res.email || cred.user.email || '',
        fullName: res.fullName || cred.user.displayName || '',
      });
    } else if (res.user) {
      setToken(idToken);
      setUser(res.user);
      setPendingGoogleProfile(null);
    }
  }, []);

  const completeGoogleProfile = useCallback(
    async (payload: { usn: string; department: string; semester: number; section: string }) => {
      if (!pendingGoogleProfile) return;
      const res = await apiRequest<{ needsStudentProfile: boolean; user: AuthUser }>(
        '/api/auth/firebase-sync',
        {
          method: 'POST',
          token: pendingGoogleProfile.idToken,
          body: payload,
        }
      );
      setToken(pendingGoogleProfile.idToken);
      setUser(res.user);
      setPendingGoogleProfile(null);
    },
    [pendingGoogleProfile]
  );

  const cancelPendingGoogle = useCallback(async () => {
    setPendingGoogleProfile(null);
    if (auth.currentUser) {
      await signOut(auth);
    }
  }, []);

  const refreshUser = useCallback(async () => {
    if (!token) return;
    const res = await apiRequest<{ user: AuthUser }>('/api/auth/me', { token });
    setUser(res.user);
  }, [token]);

  const logout = useCallback(async () => {
    setToken(null);
    setUser(null);
    setPendingGoogleProfile(null);
    if (auth.currentUser) {
      await signOut(auth);
    }
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        pendingGoogleProfile,
        loginWithCredentials,
        registerStudent,
        claimPortalRole,
        signInWithGoogle,
        completeGoogleProfile,
        cancelPendingGoogle,
        refreshUser,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
