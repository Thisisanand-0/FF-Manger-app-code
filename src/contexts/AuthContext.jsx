import { createContext, useContext, useState, useEffect } from 'react';
import {
  onAuthStateChanged,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
} from 'firebase/auth';
import { doc, setDoc, updateDoc, onSnapshot, serverTimestamp } from 'firebase/firestore';
import { getToken } from 'firebase/messaging';
import { auth, db, messaging } from '../firebase';

const AuthContext = createContext(null);

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);        // Firebase Auth user
  const [userData, setUserData] = useState(null); // Firestore user doc
  const [groupSettings, setGroupSettings] = useState(null); // group_settings/main
  const [loading, setLoading] = useState(true);

  // Listen to Firebase Auth state
  useEffect(() => {
    const unsubAuth = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      if (!firebaseUser) {
        setUserData(null);
        setGroupSettings(null);
        setLoading(false);
      }
    });
    return unsubAuth;
  }, []);

  // Listen to group_settings/main ONLY when authenticated (Firestore rules require auth)
  useEffect(() => {
    if (!user) return; // Don't listen when logged out

    const unsubSettings = onSnapshot(doc(db, 'group_settings', 'main'), (snap) => {
      setGroupSettings(snap.exists() ? snap.data() : null);
    }, (err) => {
      // Silently fail — happens briefly during logout race condition
      console.warn('group_settings listener error (may be transitional):', err.code);
    });
    return unsubSettings;
  }, [user]);

  // Request Notification Permissions & Save Token
  const requestNotificationPermission = async (uid) => {
    if (!messaging) return;
    try {
      const permission = await Notification.requestPermission();
      if (permission === 'granted') {
        const token = await getToken(messaging, { 
          vapidKey: 'BEzKZSZJi18EzNPPHk3QFalHnQNdiexFMOe6GBALycHzs9oiHfwFlInUL9XzBrdfKfjqaWGDX_d0eCxzl6ERYAg' 
        });
        if (token) {
          await updateDoc(doc(db, 'users', uid), { fcmToken: token });
        }
      }
    } catch (error) {
      console.error("Error getting notification permission:", error);
    }
  };

  // When user logs in, listen to their Firestore doc in real-time
  useEffect(() => {
    if (!user) return;

    const unsubDoc = onSnapshot(
      doc(db, 'users', user.uid),
      (snapshot) => {
        if (snapshot.exists()) {
          const data = snapshot.data();
          setUserData({ id: snapshot.id, ...data });
          
          // Request token if we don't have one saved yet
          if (!data.fcmToken) {
            requestNotificationPermission(user.uid);
          }
        } else {
          setUserData(null);
        }
        setLoading(false);
      },
      (error) => {
        console.error('Error listening to user doc:', error);
        setLoading(false);
      }
    );

    return unsubDoc;
  }, [user]);

  // Sign up: create Firebase Auth user + Firestore user doc
  async function signup(name, email, password) {
    const credential = await createUserWithEmailAndPassword(auth, email, password);
    const newUser = credential.user;

    // Create the users/{uid} document
    await setDoc(doc(db, 'users', newUser.uid), {
      name: name.trim(),
      email: email.toLowerCase().trim(),
      role: 'member',
      fcmToken: '',
      createdAt: serverTimestamp(),
    });

    return newUser;
  }

  // Log in
  async function login(email, password) {
    const credential = await signInWithEmailAndPassword(auth, email, password);
    return credential.user;
  }

  // Log out
  async function logout() {
    await signOut(auth);
  }

  // Single source of truth for isAdmin — used by ALL pages
  const isAdmin = !!(user && groupSettings && groupSettings.adminId === user.uid);

  const value = {
    user,
    userData,
    groupSettings,
    isAdmin,
    loading,
    signup,
    login,
    logout,
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}
