'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import { auth, signInWithGoogle, signOutGoogle } from '@/lib/firebase';

interface FirebaseContextValue {
  user: User | null;
  authLoading: boolean;
  authError: string | null;
  signIn: () => Promise<void>;
  signOut: () => Promise<void>;
  clearAuthError: () => void;
}

const FirebaseContext = createContext<FirebaseContextValue | null>(null);

export function FirebaseProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
    const unsub = onAuthStateChanged(
      auth,
      (firebaseUser) => {
        setUser(firebaseUser);
        setAuthLoading(false);
      },
      (err) => {
        console.error('Auth listener error:', err);
        setAuthLoading(false);
      },
    );
    return () => unsub();
  }, []);

  const signIn = useCallback(async () => {
    setAuthError(null);
    try {
      await signInWithGoogle();
    } catch (err: unknown) {
      const code = typeof err === 'object' && err !== null && 'code' in err ? String((err as { code?: string }).code) : '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        setAuthError('Giriş penceresi kapatıldı. Dilerseniz tekrar deneyebilirsiniz.');
      } else if (code === 'auth/unauthorized-domain') {
        setAuthError(
          'Bu alan adı Firebase Yetkili Alan Adları listesinde ekli değil. GitHub Planı rehberindeki adımı kontrol edin.',
        );
      } else if (code === 'auth/popup-blocked') {
        setAuthError('Tarayıcı açılır pencereyi engelledi. Lütfen izin verip yeniden deneyin.');
      } else {
        setAuthError('Google ile giriş yapılamadı. Lütfen bağlantınızı kontrol edip tekrar deneyin.');
      }
    }
  }, []);

  const signOut = useCallback(async () => {
    setAuthError(null);
    await signOutGoogle();
  }, []);

  const clearAuthError = useCallback(() => setAuthError(null), []);

  return (
    <FirebaseContext.Provider
      value={{
        user,
        authLoading,
        authError,
        signIn,
        signOut,
        clearAuthError,
      }}
    >
      {children}
    </FirebaseContext.Provider>
  );
}

export function useFirebaseAuth(): FirebaseContextValue {
  const ctx = useContext(FirebaseContext);
  if (!ctx) {
    throw new Error('useFirebaseAuth must be used within FirebaseProvider');
  }
  return ctx;
}
