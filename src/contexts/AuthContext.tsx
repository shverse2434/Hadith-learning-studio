import React, { Component, createContext, useContext, useEffect, useMemo, useState } from 'react';
import {
  User as FirebaseUser,
  onAuthStateChanged,
  signInWithPopup,
  signOut as firebaseSignOut,
} from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { auth, db, googleAuthProvider, isFirebaseConfigured } from '../lib/firebase';
import { ADMIN_EMAIL } from '../data/collectionsCatalogueConstants';
import { SaasRole } from '../types';

export interface AuthContextValue {
  firebaseUser: FirebaseUser | null;
  loading: boolean;
  authError: string | null;
  isConfigured: boolean;
  isSignedIn: boolean;
  isVerifiedEmail: boolean;
  isAdmin: boolean;
  isReviewer: boolean;
  saasRole: SaasRole;
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
  getIdToken: () => Promise<string | null>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

async function ensureUserProfiles(user: FirebaseUser): Promise<void> {
  if (!isFirebaseConfigured || !user.emailVerified) return;
  const userRef = doc(db, 'users', user.uid);
  const publicRef = doc(db, 'publicProfiles', user.uid);

  const displayName = (user.displayName || user.email || 'Scholar').slice(0, 120);
  const email = (user.email || '').slice(0, 254);

  try {
    const snap = await getDoc(userRef);
    if (!snap.exists()) {
      await setDoc(userRef, {
        uid: user.uid,
        email,
        displayName,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    const pubSnap = await getDoc(publicRef);
    if (!pubSnap.exists()) {
      await setDoc(publicRef, {
        uid: user.uid,
        displayName,
        institutionName: 'Darul Hikmah Hadith Research Circle',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    console.warn('Profile initialization skipped:', err);
  }
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const [serverRole, setServerRole] = useState<SaasRole | null>(null);

  useEffect(() => {
    if (!isFirebaseConfigured) {
      setLoading(false);
      return;
    }
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      setLoading(false);
      if (user) {
        void ensureUserProfiles(user);
        try {
          const tok = await user.getIdToken();
          const resp = await fetch('/api/auth/me', {
            headers: { Authorization: `Bearer ${tok}` },
          });
          if (resp.ok) {
            const data = await resp.json();
            if (data?.role) setServerRole(data.role as SaasRole);
          }
        } catch {
          setServerRole(null);
        }
      } else {
        setServerRole(null);
      }
    });
    return () => unsub();
  }, []);

  const signInWithGoogle = async () => {
    if (!isFirebaseConfigured) {
      setAuthError('Firebase configuration is not initialized.');
      return;
    }
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleAuthProvider);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Google sign-in failed.';
      setAuthError(msg);
      throw err;
    }
  };

  const signOut = async () => {
    setAuthError(null);
    setServerRole(null);
    await firebaseSignOut(auth);
  };

  const getIdToken = async (): Promise<string | null> => {
    if (!auth.currentUser) return null;
    try {
      return await auth.currentUser.getIdToken();
    } catch {
      return null;
    }
  };

  const emailLower = (firebaseUser?.email || '').toLowerCase();
  const isVerifiedEmail = Boolean(firebaseUser?.emailVerified);
  const isAdmin = Boolean(firebaseUser && isVerifiedEmail && emailLower === ADMIN_EMAIL);
  const isReviewer = isAdmin;
  const saasRole: SaasRole = isAdmin
    ? 'platform_admin'
    : serverRole ?? 'student';

  const value = useMemo<AuthContextValue>(
    () => ({
      firebaseUser,
      loading,
      authError,
      isConfigured: isFirebaseConfigured,
      isSignedIn: Boolean(firebaseUser),
      isVerifiedEmail,
      isAdmin,
      isReviewer,
      saasRole,
      signInWithGoogle,
      signOut,
      getIdToken,
    }),
    [firebaseUser, loading, authError, isVerifiedEmail, isAdmin, isReviewer, saasRole]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class AppErrorBoundary extends Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || 'An unexpected rendering error occurred.',
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-canvas-main flex items-center justify-center p-6">
          <div className="bg-card-white rounded-2xl max-w-md w-full p-6 shadow-xl border border-outline-variant/40 space-y-3">
            <h1 className="font-serif text-xl font-bold text-ink-dark">
              Workspace Recovery
            </h1>
            <p className="text-sm text-on-surface-variant leading-relaxed">
              Hadith Learning Studio encountered an unexpected error: {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 rounded-xl bg-primary text-on-primary text-sm font-semibold"
            >
              Reload Application
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
