import { useEffect, useState } from "react";
import { ImagePlus, Pencil, Plus, RefreshCw, Save, Trash2, Upload, X } from "lucide-react";
import { useAuth } from "./auth.jsx";
import { createAdminInvite, getAdminInvites, getAdminMessages, getAdminServices, removeAdminInvite, removeService, saveService, uploadServiceImage } from "./firestore.js";
import { ErrorState, LoadingState, PageHeading } from "./components.jsx";

const blank = { id: "", name: "", description: "", price_from: "", icon: "🔧", name_am: "", description_am: "", imageUrl: "" };

export default function AdminDashboard() {
  const { user } = useAuth();
  const [services, setServices] = useState([]);
  const [messages, setMessages] = useState([]);
  const [invites, setInvites] = useState([]);
  const [inviteEmail, setInviteEmail] = useState("");
  const [form, setForm] = useState(blank);
  const [image, setImage] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function load() {
    setLoading(true);
    setError("");
    try {
      const [catalog, inbox, pendingInvites] = await Promise.all([getAdminServices(), getAdminMessages(), getAdminInvites()]);
      setServices(catalog);
      setMessages(inbox);
      setInvites(pendingInvites);
    } catch (reason) {
      setError(reason.message || "Unable to load the admin data.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, []);

  function change(event) {
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }));
    setNotice("");
  }

  function edit(service) {
    setForm({ ...blank, ...service, id: String(service.id), price_from: String(service.price_from) });
    setImage(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function startNew() {
    const nextId = services.reduce((max, service) => Math.max(max, Number(service.id) || 0), 0) + 1;
    setForm({ ...blank, id: String(nextId) });
    setImage(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function submit(event) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setNotice("");
    try {
      let next = { ...form };
      await saveService(next);
      if (image) {
        next = { ...next, imageUrl: await uploadServiceImage(image, next.id) };
        await saveService(next);
      }
      setNotice(`${next.name} saved to the catalog.`);
      setForm({ ...blank, id: next.id });
      setImage(null);
      await load();
    } catch (reason) {
      setError(reason.message || "Unable to save this product.");
    } finally {
      setSaving(false);
    }
  }

  async function remove(service) {
    if (!window.confirm(`Delete ${service.name} from the catalog?`)) return;
    try {
      await removeService(service);
      setNotice(`${service.name} deleted.`);
      if (String(form.id) === String(service.id)) setForm(blank);
      await load();
    } catch (reason) {
      setError(reason.message || "Unable to delete this product.");
    }
  }

  async function inviteAdmin(event) {
    event.preventDefault();
    try {
      await createAdminInvite(inviteEmail, user);
      setInviteEmail("");
      setNotice("Admin invitation saved. The recipient becomes an admin after signing in with that email.");
      await load();
    } catch (reason) { setError(reason.message || "Unable to create the admin invitation."); }
  }

  async function revokeInvite(invite) {
    await removeAdminInvite(invite);
    setNotice(`Admin invitation for ${invite.email} revoked.`);
    await load();
  }

  if (loading) return <main className="content-wrap page-wrap"><LoadingState label="Loading admin workspace…" /></main>;
  if (error && !services.length) return <main className="content-wrap page-wrap"><ErrorState message={error} onRetry={load} /></main>;

  return (
    <main className="content-wrap page-wrap admin-page">
      <div className="admin-header">
        <PageHeading eyebrow="Admin workspace" title="Manage HomeServe" description={`Signed in as ${user.email}. Update the public catalog, prices, translations, and product imagery.`} />
        <button className="button button-outline" type="button" onClick={load}><RefreshCw size={16} /> Refresh</button>
      </div>
      {error && <p className="form-error" role="alert">{error}</p>}
      {notice && <p className="notice notice-success" role="status">{notice}</p>}
      <section className="admin-stats" aria-label="Workspace summary">
        <div><strong>{services.length}</strong><span>Products</span></div>
        <div><strong>{messages.length}</strong><span>Contact messages</span></div>
        <div><strong>{services.reduce((sum, service) => sum + Number(service.price_from || 0), 0)}</strong><span>Catalog price points</span></div>
      </section>
      <div className="admin-grid">
        <section className="admin-panel">
          <div className="admin-panel-heading"><div><p className="eyebrow">Catalog CMS</p><h2>{form.name ? "Edit product" : "Add product"}</h2></div><button className="text-button" type="button" onClick={startNew}><Plus size={15} /> New product</button></div>
          <form className="form-stack" onSubmit={submit}>
            <div className="admin-form-row">
              <label className="field"><span className="field-label">Product ID</span><input name="id" type="number" min="1" value={form.id} onChange={change} required /></label>
              <label className="field"><span className="field-label">Icon</span><input name="icon" maxLength="4" value={form.icon} onChange={change} placeholder="🔧" /></label>
              <label className="field"><span className="field-label">Price from ($)</span><input name="price_from" type="number" min="0" step="1" value={form.price_from} onChange={change} required /></label>
            </div>
            <label className="field"><span className="field-label">Product name</span><input name="name" maxLength="100" value={form.name} onChange={change} required /></label>
            <label className="field"><span className="field-label">Description</span><textarea name="description" rows="3" maxLength="500" value={form.description} onChange={change} required /></label>
            <div className="admin-form-row">
              <label className="field"><span className="field-label">Amharic name</span><input name="name_am" value={form.name_am} onChange={change} /></label>
              <label className="field"><span className="field-label">Image</span><input type="file" accept="image/*" onChange={(event) => setImage(event.target.files?.[0] || null)} /></label>
            </div>
            <label className="field"><span className="field-label">Amharic description</span><textarea name="description_am" rows="3" value={form.description_am} onChange={change} /></label>
            {(image || form.imageUrl) && <div className="admin-image-preview">{form.imageUrl && <img src={form.imageUrl} alt="Current product" />}{image && <span><ImagePlus size={16} /> {image.name}</span>}</div>}
            <div className="admin-form-actions"><button className="button button-primary" disabled={saving}>{saving ? "Saving…" : <><Save size={16} /> Save product</>}</button>{form.name && <button className="button button-outline" type="button" onClick={() => { setForm(blank); setImage(null); }}><X size={16} /> Clear</button>}</div>
          </form>
        </section>
        <section className="admin-panel">
          <div className="admin-panel-heading"><div><p className="eyebrow">Live catalog</p><h2>{services.length} products</h2></div><Upload size={19} color="var(--muted)" /></div>
          <div className="admin-product-list">
            {services.map((service) => <article className="admin-product" key={service.docId || service.id}>
              {service.imageUrl ? <img src={service.imageUrl} alt="" /> : <span className="admin-product-icon">{service.icon || "🔧"}</span>}
              <div className="admin-product-copy"><strong>{service.name}</strong><span>${service.price_from} · {service.name_am || "No Amharic name"}</span></div>
              <button className="icon-button" type="button" title={`Edit ${service.name}`} onClick={() => edit(service)}><Pencil size={16} /></button>
              <button className="icon-button danger" type="button" title={`Delete ${service.name}`} onClick={() => remove(service)}><Trash2 size={16} /></button>
            </article>)}
          </div>
        </section>
      </div>
      <section className="admin-panel admin-inbox">
        <div className="admin-panel-heading"><div><p className="eyebrow">Inbox</p><h2>Recent contact messages</h2></div></div>
        {messages.length === 0 ? <p className="empty-note">No contact messages yet.</p> : <div className="admin-messages">{messages.map((message) => <article key={message.id}><div><strong>{message.name}</strong><span>{message.email}</span></div><p>{message.message}</p></article>)}</div>}
      </section>
      <section className="admin-panel admin-inbox">
        <div className="admin-panel-heading"><div><p className="eyebrow">Access control</p><h2>Invite another admin</h2></div></div>
        <p className="page-description admin-small-copy">Invitees can use Google or email/password with the invited email. Admin access is enforced by Firebase rules.</p>
        <form className="admin-invite-form" onSubmit={inviteAdmin}><input type="email" value={inviteEmail} onChange={(event) => setInviteEmail(event.target.value)} placeholder="admin@example.com" required /><button className="button button-primary" type="submit"><Plus size={16} /> Invite admin</button></form>
        {!!invites.length && <div className="admin-invite-list">{invites.map((invite) => <div key={invite.id}><span>{invite.email}</span><button className="text-button danger-text" type="button" onClick={() => revokeInvite(invite)}>Revoke</button></div>)}</div>}
      </section>
    </main>
  );
}
