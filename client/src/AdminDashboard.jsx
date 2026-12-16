import { useEffect, useState } from "react";
import { CalendarDays, ImagePlus, LayoutDashboard, Pencil, Plus, RefreshCw, Save, Shield, Trash2, Upload, Users, X, Inbox, Package, Star, Flag } from "lucide-react";
import { useAuth } from "./auth.jsx";
import { createAdminInvite, deleteReview, getAdminBookings, getAdminInvites, getAdminMessages, getAdminReviews, getAdminServices, migrateLegacyCatalog, removeAdminInvite, removeService, saveService, updateBookingStatus, updateReviewStatus, uploadServiceImage } from "./firestore.js";
import { ErrorState, LoadingState } from "./components.jsx";

const blank = { id: "", name: "", description: "", price_from: "", icon: "🔧", name_am: "", description_am: "", imageUrl: "" };
const navItems = [
  ["overview", LayoutDashboard, "Overview"],
  ["services", Package, "Services & prices"],
  ["bookings", CalendarDays, "Booking requests"],
  ["reviews", Star, "Reviews"],
  ["messages", Inbox, "Messages"],
  ["access", Shield, "Admin access"],
];

export default function AdminDashboard() {
  const { user } = useAuth();
  const [activeSection, setActiveSection] = useState("overview");
  const [services, setServices] = useState([]);
  const [messages, setMessages] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [invites, setInvites] = useState([]);
  const [inviteEmail, setInviteEmail] = useState("");
  const [form, setForm] = useState(blank);
  const [image, setImage] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [migrating, setMigrating] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function load() {
    setLoading(true); setError("");
    try {
      const [catalog, inbox, pendingInvites, requests, reviewItems] = await Promise.all([getAdminServices(), getAdminMessages(), getAdminInvites(), getAdminBookings(), getAdminReviews()]);
      setServices(catalog); setMessages(inbox); setInvites(pendingInvites); setBookings(requests); setReviews(reviewItems);
    } catch (reason) { setError(reason.message || "Unable to load the admin data."); }
    finally { setLoading(false); }
  }
  useEffect(() => { load(); }, []);
  function change(event) { setForm((current) => ({ ...current, [event.target.name]: event.target.value })); setNotice(""); }
  function edit(service) { setForm({ ...blank, ...service, id: String(service.id), price_from: String(service.price_from) }); setImage(null); setActiveSection("services"); window.scrollTo({ top: 0, behavior: "smooth" }); }
  function startNew() { const nextId = services.reduce((max, service) => Math.max(max, Number(service.id) || 0), 0) + 1; setForm({ ...blank, id: String(nextId) }); setImage(null); setActiveSection("services"); window.scrollTo({ top: 0, behavior: "smooth" }); }
  async function submit(event) {
    event.preventDefault(); setSaving(true); setError(""); setNotice("");
    try {
      let next = { ...form }; await saveService(next);
      if (image) { next = { ...next, imageUrl: await uploadServiceImage(image, next.id) }; await saveService(next); }
      setNotice(`${next.name} saved to the catalog.`); setForm({ ...blank, id: next.id }); setImage(null); await load();
    } catch (reason) { setError(reason.message || "Unable to save this product."); }
    finally { setSaving(false); }
  }
  async function remove(service) {
    if (!window.confirm(`Delete ${service.name} from the catalog?`)) return;
    try { await removeService(service); setNotice(`${service.name} deleted.`); if (String(form.id) === String(service.id)) setForm(blank); await load(); }
    catch (reason) { setError(reason.message || "Unable to delete this product."); }
  }
  async function inviteAdmin(event) {
    event.preventDefault(); setError("");
    try { await createAdminInvite(inviteEmail, user); setInviteEmail(""); setNotice("Admin invitation saved. The recipient becomes an admin after signing in with that email."); await load(); }
    catch (reason) { setError(reason.message || "Unable to create the admin invitation."); }
  }
  async function revokeInvite(invite) {
    try { await removeAdminInvite(invite); setNotice(`Admin invitation for ${invite.email} revoked.`); await load(); }
    catch (reason) { setError(reason.message || "Unable to revoke the invitation."); }
  }
  async function changeBookingStatus(booking, status) {
    try { await updateBookingStatus(booking.id, status); setNotice(`Booking for ${booking.service} is now ${status.replaceAll("_", " ")}.`); await load(); }
    catch (reason) { setError(reason.message || "Unable to update the booking request."); }
  }
  async function changeReviewStatus(review, status) {
    try { await updateReviewStatus(review.id, status); setNotice(`Review marked ${status}.`); await load(); }
    catch (reason) { setError(reason.message || "Unable to update the review."); }
  }
  async function removeReview(review) {
    if (!window.confirm("Delete this review permanently?")) return;
    try { await deleteReview(review.id); setNotice("Review deleted."); await load(); }
    catch (reason) { setError(reason.message || "Unable to delete the review."); }
  }
  async function migrateCatalog() {
    setMigrating(true); setError("");
    try {
      const result = await migrateLegacyCatalog();
      setNotice(result.skipped ? "The Firestore catalog already has services; no static data was overwritten." : `${result.migrated} services migrated into Firestore.`);
      await load();
    } catch (reason) { setError(reason.message || "Unable to migrate the catalog."); }
    finally { setMigrating(false); }
  }

  if (loading) return <main className="content-wrap page-wrap"><LoadingState label="Loading admin workspace…" /></main>;
  if (error && !services.length) return <main className="content-wrap page-wrap"><ErrorState message={error} onRetry={load} /></main>;

  const totalPrice = services.reduce((sum, service) => sum + Number(service.price_from || 0), 0);
  return (
    <main className="content-wrap page-wrap admin-page">
      <div className="admin-shell">
        <aside className="admin-sidebar">
          <div className="admin-sidebar-brand"><span className="brand-mark"><Shield size={18} /></span><div><strong>Admin console</strong><span>HomeServe CMS</span></div></div>
          <nav className="admin-sidebar-nav" aria-label="Admin sections">
            {navItems.map(([id, Icon, label]) => <button key={id} className={activeSection === id ? "is-active" : ""} type="button" onClick={() => setActiveSection(id)}><Icon size={17} /><span>{label}</span>{id === "messages" && messages.length > 0 && <b>{messages.length}</b>}{id === "bookings" && bookings.filter((booking) => !["completed", "cancelled"].includes(booking.status)).length > 0 && <b>{bookings.filter((booking) => !["completed", "cancelled"].includes(booking.status)).length}</b>}</button>)}
          </nav>
          <div className="admin-sidebar-user"><span className="admin-avatar">{user.name.slice(0, 1).toUpperCase()}</span><div><strong>{user.name}</strong><span>{user.email}</span></div></div>
        </aside>
        <section className="admin-main">
          <header className="admin-topbar"><div><p className="eyebrow">Admin workspace</p><h1>{navItems.find(([id]) => id === activeSection)?.[2]}</h1></div><button className="button button-outline" type="button" onClick={load}><RefreshCw size={16} /> Refresh</button></header>
          {error && <p className="form-error" role="alert">{error}</p>}
          {notice && <p className="notice notice-success" role="status">{notice}</p>}
          {activeSection === "overview" && <Overview services={services} bookings={bookings} messages={messages} invites={invites} totalPrice={totalPrice} onServices={() => setActiveSection("services")} onBookings={() => setActiveSection("bookings")} onMessages={() => setActiveSection("messages")} onAccess={() => setActiveSection("access")} onNew={startNew} />}
          {activeSection === "bookings" && <BookingsManager bookings={bookings} onStatus={changeBookingStatus} />}
          {activeSection === "reviews" && <ReviewsManager reviews={reviews} onStatus={changeReviewStatus} onRemove={removeReview} />}
          {activeSection === "services" && <ServicesManager services={services} form={form} image={image} saving={saving} migrating={migrating} onMigrate={migrateCatalog} onChange={change} onImage={setImage} onSubmit={submit} onEdit={edit} onNew={startNew} onRemove={remove} onClear={() => { setForm(blank); setImage(null); }} />}
          {activeSection === "messages" && <MessagesManager messages={messages} />}
          {activeSection === "access" && <AccessManager invites={invites} inviteEmail={inviteEmail} setInviteEmail={setInviteEmail} onInvite={inviteAdmin} onRevoke={revokeInvite} />}
        </section>
      </div>
    </main>
  );
}

function Overview({ services, bookings, messages, invites, totalPrice, onServices, onBookings, onMessages, onAccess, onNew }) {
  return <div className="admin-section-content"><div className="admin-welcome"><div><span className="eyebrow">Control center</span><h2>Everything in one place.</h2><p>Manage services, booking requests, customer messages, and administrator access.</p></div><button className="button button-primary" type="button" onClick={onNew}><Plus size={16} /> Add product</button></div><section className="admin-stats"><div><strong>{services.length}</strong><span>Products</span></div><div><strong>{bookings.length}</strong><span>Booking requests</span></div><div><strong>ETB {totalPrice}</strong><span>Total price points</span></div><div><strong>{invites.length}</strong><span>Pending invites</span></div></section><div className="admin-overview-grid"><button className="admin-overview-card" type="button" onClick={onServices}><Package size={21} /><strong>Services & prices</strong><span>Edit names, prices, translations, icons, and images.</span></button><button className="admin-overview-card" type="button" onClick={onBookings}><CalendarDays size={21} /><strong>Booking requests</strong><span>Review, confirm, progress, or cancel customer bookings.</span></button><button className="admin-overview-card" type="button" onClick={onMessages}><Inbox size={21} /><strong>Customer inbox</strong><span>Review contact requests from your customers.</span></button><button className="admin-overview-card" type="button" onClick={onAccess}><Users size={21} /><strong>Admin access</strong><span>Invite trusted team members using Google or email.</span></button></div></div>;
}

function BookingsManager({ bookings, onStatus }) {
  const statuses = ["pending", "confirmed", "in_progress", "completed", "cancelled"];
  return <div className="admin-section-content"><div className="admin-section-heading"><div><span className="eyebrow">Operations</span><h2>Booking requests</h2></div><span className="admin-count-pill">{bookings.length} total</span></div><section className="admin-panel admin-bookings-panel">{bookings.length === 0 ? <p className="empty-note">No customer booking requests yet.</p> : <div className="admin-booking-list">{bookings.map((booking) => <article className="admin-booking" key={booking.id}><div className="admin-booking-main"><div className="admin-booking-title"><CalendarDays size={18} /><div><strong>{booking.service}</strong><span>{booking.date} · {booking.userId}</span></div></div><p><b>Address:</b> {booking.address}</p>{booking.notes && <p><b>Notes:</b> {booking.notes}</p>}</div><div className="admin-booking-meta"><strong>ETB {booking.amount}</strong><span className={`status-pill ${booking.payment_status === "paid" ? "paid" : ""}`}>{booking.payment_status === "paid" ? "Paid" : "Pay on arrival"}</span><label className="field"><span className="field-label">Request status</span><select value={booking.status || "pending"} onChange={(event) => onStatus(booking, event.target.value)}>{statuses.map((status) => <option key={status} value={status}>{status.replaceAll("_", " ")}</option>)}</select></label></div></article>)}</div>}</section></div>;
}

function ReviewsManager({ reviews, onStatus, onRemove }) {
  const statuses = ["pending", "approved", "rejected", "hidden"];
  return <div className="admin-section-content"><div className="admin-section-heading"><div><span className="eyebrow">Trust & safety</span><h2>Review moderation</h2></div><span className="admin-count-pill">{reviews.length} total</span></div><section className="admin-panel admin-review-panel">{reviews.length === 0 ? <p className="empty-note">No reviews have been submitted yet.</p> : <div className="admin-review-list">{reviews.map((review) => <article className="admin-review" key={review.id}><div className="admin-review-copy"><div className="admin-review-top"><Star size={17} /><strong>{review.title || "Untitled review"}</strong><span className={`status-pill review-status-${review.status}`}>{review.status}</span></div><p>{review.comment}</p><span className="admin-review-meta">{review.reviewerName || "Customer"} · Service {review.serviceId} · {review.rating}/5</span></div><div className="admin-review-actions"><label className="field"><span className="field-label">Moderation status</span><select value={review.status || "pending"} onChange={(event) => onStatus(review, event.target.value)}>{statuses.map((status) => <option key={status} value={status}>{status}</option>)}</select></label><button className="text-button danger-text" type="button" onClick={() => onRemove(review)}><Trash2 size={14} /> Delete</button></div></article>)}</div>}</section></div>;
}

function ServicesManager({ services, form, image, saving, migrating, onMigrate, onChange, onImage, onSubmit, onEdit, onNew, onRemove, onClear }) {
  return <div className="admin-section-content"><div className="admin-section-heading"><div><span className="eyebrow">Catalog CMS</span><h2>Manage services and products</h2></div><div className="admin-heading-actions">{!services.length && <button className="button button-outline" type="button" onClick={onMigrate} disabled={migrating}>{migrating ? "Migrating…" : "Migrate default catalog"}</button>}<button className="button button-primary" type="button" onClick={onNew}><Plus size={16} /> New product</button></div></div>{!services.length && <div className="admin-migration-note"><strong>Your live catalog is empty.</strong><span>Use migration to create the starter services in Firestore, then manage them here. The public Services page will show only Firestore records.</span></div>}<div className="admin-grid"><section className="admin-panel"><div className="admin-panel-heading"><div><p className="eyebrow">Editor</p><h2>{form.name ? `Edit ${form.name}` : "Add product"}</h2></div></div><form className="form-stack" onSubmit={onSubmit}><div className="admin-form-row"><label className="field"><span className="field-label">Product ID</span><input name="id" type="number" min="1" value={form.id} onChange={onChange} required /></label><label className="field"><span className="field-label">Icon</span><input name="icon" maxLength="4" value={form.icon} onChange={onChange} placeholder="🔧" /></label><label className="field"><span className="field-label">Price from (ETB)</span><input name="price_from" type="number" min="0" step="1" value={form.price_from} onChange={onChange} required /></label></div><label className="field"><span className="field-label">Product name</span><input name="name" maxLength="100" value={form.name} onChange={onChange} required /></label><label className="field"><span className="field-label">Description</span><textarea name="description" rows="3" maxLength="500" value={form.description} onChange={onChange} required /></label><div className="admin-form-row"><label className="field"><span className="field-label">Amharic name</span><input name="name_am" value={form.name_am} onChange={onChange} /></label><label className="field"><span className="field-label">Image</span><input type="file" accept="image/*" onChange={(event) => onImage(event.target.files?.[0] || null)} /></label></div><label className="field"><span className="field-label">Amharic description</span><textarea name="description_am" rows="3" value={form.description_am} onChange={onChange} /></label>{(image || form.imageUrl) && <div className="admin-image-preview">{form.imageUrl && <img src={form.imageUrl} alt="Current product" />}{image && <span><ImagePlus size={16} /> {image.name}</span>}</div>}<div className="admin-form-actions"><button className="button button-primary" disabled={saving}>{saving ? "Saving…" : <><Save size={16} /> Save product</>}</button>{form.name && <button className="button button-outline" type="button" onClick={onClear}><X size={16} /> Clear</button>}</div></form></section><section className="admin-panel"><div className="admin-panel-heading"><div><p className="eyebrow">Live catalog</p><h2>{services.length} products</h2></div><Upload size={19} color="var(--muted)" /></div><div className="admin-product-list">{services.map((service) => <article className="admin-product" key={service.docId || service.id}>{service.imageUrl ? <img src={service.imageUrl} alt="" /> : <span className="admin-product-icon">{service.icon || "🔧"}</span>}<div className="admin-product-copy"><strong>{service.name}</strong><span>ETB {service.price_from} · {service.name_am || "No Amharic name"}</span></div><button className="icon-button" type="button" title={`Edit ${service.name}`} onClick={() => onEdit(service)}><Pencil size={16} /></button><button className="icon-button danger" type="button" title={`Delete ${service.name}`} onClick={() => onRemove(service)}><Trash2 size={16} /></button></article>)}</div></section></div></div>;
}

function MessagesManager({ messages }) {
  return <div className="admin-section-content"><div className="admin-section-heading"><div><span className="eyebrow">Inbox</span><h2>Customer messages</h2></div><span className="admin-count-pill">{messages.length} total</span></div><section className="admin-panel admin-messages-panel">{messages.length === 0 ? <p className="empty-note">No contact messages yet.</p> : <div className="admin-messages">{messages.map((message) => <article key={message.id}><div><strong>{message.name}</strong><span>{message.email}</span></div><p>{message.message}</p></article>)}</div>}</section></div>;
}

function AccessManager({ invites, inviteEmail, setInviteEmail, onInvite, onRevoke }) {
  return <div className="admin-section-content"><div className="admin-section-heading"><div><span className="eyebrow">Access control</span><h2>Manage administrators</h2></div><Shield size={23} color="var(--green)" /></div><section className="admin-panel"><p className="page-description admin-small-copy">Invite trusted team members. They can sign in with Google or email/password using the invited email, then receive admin access automatically.</p><form className="admin-invite-form" onSubmit={onInvite}><input type="email" value={inviteEmail} onChange={(event) => setInviteEmail(event.target.value)} placeholder="admin@example.com" required /><button className="button button-primary" type="submit"><Plus size={16} /> Invite admin</button></form><div className="admin-panel-heading admin-subheading"><div><p className="eyebrow">Pending</p><h2>{invites.length} invitations</h2></div></div>{invites.length === 0 ? <p className="empty-note">No pending admin invitations.</p> : <div className="admin-invite-list">{invites.map((invite) => <div key={invite.id}><span>{invite.email}</span><button className="text-button danger-text" type="button" onClick={() => onRevoke(invite)}>Revoke</button></div>)}</div>}</section></div>;
}
