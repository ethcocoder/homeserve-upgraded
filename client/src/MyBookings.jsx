import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, MapPin } from "lucide-react";
import { useAuth } from "./auth.jsx";
import { firebaseError, getMyBookings } from "./firestore.js";
import { useLang } from "./i18n.jsx";
import { ErrorState, LoadingState, PageHeading, ServiceIcon } from "./components.jsx";

export default function MyBookings() {
  const { user } = useAuth();
  const { t, pick } = useLang();
  const [list, setList] = useState(null);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    setList(null);
    setError(false);
    getMyBookings(user).then((items) => {
      if (active) setList(items);
    }).catch((reason) => {
      if (active) {
        console.error(firebaseError(reason));
        setError(true);
      }
    });
    return () => { active = false; };
  }, [user, attempt]);

  return (
    <main className="content-wrap page-wrap">
      <div className="booking-heading"><PageHeading eyebrow={t("nav.bookings")} title={t("my.title")} description={t("my.signedIn", { name: user.name })} /></div>
      {list === null && !error && <LoadingState />}
      {error && <ErrorState message={t("my.loadingError")} onRetry={() => setAttempt((value) => value + 1)} />}
      {list?.length === 0 && <section className="empty-bookings"><h2>{t("my.empty")}</h2><p>{t("my.first")}</p><Link className="button button-primary" to="/services">{t("home.cta")} <ArrowRight size={16} /></Link></section>}
      {!!list?.length && <div className="booking-grid">
        {list.map((booking) => (
          <article key={booking.id} className="booking-card">
            <div className="booking-card-head"><ServiceIcon name={booking.service} /><div><h3>{pick({ name: booking.service, name_am: booking.service_am }, "name")}</h3><span className="booking-card-date">{t("my.dateLabel")}: {booking.date}</span></div></div>
            <p className="booking-address"><MapPin size={15} /> {booking.address}</p>
            {booking.payment_method === "cbe" || booking.payment_method === "telebirr" ? <div className="payment-verification-note"><strong>{booking.payment_method === "cbe" ? "CBE" : "telebirr"} transaction: {booking.transaction_number}</strong><span>Payer: {booking.payer_name} · {booking.payer_phone}</span>{booking.payment_verification_message && <span>{booking.payment_verification_message}</span>}</div> : null}
            <div className="booking-card-bottom">
              <span className="booking-amount">ETB {booking.amount}</span>
              <div className="booking-statuses"><span className={`status-pill request-${booking.status || "pending"}`}>{(booking.status || "pending").replaceAll("_", " ")}</span><span className={`status-pill ${booking.payment_status === "paid" ? "paid" : ""}`}>{booking.payment_status === "paid" ? t("my.paid") : booking.payment_status === "pending_verification" ? "Payment pending verification" : booking.payment_status === "rejected" ? "Payment rejected" : t("my.cash")}{booking.card_last4 ? ` ····${booking.card_last4}` : ""}</span></div>
            </div>
          </article>
        ))}
      </div>}
    </main>
  );
}
