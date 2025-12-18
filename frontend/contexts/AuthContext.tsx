import React, { createContext, useContext, useEffect, useState } from 'react';
import {
    User as FirebaseUser,
    GoogleAuthProvider,
    signInWithPopup,
    signOut,
    onAuthStateChanged
} from 'firebase/auth';
import { doc, getDoc, setDoc, onSnapshot } from 'firebase/firestore';
import { auth, db } from '../firebaseConfig';
import { User } from '../types';

interface AuthContextType {
    currentUser: User | null;
    loading: boolean;
    signInWithGoogle: () => Promise<void>;
    logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | null>(null);

export const useAuth = () => {
    const context = useContext(AuthContext);
    if (!context) {
        throw new Error('useAuth must be used within an AuthProvider');
    }
    return context;
};

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    const [currentUser, setCurrentUser] = useState<User | null>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        let unsubscribeUser: (() => void) | undefined;

        const unsubscribeAuth = onAuthStateChanged(auth, async (firebaseUser: FirebaseUser | null) => {
            if (firebaseUser) {
                const userRef = doc(db, 'users', firebaseUser.uid);

                // Initial check and creation if needed
                const userSnap = await getDoc(userRef);
                if (!userSnap.exists()) {
                    const newUser: User = {
                        id: firebaseUser.uid,
                        username: firebaseUser.displayName?.split(' ')[0].toLowerCase() + Math.floor(Math.random() * 1000) || 'user' + Math.floor(Math.random() * 1000),
                        displayName: firebaseUser.displayName || 'User',
                        avatarUrl: firebaseUser.photoURL || null,
                        bio: 'Music lover 🎵',
                        createdAt: Date.now(),
                    };
                    await setDoc(userRef, newUser);
                }

                // Listen for real-time updates
                unsubscribeUser = onSnapshot(userRef, (doc) => {
                    if (doc.exists()) {
                        setCurrentUser({ id: doc.id, ...doc.data() } as User);
                    }
                    setLoading(false);
                });
            } else {
                if (unsubscribeUser) unsubscribeUser();
                setCurrentUser(null);
                setLoading(false);
            }
        });

        return () => {
            unsubscribeAuth();
            if (unsubscribeUser) unsubscribeUser();
        };
    }, []);

    const signInWithGoogle = async () => {
        const provider = new GoogleAuthProvider();
        try {
            await signInWithPopup(auth, provider);
        } catch (error) {
            console.error("Error signing in with Google", error);
        }
    };

    const logout = async () => {
        try {
            await signOut(auth);
        } catch (error) {
            console.error("Error signing out", error);
        }
    };

    return (
        <AuthContext.Provider value={{ currentUser, loading, signInWithGoogle, logout }}>
            {!loading && children}
        </AuthContext.Provider>
    );
};
