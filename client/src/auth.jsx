import { createContext, useContext, useEffect, useState } from "react";
import {
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
} from "firebase/auth";
import { auth } from "./firebase.js";
import { firebaseError, getUserProfile, saveUserProfile } from "./firestore.js";

const AuthCtx = createContext(null);
export const useAuth = () => useContext(AuthCtx);

async function shapeUser(firebaseUser) {
  if (!firebaseUser) return null;
  let profile = {};
  try { profile = await getUserProfile(firebaseUser); } catch { /* Firestore rules can be configured after Auth. */ }
  return {
    id: firebaseUser.uid,
    uid: firebaseUser.uid,
    name: profile.name || firebaseUser.displayName || firebaseUser.email?.split("@")[0] || "HomeServe customer",
    email: firebaseUser.email,
    role: profile.role || "customer",
  };
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(null);
  const [ready, setReady] = useState(false);

  useEffect(() => onAuthStateChanged(auth, async (firebaseUser) => {
    setUser(await shapeUser(firebaseUser));
    setToken(firebaseUser ? await firebaseUser.getIdToken() : null);
    setReady(true);
  }), []);

  async function finishSignIn(firebaseUser, fallbackName) {
    const name = fallbackName || firebaseUser.displayName || firebaseUser.email?.split("@")[0] || "HomeServe customer";
    try { await saveUserProfile(firebaseUser, name); } catch { /* Role and data rules may be deployed separately. */ }
    setUser(await shapeUser(firebaseUser));
    setToken(await firebaseUser.getIdToken());
  }

  async function signup({ name, email, password }) {
    try {
      const result = await createUserWithEmailAndPassword(auth, email.trim().toLowerCase(), password);
      await updateProfile(result.user, { displayName: name.trim() });
      await finishSignIn(result.user, name.trim());
    } catch (error) { throw firebaseError(error); }
  }

  async function login({ email, password }) {
    try {
      const result = await signInWithEmailAndPassword(auth, email.trim().toLowerCase(), password);
      await finishSignIn(result.user);
    } catch (error) { throw firebaseError(error); }
  }

  async function googleLogin() {
    try {
      const result = await signInWithPopup(auth, new GoogleAuthProvider());
      await finishSignIn(result.user);
    } catch (error) { throw firebaseError(error); }
  }

  async function logout() {
    await signOut(auth);
    setUser(null);
    setToken(null);
  }

  return <AuthCtx.Provider value={{ token, user, ready, signup, login, googleLogin, logout }}>{children}</AuthCtx.Provider>;
}
