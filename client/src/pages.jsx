import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowRight, ArrowUpRight, CalendarDays, Check, Clock3, ShieldCheck, Sparkles, Star } from "lucide-react";
import { getServices, submitContact } from "./firestore.js";
import { useLang } from "./i18n.jsx";
import { ErrorState, LoadingState, PageHeading, ServiceCard, TrustNote } from "./components.jsx";
import ReviewSection from "./ReviewSection.jsx";

let cachedServices = null;
let pendingServices = null;

export function useServices() {
  const [services, setServices] = useState(cachedServices || []);
  const [loading, setLoading] = useState(!cachedServices);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    setError(false);
    if (cachedServices) {
      setServices(cachedServices);
      setLoading(false);
      return () => { active = false; };
    }
    if (!pendingServices) pendingServices = getServices().then((result) => {
      cachedServices = result;
      return result;
    }).catch((reason) => {
      pendingServices = null;
      throw reason;
    });
    setLoading(true);
    pendingServices.then((result) => {
      if (active) setServices(result);
    }).catch(() => {
      if (active) setError(true);
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, [attempt]);
  return { services, loading, error, retry: () => { pendingServices = null; setAttempt((value) => value + 1); } };
}

function useBookingNavigation() {
  const navigate = useNavigate();
  return (service) => navigate(`/book/${service.id}`);
}

function HomeServices() {
  const { services, loading, error, retry } = useServices();
  const { t, pick } = useLang();
  const goToBooking = useBookingNavigation();
  return (
    <section className="section services-preview" id="popular-services">
      <div className="section-head">
        <div><p className="eyebrow">{t("home.servicesEyebrow")}</p><h2>{t("home.popular")}</h2></div>
        <Link className="view-all" to="/services">{t("home.viewAll")} <ArrowRight size={17} /></Link>
      </div>
      {loading && <LoadingState />}
      {error && <ErrorState message={t("common.loadError")} onRetry={retry} />}
      {!loading && !error && <div className="service-grid service-grid-home">
        {services.slice(0, 4).map((service) => (
          <ServiceCard key={service.id} service={service} serviceName={pick(service, "name")} description={pick(service, "description")} priceLabel={t("common.from", { price: service.price_from })} bookLabel={t("services.book")} onBook={() => goToBooking(service)} />
        ))}
      </div>}
    </section>
  );
}

export function Home() {
  const { t } = useLang();
  return (
    <main>
      <section className="hero-section">
        <div className="hero-inner">
          <div className="hero-copy">
            <p className="eyebrow eyebrow-light"><span className="eyebrow-dot" />{t("home.eyebrow")}</p>
            <h1>{t("home.title")}</h1>
            <p className="hero-description">{t("home.sub")}</p>
            <div className="hero-actions">
              <Link to="/services" className="button button-lime">{t("home.cta")} <ArrowUpRight size={18} /></Link>
              <Link to="/about" className="hero-secondary">{t("home.learnMore")} <ArrowRight size={16} /></Link>
            </div>
            <div className="hero-proof">
              <div className="proof-avatars" aria-hidden="true"><span>J</span><span>M</span><span>A</span><span>+</span></div>
              <div><div className="proof-stars" aria-label="5 out of 5 stars"><Star /><Star /><Star /><Star /><Star /></div><p>{t("home.trusted")}</p></div>
            </div>
          </div>
          <div className="hero-visual">
            <img src="/assets/living-room.webp" alt={t("home.heroImageAlt")} fetchPriority="high" width="1800" height="1200" />
            <div className="hero-image-shade" />
            <div className="hero-float-card">
              <span className="float-icon"><Check size={17} /></span>
              <div><strong>{t("home.cardTitle")}</strong><span>{t("home.cardText")}</span></div>
            </div>
            <div className="hero-image-caption"><span className="caption-line" />{t("home.imageCaption")}</div>
          </div>
        </div>
      </section>

      <section className="trust-strip" aria-label={t("home.benefitsLabel")}>
        <div><ShieldCheck /><span>{t("home.benefit1")}</span></div>
        <div><CalendarDays /><span>{t("home.benefit2")}</span></div>
        <div><Clock3 /><span>{t("home.benefit3")}</span></div>
      </section>

      <div className="content-wrap home-content">
        <section className="section how-section">
          <div className="center-heading"><p className="eyebrow">{t("home.simpleEyebrow")}</p><h2>{t("home.how")}</h2><p>{t("home.howSub")}</p></div>
          <div className="steps-grid">
            <article className="step-card"><span className="step-number">01</span><span className="step-icon"><Sparkles /></span><h3>{t("home.s1t")}</h3><p>{t("home.s1d")}</p></article>
            <article className="step-card"><span className="step-number">02</span><span className="step-icon"><CalendarDays /></span><h3>{t("home.s2t")}</h3><p>{t("home.s2d")}</p></article>
            <article className="step-card"><span className="step-number">03</span><span className="step-icon"><Check /></span><h3>{t("home.s3t")}</h3><p>{t("home.s3d")}</p></article>
          </div>
        </section>

        <HomeServices />

        <section className="callout-section">
          <div className="callout-orb" aria-hidden="true" />
          <div><p className="eyebrow eyebrow-light">{t("home.ctaEyebrow")}</p><h2>{t("home.ctaTitle")}</h2><p>{t("home.ctaSub")}</p></div>
          <Link to="/services" className="button button-lime">{t("home.cta")} <ArrowUpRight size={18} /></Link>
        </section>
      </div>
    </main>
  );
}

export function Services() {
  const { services, loading, error, retry } = useServices();
  const { t, pick } = useLang();
  const goToBooking = useBookingNavigation();
  return (
    <main className="content-wrap page-wrap">
      <PageHeading eyebrow={t("services.eyebrow")} title={t("services.title")} description={t("services.sub")} />
      {loading && <LoadingState />}
      {error && <ErrorState message={t("common.loadError")} onRetry={retry} />}
      {!loading && !error && services.length === 0 && <p className="empty-note">{t("services.empty")}</p>}
      {!loading && !error && <div className="service-grid">
        {services.map((service) => <ServiceCard key={service.id} service={service} serviceName={pick(service, "name")} description={pick(service, "description")} priceLabel={t("common.from", { price: service.price_from })} bookLabel={t("services.book")} detailsLabel="Reviews" onBook={() => goToBooking(service)} />)}
      </div>}
    </main>
  );
}

export function ServiceDetail() {
  const { id } = useParams();
  const { services, loading, error, retry } = useServices();
  const { t, pick } = useLang();
  const navigate = useNavigate();
  const service = services.find((item) => String(item.id) === String(id));
  if (loading) return <main className="content-wrap page-wrap"><LoadingState /></main>;
  if (error) return <main className="content-wrap page-wrap"><ErrorState message={t("common.loadError")} onRetry={retry} /></main>;
  if (!service) return <main className="content-wrap page-wrap not-found"><h1>Service not found</h1><Link className="button button-primary" to="/services">Back to services</Link></main>;
  return <main className="content-wrap page-wrap service-detail-page"><div className="service-detail-hero"><div><p className="eyebrow">HomeServe service</p><h1>{pick(service, "name")}</h1><p className="page-description">{pick(service, "description")}</p><div className="service-detail-actions"><strong>ETB {service.price_from}</strong><button className="button button-primary" type="button" onClick={() => navigate(`/book/${service.id}`)}>{t("services.book")}</button></div></div><span className="service-detail-icon"><span>{service.icon || "🔧"}</span></span></div><ReviewSection service={service} /></main>;
}

export function About() {
  const { t } = useLang();
  return (
    <main className="content-wrap page-wrap">
      <PageHeading eyebrow={t("about.eyebrow")} title={t("about.title")} description={t("about.intro")} />
      <section className="about-panel">
        <div className="about-marker"><ShieldCheck size={25} /></div>
        <div><h2>{t("about.promiseTitle")}</h2><p>{t("about.p1")}</p><p>{t("about.p2")}</p><TrustNote>{t("about.promise")}</TrustNote></div>
      </section>
      <section className="about-values">
        <article><span>01</span><h3>{t("about.value1Title")}</h3><p>{t("about.p3")}</p></article>
        <article><span>02</span><h3>{t("about.value2Title")}</h3><p>{t("about.p2")}</p></article>
        <article><span>03</span><h3>{t("about.value3Title")}</h3><p>{t("about.promise")}</p></article>
      </section>
    </main>
  );
}

export function Contact() {
  const { t } = useLang();
  const [form, setForm] = useState({ name: "", email: "", message: "" });
  const [msg, setMsg] = useState({ type: "", text: "" });
  const [loading, setLoading] = useState(false);
  const change = (event) => setForm((current) => ({ ...current, [event.target.name]: event.target.value }));

  async function submit(event) {
    event.preventDefault();
    setLoading(true);
    setMsg({ type: "", text: "" });
    try {
      await submitContact(form);
      setMsg({ type: "ok", text: t("contact.sent") });
      setForm({ name: "", email: "", message: "" });
    } catch (err) {
      setMsg({ type: "err", text: err.message });
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="content-wrap page-wrap contact-layout">
      <div className="contact-intro"><PageHeading eyebrow={t("contact.eyebrow")} title={t("contact.title")} description={t("contact.sub")} /><p className="contact-promise"><ShieldCheck size={19} />{t("contact.responseNote")}</p></div>
      <form className="form-card" onSubmit={submit}>
        <label className="field"><span className="field-label">{t("contact.name")}</span><input name="name" autoComplete="name" maxLength={100} value={form.name} onChange={change} required /></label>
        <label className="field"><span className="field-label">{t("contact.email")}</span><input name="email" type="email" autoComplete="email" maxLength={254} value={form.email} onChange={change} required /></label>
        <label className="field"><span className="field-label">{t("contact.message")}</span><textarea name="message" rows="5" maxLength={2000} value={form.message} onChange={change} required /></label>
        {msg.text && <p className={msg.type === "ok" ? "notice notice-success" : "notice notice-error"} role={msg.type === "ok" ? "status" : "alert"}>{msg.text}</p>}
        <button className="button button-primary button-submit" disabled={loading}>{loading ? t("common.wait") : <>{t("contact.send")} <ArrowRight size={17} /></>}</button>
      </form>
    </main>
  );
}
