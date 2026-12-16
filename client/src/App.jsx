import { useEffect, useState } from "react";
import { Routes, Route, NavLink, Link, Navigate, useLocation } from "react-router-dom";
import { ArrowUpRight, House, Menu, X } from "lucide-react";
import { useAuth } from "./auth.jsx";
import { useLang } from "./i18n.jsx";
import { Home, Services, ServiceDetail, About, Contact } from "./pages.jsx";
import { Login, Signup } from "./AuthPages.jsx";
import Book from "./Book.jsx";
import MyBookings from "./MyBookings.jsx";
import AdminDashboard from "./AdminDashboard.jsx";
import { LoadingState } from "./components.jsx";

function Protected({ children }) {
  const { user, ready } = useAuth();
  const loc = useLocation();
  if (!ready) return <LoadingState />;
  return user ? children : <Navigate to="/login" state={{ from: loc.pathname }} replace />;
}

function AdminProtected({ children }) {
  const { user, ready } = useAuth();
  const loc = useLocation();
  if (!ready) return <LoadingState />;
  if (!user) return <Navigate to="/login" state={{ from: loc.pathname }} replace />;
  if (user.role !== "admin") return <main className="content-wrap page-wrap not-found"><h1>Admin access required</h1><p>Your account does not have the administrator role.</p><Link className="button button-primary" to="/">Back home</Link></main>;
  return children;
}

function SiteHeader() {
  const { user, logout } = useAuth();
  const { t, toggle, lang } = useLang();
  const [menuOpen, setMenuOpen] = useState(false);
  const location = useLocation();
  useEffect(() => setMenuOpen(false), [location.pathname]);

  return (
    <header className="site-header">
      <div className="header-inner">
        <Link to="/" className="brand" aria-label="HomeServe home">
          <span className="brand-mark"><House size={19} strokeWidth={2.1} /></span>
          <span>home<span className="brand-accent">serve</span></span>
        </Link>
        <button className="menu-toggle" type="button" aria-label={menuOpen ? t("nav.closeMenu") : t("nav.openMenu")} aria-expanded={menuOpen} onClick={() => setMenuOpen((open) => !open)}>
          {menuOpen ? <X size={22} /> : <Menu size={22} />}
        </button>
        <div className={`header-content ${menuOpen ? "is-open" : ""}`}>
          <nav className="main-nav" aria-label={t("nav.primary")}>
            <NavLink to="/" end>{t("nav.home")}</NavLink>
            <NavLink to="/services">{t("nav.services")}</NavLink>
            <NavLink to="/about">{t("nav.about")}</NavLink>
            <NavLink to="/contact">{t("nav.contact")}</NavLink>
          </nav>
          <div className="header-actions">
            <button className="language-button" type="button" onClick={toggle} aria-label={lang === "en" ? "Switch to Amharic" : "Switch to English"}>
              <span aria-hidden="true">◎</span> {t("lang.switch")}
            </button>
            {user ? (
              <>
                <Link className="header-bookings" to="/my-bookings">{t("nav.bookings")}</Link>
                {user.role === "admin" && <Link className="header-bookings" to="/admin">Admin</Link>}
                <button className="button button-outline button-small" type="button" onClick={logout}>{t("nav.logout")}</button>
              </>
            ) : (
              <>
                <Link className="header-login" to="/login">{t("nav.login")}</Link>
                <Link className="button button-primary button-small" to="/signup">{t("nav.signup")} <ArrowUpRight size={15} /></Link>
              </>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}

function SiteFooter() {
  const { t } = useLang();
  return (
    <footer className="site-footer">
      <div className="footer-inner">
        <Link to="/" className="brand footer-brand"><span className="brand-mark"><House size={18} /></span><span>home<span className="brand-accent">serve</span></span></Link>
        <p>{t("footer.tagline")}</p>
        <div className="footer-bottom">
          <span>{t("footer", { year: new Date().getFullYear() })}</span>
          <span>{t("footer.note")}</span>
        </div>
      </div>
    </footer>
  );
}

export default function App() {
  const { t } = useLang();
  const location = useLocation();
  useEffect(() => { window.scrollTo({ top: 0, behavior: "smooth" }); }, [location.pathname]);
  return (
    <div className="app-shell">
      <SiteHeader />
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/services" element={<Services />} />
        <Route path="/service/:id" element={<ServiceDetail />} />
        <Route path="/about" element={<About />} />
        <Route path="/contact" element={<Contact />} />
        <Route path="/login" element={<Login />} />
        <Route path="/signup" element={<Signup />} />
        <Route path="/book/:id" element={<Protected><Book /></Protected>} />
        <Route path="/my-bookings" element={<Protected><MyBookings /></Protected>} />
        <Route path="/admin" element={<AdminProtected><AdminDashboard /></AdminProtected>} />
        <Route path="*" element={<main className="content-wrap not-found"><h1>{t("common.notFound")}</h1><Link className="button button-primary" to="/">{t("common.goHome")}</Link></main>} />
      </Routes>
      <SiteFooter />
    </div>
  );
}
