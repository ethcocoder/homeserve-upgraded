import { createContext, useContext, useEffect, useState } from "react";
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
} from "firebase/auth";
import { auth } from "./firebase.js";
import { firebaseError, saveUserProfile } from "./firestore.js";

const AuthCtx = createContext(null);
export const useAuth = () => useContext(AuthCtx);

function shapeUser(user) {
  if (!user) return null;
  return { id: user.uid, uid: user.uid, name: user.displayName || user.email?.split("@")[0] || "HomeServe customer", email: user.email };
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(null);
  const [ready, setReady] = useState(false);

  useEffect(() => onAuthStateChanged(auth, async (firebaseUser) => {
    setUser(shapeUser(firebaseUser));
    setToken(firebaseUser ? await firebaseUser.getIdToken() : null);
    setReady(true);
  }), []);

  async function signup({ name, email, password }) {
    try {
      const result = await createUserWithEmailAndPassword(auth, email.trim().toLowerCase(), password);
      await updateProfile(result.user, { displayName: name.trim() });
      await saveUserProfile(result.user, name.trim());
      setUser(shapeUser(result.user));
      setToken(await result.user.getIdToken());
    } catch (error) {
      throw firebaseError(error);
    }
  }

  async function login({ email, password }) {
    try {
      const result = await signInWithEmailAndPassword(auth, email.trim().toLowerCase(), password);
      setUser(shapeUser(result.user));
      setToken(await result.user.getIdToken());
    } catch (error) {
      throw firebaseError(error);
    }
  }

  async function logout() {
    await signOut(auth);
    setUser(null);
    setToken(null);
  }

  return <AuthCtx.Provider value={{ token, user, ready, signup, login, logout }}>{children}</AuthCtx.Provider>;
}
