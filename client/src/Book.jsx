import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { CalendarDays, LockKeyhole, MapPin, ShieldCheck } from "lucide-react";
import { useAuth } from "./auth.jsx";
import { createBooking, firebaseError, getPaymentAccounts } from "./firestore.js";
import { useLang } from "./i18n.jsx";
import { ErrorState, Field, LoadingState, PageHeading, ServiceIcon } from "./components.jsx";
import { useServices } from "./pages.jsx";

export default function Book() {
  const { id } = useParams();
  const { user } = useAuth();
  const { t, pick } = useLang();
  const { services, loading: servicesLoading, error: servicesError, retry } = useServices();
  const service = services.find((item) => String(item.id) === id);
  const [form, setForm] = useState({ address: "", date: "", notes: "" });
  const [method, setMethod] = useState("card");
  const [card, setCard] = useState({ card_number: "", expiry: "", cvc: "" });
  const [manualPayment, setManualPayment] = useState({ account_name: "", phone: "", transaction_number: "" });
  const [paymentAccounts, setPaymentAccounts] = useState([]);
  const [error, setError] = useState("");
  const [done, setDone] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const change = (event) => setForm((current) => ({ ...current, [event.target.name]: event.target.value }));
  const changeCard = (event) => setCard((current) => ({ ...current, [event.target.name]: event.target.value }));
  const today = new Date().toISOString().slice(0, 10);
  useEffect(() => { getPaymentAccounts().then(setPaymentAccounts).catch(() => {}); }, []);

  async function submit(event) {
    event.preventDefault();
    setSubmitting(true);
    setError("");
    try {
      const payment = method === "card" ? { method, ...card } : ["cbe", "telebirr"].includes(method) ? { method, ...manualPayment } : { method };
      const result = await createBooking(user, service, form, payment);
      setDone(result);
      setCard({ card_number: "", expiry: "", cvc: "" });
    } catch (err) {
      setError(firebaseError(err).message);
    } finally {
      setSubmitting(false);
    }
  }

  if (servicesLoading) return <main className="content-wrap page-wrap"><LoadingState /></main>;
  if (servicesError) return <main className="content-wrap page-wrap"><ErrorState message={t("common.loadError")} onRetry={retry} /></main>;
  if (!service) return <main className="content-wrap page-wrap"><PageHeading title={t("book.notFound")} /><Link className="button button-primary" to="/services">{t("book.back")}</Link></main>;

  if (done) {
    const key = done.payment_status === "paid" ? "book.donePaid" : done.payment_status === "pending_verification" ? "book.doneManual" : "book.doneCash";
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
          <div className="booking-price"><span>{t("book.price")}</span><strong>ETB {service.price_from}</strong></div>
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
                {paymentAccounts.filter((account) => account.enabled !== false).map((account) => <label key={account.id} className={`payment-choice ${method === account.id ? "is-selected" : ""}`}><input type="radio" name="payment_method" checked={method === account.id} onChange={() => setMethod(account.id)} />Pay with {account.id === "cbe" ? "CBE" : "telebirr"}</label>)}
              </div>
              {method === "card" && <>
                <div className="card-fields">
                  <Field label={t("book.cardNumber")}><input name="card_number" autoComplete="off" inputMode="numeric" maxLength={23} placeholder="4242 4242 4242 4242" value={card.card_number} onChange={changeCard} required /></Field>
                  <Field label={t("book.expiry")}><input name="expiry" autoComplete="off" inputMode="numeric" maxLength={5} placeholder="MM/YY" value={card.expiry} onChange={changeCard} required /></Field>
                  <Field label={t("book.cvc")}><input name="cvc" autoComplete="off" inputMode="numeric" maxLength={4} placeholder="123" value={card.cvc} onChange={changeCard} required /></Field>
                </div>
                <p className="demo-warning">{t("book.demo")}</p>
              </>}
              {["cbe", "telebirr"].includes(method) && <div className="manual-payment-box"><strong>Send ETB {service.price_from} using {method === "cbe" ? "CBE" : "telebirr"}</strong>{paymentAccounts.filter((account) => account.id === method).map((account) => <p key={account.id}>Account name: <b>{account.account_name}</b><br />Account number: <b>{account.account_number}</b>{account.instructions && <><br />{account.instructions}</>}</p>)}<div className="card-fields"><Field label="Payer account name"><input name="account_name" value={manualPayment.account_name} onChange={(event) => setManualPayment((current) => ({ ...current, account_name: event.target.value }))} maxLength={100} required /></Field><Field label="Phone number"><input name="phone" value={manualPayment.phone} onChange={(event) => setManualPayment((current) => ({ ...current, phone: event.target.value }))} inputMode="tel" maxLength={20} required /></Field><Field label="Transaction number"><input name="transaction_number" value={manualPayment.transaction_number} onChange={(event) => setManualPayment((current) => ({ ...current, transaction_number: event.target.value }))} maxLength={80} required /></Field></div><p className="field-hint">Your booking stays pending until an admin verifies this transaction.</p></div>}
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
          <div className="summary-total"><span>{t("book.price")}</span><strong>ETB {service.price_from}</strong></div>
          <div className="security-note"><LockKeyhole size={16} /><span>{t("book.security")}</span></div>
          <div className="demo-warning">{t("book.secureNote")}</div>
        </aside>
      </div>
    </main>
  );
}
