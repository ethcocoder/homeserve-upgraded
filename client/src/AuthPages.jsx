import { useState } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { Check, ShieldCheck } from "lucide-react";
import { useAuth } from "./auth.jsx";
import { useLang } from "./i18n.jsx";
import { PageHeading } from "./components.jsx";

function AuthForm({ mode }) {
  const { login, signup, googleLogin } = useAuth();
  const { t } = useLang();
  const nav = useNavigate();
  const from = useLocation().state?.from || "/services";
  const isSignup = mode === "signup";
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const change = (event) => setForm((current) => ({ ...current, [event.target.name]: event.target.value }));

  async function submit(event) {
    event.preventDefault();
    setLoading(true);
    setError("");
    try {
      await (isSignup ? signup(form) : login(form));
      nav(from, { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function continueWithGoogle() {
    setLoading(true);
    setError("");
    try {
      await googleLogin();
      nav(from, { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="content-wrap auth-layout">
      <aside className="auth-aside">
        <p className="eyebrow"><ShieldCheck size={16} />{t("home.eyebrow")}</p>
        <h2>{t("auth.sideTitle")}</h2>
        <p>{t("auth.sideBody")}</p>
        <div className="auth-aside-list">
          <span><Check size={16} />{t("auth.side1")}</span>
          <span><Check size={16} />{t("auth.side2")}</span>
          <span><Check size={16} />{t("auth.side3")}</span>
        </div>
      </aside>
      <section className="auth-form-wrap">
        <PageHeading eyebrow={isSignup ? t("nav.signup") : t("nav.login")} title={t(isSignup ? "auth.signupTitle" : "auth.loginTitle")} description={t(isSignup ? "auth.signupSub" : "auth.loginSub")} />
        <form className="form-stack" onSubmit={submit}>
          {isSignup && <label className="field"><span className="field-label">{t("auth.name")}</span><input name="name" autoComplete="name" maxLength={100} value={form.name} onChange={change} required /></label>}
          <label className="field"><span className="field-label">{t("auth.email")}</span><input name="email" type="email" autoComplete="email" maxLength={254} value={form.email} onChange={change} required /></label>
          <label className="field"><span className="field-label">{t("auth.password")} {isSignup && <span className="field-hint">· {t("auth.passwordHint")}</span>}</span><input name="password" type="password" autoComplete={isSignup ? "new-password" : "current-password"} minLength={isSignup ? 6 : undefined} maxLength={72} value={form.password} onChange={change} required /></label>
          {error && <p className="form-error" role="alert">{error}</p>}
          <button className="button button-primary" disabled={loading}>{loading ? t("common.wait") : t(isSignup ? "auth.signupBtn" : "auth.loginBtn")}</button>
        </form>
        <div className="auth-divider"><span>or</span></div>
        <button className="button google-button" type="button" onClick={continueWithGoogle} disabled={loading}>
          <span className="google-mark" aria-hidden="true">G</span> Continue with Google
        </button>
        <p className="auth-switch">{isSignup ? t("auth.haveAccount") : t("auth.newHere")} {" "}<Link to={isSignup ? "/login" : "/signup"} state={{ from }}>{isSignup ? t("auth.loginBtn") : t("auth.createLink")}</Link></p>
      </section>
    </main>
  );
}

export const Login = () => <AuthForm mode="login" />;
export const Signup = () => <AuthForm mode="signup" />;
