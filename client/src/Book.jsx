import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { CalendarDays, LockKeyhole, MapPin, ShieldCheck } from "lucide-react";
import { api } from "./api.js";
import { useAuth } from "./auth.jsx";
import { useLang } from "./i18n.jsx";
import { ErrorState, Field, LoadingState, PageHeading, ServiceIcon } from "./components.jsx";
import { useServices } from "./pages.jsx";

export default function Book() {
  const { id } = useParams();
  const { token } = useAuth();
  const { t, pick } = useLang();
  const { services, loading: servicesLoading, error: servicesError, retry } = useServices();
  const service = services.find((item) => String(item.id) === id);
  const [form, setForm] = useState({ address: "", date: "", notes: "" });
  const [method, setMethod] = useState("card");
  const [card, setCard] = useState({ card_number: "", expiry: "", cvc: "" });
  const [error, setError] = useState("");
  const [done, setDone] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const change = (event) => setForm((current) => ({ ...current, [event.target.name]: event.target.value }));
  const changeCard = (event) => setCard((current) => ({ ...current, [event.target.name]: event.target.value }));
  const today = new Date().toISOString().slice(0, 10);

  async function submit(event) {
    event.preventDefault();
    setSubmitting(true);
    setError("");
    try {
      const payment = method === "card" ? { method, ...card } : { method };
      const result = await api("/bookings", { method: "POST", token, body: { ...form, service_id: service.id, payment } });
      setDone(result);
      setCard({ card_number: "", expiry: "", cvc: "" });
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  if (servicesLoading) return <main className="content-wrap page-wrap"><LoadingState /></main>;
  if (servicesError) return <main className="content-wrap page-wrap"><ErrorState message={t("common.loadError")} onRetry={retry} /></main>;
  if (!service) return <main className="content-wrap page-wrap"><PageHeading title={t("book.notFound")} /><Link className="button button-primary" to="/services">{t("book.back")}</Link></main>;

  if (done) {
    const key = done.payment_status === "paid" ? "book.donePaid" : "book.doneCash";
    return (
      <main className="content-wrap page-wrap">
        <section className="success-card" role="status">
          <span className="success-mark"><ShieldCheck size={31} /></span>
          <p className="eyebrow">{t("book.doneTitle")}</p>
          <h1>{t("book.doneTitle")}</h1>
          <p>{t(key, { id: done.id, amount: done.amount })}</p>
          <Link className="button button-primary" to="/my-bookings">{t("book.viewBookings")}</Link>
        </section>
      </main>
    );
  }

  return (
    <main className="content-wrap page-wrap">
      <div className="booking-layout">
        <section className="booking-main">
          <PageHeading eyebrow={t("services.eyebrow")} title={t("book.title", { service: pick(service, "name") })} description={pick(service, "description")} />
          <div className="booking-price"><span>{t("book.price")}</span><strong>${service.price_from}</strong></div>
          <form onSubmit={submit}>
            <div className="booking-fields">
              <Field label={t("book.address")}><input name="address" autoComplete="street-address" maxLength={300} value={form.address} onChange={change} required /></Field>
              <Field label={t("book.date")}><input name="date" type="date" min={today} value={form.date} onChange={change} required /></Field>
              <Field className="span-2" label={t("book.notes")}><textarea className="notes-field" name="notes" rows="3" maxLength={1000} value={form.notes} onChange={change} /></Field>
            </div>
            <fieldset className="payment-fieldset">
              <legend>{t("book.payment")}</legend>
              <div className="payment-options">
                <label className={`payment-choice ${method === "card" ? "is-selected" : ""}`}><input type="radio" name="payment_method" checked={method === "card"} onChange={() => setMethod("card")} />{t("book.payCard")}</label>
                <label className={`payment-choice ${method === "cash" ? "is-selected" : ""}`}><input type="radio" name="payment_method" checked={method === "cash"} onChange={() => setMethod("cash")} />{t("book.payCash")}</label>
              </div>
              {method === "card" && <>
                <div className="card-fields">
                  <Field label={t("book.cardNumber")}><input name="card_number" autoComplete="off" inputMode="numeric" maxLength={23} placeholder="4242 4242 4242 4242" value={card.card_number} onChange={changeCard} required /></Field>
                  <Field label={t("book.expiry")}><input name="expiry" autoComplete="off" inputMode="numeric" maxLength={5} placeholder="MM/YY" value={card.expiry} onChange={changeCard} required /></Field>
                  <Field label={t("book.cvc")}><input name="cvc" autoComplete="off" inputMode="numeric" maxLength={4} placeholder="123" value={card.cvc} onChange={changeCard} required /></Field>
                </div>
                <p className="demo-warning">{t("book.demo")}</p>
              </>}
            </fieldset>
            {error && <p className="form-error" role="alert">{error}</p>}
            <button className="button button-primary booking-submit" disabled={submitting}>{submitting ? t("book.processing") : method === "card" ? t("book.payBook") : t("book.confirm")}</button>
          </form>
        </section>
        <aside className="booking-sidebar">
          <h3>{t("book.summary")}</h3>
          <div className="booking-card-head"><ServiceIcon name={service.name} /><div><strong>{pick(service, "name")}</strong><div className="booking-card-date">{t("book.summaryService")}</div></div></div>
          <div className="summary-row"><span><CalendarDays size={15} /> {t("book.summaryDate")}</span><strong>{form.date || "—"}</strong></div>
          <div className="summary-row"><span><MapPin size={15} /> {t("book.address")}</span><strong>{form.address || "—"}</strong></div>
          <div className="summary-total"><span>{t("book.price")}</span><strong>${service.price_from}</strong></div>
          <div className="security-note"><LockKeyhole size={16} /><span>{t("book.security")}</span></div>
          <div className="demo-warning">{t("book.secureNote")}</div>
        </aside>
      </div>
    </main>
  );
}
