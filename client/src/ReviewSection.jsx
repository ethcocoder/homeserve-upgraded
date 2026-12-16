import { useEffect, useMemo, useState } from "react";
import { Flag, Heart, ImagePlus, Pencil, Search, Star, Trash2, UserRound, X } from "lucide-react";
import { useAuth } from "./auth.jsx";
import { deleteReview, getHelpfulCount, getHelpfulVote, getMyServiceReview, getServiceReviews, reportReview, saveReview, setHelpfulVote, uploadReviewImage } from "./firestore.js";
import { ErrorState, LoadingState } from "./components.jsx";

function formatDate(value) {
  const date = typeof value?.toDate === "function" ? value.toDate() : value?.seconds ? new Date(value.seconds * 1000) : value ? new Date(value) : null;
  return date && !Number.isNaN(date.getTime()) ? date.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" }) : "Recently";
}

function Stars({ value = 0, interactive = false, onChange, label = "Rating" }) {
  return <div className={`review-stars ${interactive ? "is-interactive" : ""}`} aria-label={`${value} out of 5 stars`}>{[1, 2, 3, 4, 5].map((star) => <button key={star} type="button" aria-label={`${star} star${star > 1 ? "s" : ""}`} disabled={!interactive} onClick={() => onChange?.(star)}><Star size={interactive ? 25 : 16} fill={star <= value ? "currentColor" : "none"} strokeWidth={1.8} /></button>)}</div>;
}

export default function ReviewSection({ service }) {
  const { user } = useAuth();
  const [reviews, setReviews] = useState([]);
  const [myReview, setMyReview] = useState(null);
  const [votes, setVotes] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [sort, setSort] = useState("recent");
  const [filter, setFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({ rating: 0, title: "", comment: "", imageUrls: [] });
  const [image, setImage] = useState(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

  async function load() {
    setLoading(true); setError("");
    try {
      const [items, own] = await Promise.all([getServiceReviews(service.id), user ? getMyServiceReview(user.uid, service.id) : Promise.resolve(null)]);
      setReviews(items); setMyReview(own);
      const counts = await Promise.all(items.map(async (review) => [review.id, await getHelpfulCount(review.id), user ? await getHelpfulVote(review.id, user.uid) : false]));
      setVotes(Object.fromEntries(counts.map(([id, count]) => [id, count])));
      setReviews(items.map((review, index) => ({ ...review, _helpful: Boolean(counts[index][2]) })));
      if (own && !editing) setForm({ rating: own.rating, title: own.title || "", comment: own.comment || "", imageUrls: own.imageUrls || [], status: own.status, createdAt: own.createdAt, helpfulCount: own.helpfulCount });
    } catch (reason) { setError(reason.message || "Unable to load reviews."); }
    finally { setLoading(false); }
  }
  useEffect(() => { load(); }, [service.id, user?.uid]);

  const stats = useMemo(() => {
    const distribution = [5, 4, 3, 2, 1].map((rating) => reviews.filter((review) => review.rating === rating).length);
    const total = reviews.length;
    return { total, distribution, average: total ? reviews.reduce((sum, review) => sum + Number(review.rating), 0) / total : 0 };
  }, [reviews]);
  const visibleReviews = useMemo(() => {
    const term = search.trim().toLowerCase();
    return reviews.filter((review) => (filter === "all" || String(review.rating) === filter) && (!term || `${review.title} ${review.comment} ${review.reviewerName}`.toLowerCase().includes(term))).sort((a, b) => sort === "highest" ? b.rating - a.rating : sort === "lowest" ? a.rating - b.rating : sort === "helpful" ? (votes[b.id] || 0) - (votes[a.id] || 0) : formatDate(b.createdAt).localeCompare(formatDate(a.createdAt)));
  }, [reviews, filter, search, sort, votes]);

  function change(event) { setForm((current) => ({ ...current, [event.target.name]: event.target.value })); setMessage(""); }
  function startEdit() { setForm({ rating: myReview.rating, title: myReview.title || "", comment: myReview.comment || "", imageUrls: myReview.imageUrls || [], status: myReview.status, createdAt: myReview.createdAt, helpfulCount: myReview.helpfulCount }); setEditing(true); setMessage(""); }
  function startNew() { setForm({ rating: 0, title: "", comment: "", imageUrls: [] }); setEditing(true); setMessage(""); }
  async function submit(event) {
    event.preventDefault(); setSaving(true); setMessage("");
    try {
      const id = await saveReview(user, service.id, form, myReview?.id);
      let imageUrls = form.imageUrls || [];
      if (image) { imageUrls = [...imageUrls, await uploadReviewImage(image, id, user.uid)].slice(0, 3); await saveReview(user, service.id, { ...form, imageUrls }, id); }
      setMessage(myReview ? "Your review was updated." : "Thanks. Your review is awaiting moderation."); setImage(null); setEditing(false); await load();
    } catch (reason) { setMessage(reason.message || "Unable to save your review."); }
    finally { setSaving(false); }
  }
  async function remove() {
    if (!myReview || !window.confirm("Delete your review?")) return;
    try { await deleteReview(myReview.id); setMyReview(null); setEditing(false); setMessage("Your review was deleted."); await load(); } catch (reason) { setMessage(reason.message || "Unable to delete your review."); }
  }
  async function helpful(review) {
    if (!user) { setMessage("Sign in to mark reviews as helpful."); return; }
    const next = !review._helpful;
    try { await setHelpfulVote(review.id, user.uid, next); setReviews((items) => items.map((item) => item.id === review.id ? { ...item, _helpful: next } : item)); setVotes((current) => ({ ...current, [review.id]: Math.max(0, (current[review.id] || 0) + (next ? 1 : -1)) })); } catch (reason) { setMessage(reason.message || "Unable to save your helpful vote."); }
  }
  async function report(review) {
    if (!user) { setMessage("Sign in to report a review."); return; }
    const reason = window.prompt("Why are you reporting this review?");
    if (!reason) return;
    try { await reportReview(review.id, user.uid, reason); setMessage("Thank you. The review was reported to our team."); } catch (err) { setMessage(err.message || "Unable to submit the report."); }
  }

  return <section className="reviews-section" aria-labelledby="reviews-title">
    <div className="reviews-heading"><div><p className="eyebrow">Customer experiences</p><h2 id="reviews-title">Reviews & ratings</h2></div>{user && !myReview && !editing && <button className="button button-primary button-small" type="button" onClick={startNew}>Write a review</button>}</div>
    {loading && <LoadingState label="Loading reviews…" />}
    {error && <ErrorState message={error} onRetry={load} />}
    {!loading && !error && <>
      <div className="review-summary"><div className="review-average"><strong>{stats.average ? stats.average.toFixed(1) : "—"}</strong><Stars value={Math.round(stats.average)} /><span>{stats.total} {stats.total === 1 ? "review" : "reviews"}</span></div><div className="review-breakdown">{stats.distribution.map((count, index) => { const rating = 5 - index; return <div className="review-bar-row" key={rating}><span>{rating} <Star size={12} fill="currentColor" /></span><div className="review-bar"><i style={{ width: `${stats.total ? (count / stats.total) * 100 : 0}%` }} /></div><b>{stats.total ? Math.round((count / stats.total) * 100) : 0}%</b></div>; })}</div></div>
      {editing && <form className="review-form" onSubmit={submit}><div className="review-form-heading"><div><p className="eyebrow">{myReview ? "Edit your review" : "Share your experience"}</p><h3>Your review</h3></div><button className="icon-button" type="button" onClick={() => setEditing(false)} aria-label="Close review form"><X size={17} /></button></div><div className="review-rating-field"><span className="field-label">Your rating</span><Stars value={Number(form.rating)} interactive onChange={(rating) => setForm((current) => ({ ...current, rating }))} /></div><label className="field"><span className="field-label">Review title</span><input name="title" value={form.title} onChange={change} maxLength="120" placeholder="What stood out?" /></label><label className="field"><span className="field-label">Your review</span><textarea name="comment" value={form.comment} onChange={change} minLength="20" maxLength="2000" rows="5" required placeholder="Tell other customers about your experience (at least 20 characters)." /></label><label className="review-image-input"><ImagePlus size={17} /><span>Add an image (optional, max 5 MB)</span><input type="file" accept="image/*" onChange={(event) => setImage(event.target.files?.[0] || null)} /></label>{message && <p className="notice notice-error" role="alert">{message}</p>}<button className="button button-primary" disabled={saving || !form.rating}>{saving ? "Saving…" : "Submit review"}</button></form>}
      {myReview && !editing && <div className="my-review-note"><div><strong>Your review</strong><span>Status: {myReview.status}</span></div><div><button className="text-button" type="button" onClick={startEdit}><Pencil size={14} /> Edit</button><button className="text-button danger-text" type="button" onClick={remove}><Trash2 size={14} /> Delete</button></div></div>}
      <div className="reviews-toolbar"><div className="review-search"><Search size={16} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search reviews" aria-label="Search reviews" /></div><select value={sort} onChange={(event) => setSort(event.target.value)} aria-label="Sort reviews"><option value="recent">Most recent</option><option value="highest">Highest rating</option><option value="lowest">Lowest rating</option><option value="helpful">Most helpful</option></select><select value={filter} onChange={(event) => setFilter(event.target.value)} aria-label="Filter reviews"><option value="all">All ratings</option>{[5, 4, 3, 2, 1].map((rating) => <option key={rating} value={rating}>{rating} stars</option>)}</select></div>
      {message && !editing && <p className="notice notice-success" role="status">{message}</p>}
      {visibleReviews.length === 0 ? <p className="empty-note">No approved reviews match this selection yet.</p> : <div className="review-list">{visibleReviews.map((review) => <ReviewCard key={review.id} review={review} helpfulCount={votes[review.id] || 0} onHelpful={() => helpful(review)} onReport={() => report(review)} />)}</div>}
    </>}
  </section>;
}

function ReviewCard({ review, helpfulCount, onHelpful, onReport }) {
  return <article className="review-card"><div className="review-card-head"><span className="review-avatar">{review.reviewerPhoto ? <img src={review.reviewerPhoto} alt="" /> : <UserRound size={18} />}</span><div><strong>{review.reviewerName || "HomeServe customer"}</strong><span>{formatDate(review.createdAt)}</span></div><Stars value={review.rating} /></div>{review.title && <h3>{review.title}</h3>}<p>{review.comment}</p>{review.imageUrls?.length > 0 && <div className="review-images">{review.imageUrls.map((url) => <img key={url} src={url} alt="Customer review" loading="lazy" />)}</div>}<div className="review-actions"><button className={review._helpful ? "is-helpful" : ""} type="button" onClick={onHelpful}><Heart size={14} fill={review._helpful ? "currentColor" : "none"} /> Helpful ({helpfulCount})</button><button type="button" onClick={onReport}><Flag size={14} /> Report</button></div></article>;
}
