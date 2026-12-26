import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
    auth,
    getStandaloneSignInUrl,
    isEmbeddedPreview,
    isPopupFallbackAuthError,
    signInWithGoogle,
    signOutUser,
} from '@/lib/firebase';

interface FirebaseAuthContextValue {
    user: User | null;
    authReady: boolean;
    signingIn: boolean;
    authError: string | null;
    needsExternalBrowser: boolean;
    standaloneSignInUrl: string;
    signIn: () => Promise<User | null>;
    signOut: () => Promise<void>;
    clearAuthError: () => void;
}

const FirebaseAuthContext = createContext<FirebaseAuthContextValue | null>(null);

export function FirebaseAuthProvider({ children }: { children: ReactNode }) {
    const [user, setUser] = useState<User | null>(null);
    const [authReady, setAuthReady] = useState(false);
    const [signingIn, setSigningIn] = useState(false);
    const [authError, setAuthError] = useState<string | null>(null);
    const [needsExternalBrowser, setNeedsExternalBrowser] = useState(false);
    const [standaloneSignInUrl, setStandaloneSignInUrl] = useState('http://localhost');

    useEffect(() => {
        setStandaloneSignInUrl(getStandaloneSignInUrl());
        if (isEmbeddedPreview()) {
            setNeedsExternalBrowser(true);
        }

        const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
            setUser(nextUser);
            setAuthReady(true);
            if (nextUser) {
                setAuthError(null);
            }
        });

        return unsubscribe;
    }, []);

    const signIn = useCallback(async (): Promise<User | null> => {
        setSigningIn(true);
        setAuthError(null);
        setStandaloneSignInUrl(getStandaloneSignInUrl());

        try {
            const signedInUser = await signInWithGoogle();
            if (!signedInUser) {
                return null;
            }
            setNeedsExternalBrowser(isEmbeddedPreview());
            return signedInUser;
        } catch (err) {
            if (isPopupFallbackAuthError(err)) {
                setNeedsExternalBrowser(true);
                setAuthError(
                    'Jendela masuk Google diblokir atau ditutup. Buka aplikasi di tab browser baru untuk masuk.',
                );
            } else {
                const msg = err instanceof Error ? err.message : String(err);
                setAuthError(`Gagal masuk dengan Google: ${msg}`);
            }
            return null;
        } finally {
            setSigningIn(false);
        }
    }, []);

    const signOut = useCallback(async (): Promise<void> => {
        setAuthError(null);
        try {
            await signOutUser();
        } catch (err) {
            const msg = err instanceof Error ? err.message : String(err);
            setAuthError(`Gagal keluar dari akun: ${msg}`);
        }
    }, []);

    const clearAuthError = useCallback(() => {
        setAuthError(null);
    }, []);

    const value = useMemo<FirebaseAuthContextValue>(
        () => ({
            user,
            authReady,
            signingIn,
            authError,
            needsExternalBrowser,
            standaloneSignInUrl,
            signIn,
            signOut,
            clearAuthError,
        }),
        [
            user,
            authReady,
            signingIn,
            authError,
            needsExternalBrowser,
            standaloneSignInUrl,
            signIn,
            signOut,
            clearAuthError,
        ],
    );

    return <FirebaseAuthContext.Provider value={value}>{children}</FirebaseAuthContext.Provider>;
}

export function useFirebaseAuth(): FirebaseAuthContextValue {
    const ctx = useContext(FirebaseAuthContext);
    if (!ctx) {
        throw new Error('useFirebaseAuth must be used within FirebaseAuthProvider');
    }
    return ctx;
}
