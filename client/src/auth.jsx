import { createContext, useContext, useEffect, useState } from "react";
import { createUserWithEmailAndPassword, GoogleAuthProvider, onAuthStateChanged, signInWithEmailAndPassword, signInWithPopup, signOut, updateProfile } from "firebase/auth";
import { auth } from "./firebase.js";
import { firebaseError, getAdminInvite, getUserProfile, isBootstrapAdminEmail, saveUserProfile } from "./firestore.js";

const AuthCtx = createContext(null);
export const useAuth = () => useContext(AuthCtx);

async function resolveUser(firebaseUser) {
  if (!firebaseUser) return null;
  let profile = {};
  try { profile = await getUserProfile(firebaseUser); } catch {}
  let invited = null;
  try { invited = await getAdminInvite(firebaseUser.email); } catch {}
  const role = profile.role || (isBootstrapAdminEmail(firebaseUser.email) || invited ? "admin" : "customer");
  if (role === "admin" && profile.role !== "admin") {
    try { await saveUserProfile(firebaseUser, firebaseUser.displayName || firebaseUser.email?.split("@")[0] || "HomeServe admin", "admin"); } catch {}
  }
  return { id: firebaseUser.uid, uid: firebaseUser.uid, name: profile.name || firebaseUser.displayName || firebaseUser.email?.split("@")[0] || "HomeServe customer", email: firebaseUser.email, photoURL: firebaseUser.photoURL || "", role };
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(null);
  const [ready, setReady] = useState(false);
  useEffect(() => onAuthStateChanged(auth, async (firebaseUser) => { setUser(await resolveUser(firebaseUser)); setToken(firebaseUser ? await firebaseUser.getIdToken() : null); setReady(true); }), []);
  async function finish(firebaseUser, name) { try { await saveUserProfile(firebaseUser, name || firebaseUser.displayName || firebaseUser.email?.split("@")[0] || "HomeServe customer"); } catch {} setUser(await resolveUser(firebaseUser)); setToken(await firebaseUser.getIdToken()); }
  async function signup({ name, email, password }) { try { const result = await createUserWithEmailAndPassword(auth, email.trim().toLowerCase(), password); await updateProfile(result.user, { displayName: name.trim() }); await finish(result.user, name.trim()); } catch (error) { throw firebaseError(error); } }
  async function login({ email, password }) { try { const result = await signInWithEmailAndPassword(auth, email.trim().toLowerCase(), password); await finish(result.user); } catch (error) { throw firebaseError(error); } }
  async function googleLogin() { try { const result = await signInWithPopup(auth, new GoogleAuthProvider()); await finish(result.user); } catch (error) { throw firebaseError(error); } }
  async function logout() { await signOut(auth); setUser(null); setToken(null); }
  return <AuthCtx.Provider value={{ token, user, ready, signup, login, googleLogin, logout }}>{children}</AuthCtx.Provider>;
}
