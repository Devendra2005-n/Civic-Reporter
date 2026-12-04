import { createContext, useContext, useState, useEffect } from 'react';
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  updateProfile,
} from 'firebase/auth';
import { doc, setDoc, getDoc } from 'firebase/firestore';
import { auth, db, adminAuth, adminDb } from '../config/firebase';
import { isAdminEmail } from '../utils/authConstants';

const AuthContext = createContext();

// eslint-disable-next-line react-refresh/only-export-components
export const useAuth = () => useContext(AuthContext);

const ADMIN_TAB_KEY = 'civicAdminTab';

const isAdminTabContext = () => {
  if (typeof window === 'undefined') return false;
  const path = window.location.pathname || '';
  if (path.startsWith('/admin')) return true;
  return sessionStorage.getItem(ADMIN_TAB_KEY) === '1';
};

async function fetchProfileFromStore(
  storeDb,
  firebaseUser,
  { allowAdminRole = false } = {},
  retryCount = 0
) {
  const forceAdmin = allowAdminRole && isAdminEmail(firebaseUser.email);

  try {
    await firebaseUser.getIdToken(true);
  } catch {
    // Ignore transient token refresh warnings
  }

  try {
    const docRef = doc(storeDb, 'users', firebaseUser.uid);
    const docSnap = await getDoc(docRef);

    if (docSnap.exists()) {
      const data = { ...docSnap.data() };
      if (forceAdmin && data.role !== 'admin') {
        data.role = 'admin';
        try {
          await setDoc(docRef, { role: 'admin' }, { merge: true });
        } catch {
          // Ignore write error if rules restrict client update
        }
      } else if (!forceAdmin && data.role === 'admin') {
        data.role = 'citizen';
        try {
          await setDoc(docRef, { role: 'citizen' }, { merge: true });
        } catch {
          // Ignore write error
        }
      }
      return data;
    }

    const fallbackData = {
      uid: firebaseUser.uid,
      email: firebaseUser.email,
      name: firebaseUser.displayName || (forceAdmin ? 'Admin' : 'User'),
      role: forceAdmin ? 'admin' : 'citizen',
    };
    try {
      await setDoc(docRef, fallbackData);
    } catch {
      // Ignore write error
    }
    return fallbackData;
  } catch (err) {
    if (err.code === 'permission-denied' && retryCount < 2) {
      await new Promise((r) => setTimeout(r, 1000 * (retryCount + 1)));
      return fetchProfileFromStore(storeDb, firebaseUser, { allowAdminRole }, retryCount + 1);
    }
    if (err.code === 'permission-denied') {
      console.warn(
        '⚠️ Firestore permission denied. Using Firebase Auth profile fallback.'
      );
    } else {
      console.error('Error fetching user data:', err.code || err.message);
    }
    return {
      uid: firebaseUser.uid,
      email: firebaseUser.email,
      name: firebaseUser.displayName || (forceAdmin ? 'Admin' : 'User'),
      role: forceAdmin ? 'admin' : 'citizen',
    };
  }
}

export const AuthProvider = ({ children }) => {
  // Citizen session state ([DEFAULT] Firebase app)
  const [user, setUser] = useState(null);
  const [userData, setUserData] = useState(null);
  const [loading, setLoading] = useState(true);

  // Isolated Admin session state ("civic-admin" Firebase app)
  const [adminUser, setAdminUser] = useState(null);
  const [adminData, setAdminData] = useState(null);
  const [adminLoading, setAdminLoading] = useState(true);

  // Listen to Citizen Firebase auth state
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      if (firebaseUser) {
        const data = await fetchProfileFromStore(db, firebaseUser, { allowAdminRole: false });
        setUserData(data);
      } else {
        setUserData(null);
      }
      setLoading(false);
    });
    return unsubscribe;
  }, []);

  // Listen to isolated Admin Firebase auth state
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(adminAuth, async (firebaseAdmin) => {
      if (firebaseAdmin && isAdminEmail(firebaseAdmin.email)) {
        setAdminUser(firebaseAdmin);
        const data = await fetchProfileFromStore(adminDb, firebaseAdmin, { allowAdminRole: true });
        setAdminData(data);
      } else {
        if (firebaseAdmin) {
          // Non-admin user must never remain signed into adminAuth
          try {
            await signOut(adminAuth);
          } catch {
            // Ignore
          }
        }
        setAdminUser(null);
        setAdminData(null);
      }
      setAdminLoading(false);
    });
    return unsubscribe;
  }, []);

  // Citizen Signup
  const signup = async (name, email, password) => {
    const cred = await createUserWithEmailAndPassword(auth, email, password);
    await updateProfile(cred.user, { displayName: name });

    const data = {
      uid: cred.user.uid,
      name,
      email,
      role: 'citizen',
      createdAt: new Date().toISOString(),
    };
    try {
      await setDoc(doc(db, 'users', cred.user.uid), data);
    } catch (firestoreErr) {
      console.warn('⚠️ Could not save user doc to Firestore:', firestoreErr.message);
    }

    setUserData(data);
    return data;
  };

  // Citizen Login (isolated from Admin & Worker)
  const login = async (email, password) => {
    const cred = await signInWithEmailAndPassword(auth, email, password);
    const data = await fetchProfileFromStore(db, cred.user, { allowAdminRole: false });
    setUserData(data);
    return cred.user;
  };

  // Citizen Logout (isolated from Admin & Worker)
  const logout = async () => {
    await signOut(auth);
    setUser(null);
    setUserData(null);
  };

  // Dedicated Admin Login (isolated in "civic-admin" Firebase app)
  const adminLogin = async (email, password) => {
    const cleanEmail = String(email || '').trim().toLowerCase();
    if (!isAdminEmail(cleanEmail)) {
      const err = new Error('Access denied: Only authorized Admin accounts can sign in here.');
      err.code = 'auth/not-admin';
      throw err;
    }

    const cred = await signInWithEmailAndPassword(adminAuth, cleanEmail, password);
    try {
      await setDoc(doc(adminDb, 'users', cred.user.uid), { role: 'admin' }, { merge: true });
    } catch {
      // Non-fatal if Firestore rules restrict direct write
    }

    if (typeof window !== 'undefined') {
      sessionStorage.setItem(ADMIN_TAB_KEY, '1');
    }
    const data = await fetchProfileFromStore(adminDb, cred.user, { allowAdminRole: true });
    setAdminUser(cred.user);
    setAdminData(data);
    return cred.user;
  };

  // Dedicated Admin Logout (never signs out Citizen or Worker sessions)
  const adminLogout = async () => {
    if (typeof window !== 'undefined') {
      sessionStorage.removeItem(ADMIN_TAB_KEY);
    }
    await signOut(adminAuth);
    setAdminUser(null);
    setAdminData(null);
  };

  const getIdToken = async () => {
    if (isAdminTabContext() && adminAuth.currentUser) {
      return await adminAuth.currentUser.getIdToken(true);
    }
    if (auth.currentUser) {
      return await auth.currentUser.getIdToken(true);
    }
    return null;
  };

  const refreshUserData = async () => {
    if (auth.currentUser) {
      const data = await fetchProfileFromStore(db, auth.currentUser, { allowAdminRole: false });
      setUserData(data);
    }
  };

  const isAdminSessionActive = Boolean(
    adminUser && (adminData?.role === 'admin' || isAdminEmail(adminUser.email))
  );

  const value = {
    user,
    userData,
    loading,
    adminUser,
    adminData,
    adminLoading,
    signup,
    login,
    logout,
    adminLogin,
    adminLogout,
    getIdToken,
    refreshUserData,
    isAdmin: isAdminSessionActive && isAdminTabContext(),
    isAdminAuthenticated: isAdminSessionActive,
    isAuthenticated: Boolean(user),
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export default AuthContext;
