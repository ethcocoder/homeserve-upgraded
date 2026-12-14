import { createContext, useContext, useEffect, useState } from "react";
import { api } from "./api.js";

const AuthCtx = createContext(null);
export const useAuth = () => useContext(AuthCtx);

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => localStorage.getItem("token"));
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let active = true;
    if (!token) {
      setUser(null);
      setReady(true);
      return () => { active = false; };
    }
    setReady(false);
    api("/auth/me", { token }).then((result) => {
      if (active) setUser(result.user);
    }).catch(() => {
      if (active) {
        localStorage.removeItem("token");
        setToken(null);
        setUser(null);
      }
    }).finally(() => {
      if (active) setReady(true);
    });
    return () => { active = false; };
  }, [token]);

  function start(data) {
    localStorage.setItem("token", data.token);
    setUser(data.user);
    setToken(data.token);
  }
  const signup = async (body) => start(await api("/auth/signup", { method: "POST", body }));
  const login = async (body) => start(await api("/auth/login", { method: "POST", body }));
  const logout = () => {
    localStorage.removeItem("token");
    setToken(null);
    setUser(null);
    setReady(true);
  };

  return <AuthCtx.Provider value={{ token, user, ready, signup, login, logout }}>{children}</AuthCtx.Provider>;
}
