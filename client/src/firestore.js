import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from "firebase/firestore";
import { getDownloadURL, ref, uploadBytes } from "firebase/storage";
import { db, storage } from "./firebase.js";

export const BOOTSTRAP_ADMIN_EMAILS = ["ethconati@gmail.com", "natnaelparadox@gmail.com"];

export const legacyCatalog = [
  [1, "Home Cleaning", "Deep and regular cleaning for every room.", 30, "🧹", "የቤት ጽዳት", "ለእያንዳንዱ ክፍል ጥልቅ እና መደበኛ ጽዳት።"],
  [2, "Plumbing", "Leaks, blocked drains, taps and pipe fitting.", 25, "🚰", "የውሃ ቧንቧ ሥራ", "የውሃ ልቅሶ፣ የተደፈነ ቱቦ፣ ቧንቧ እና የቱቦ ገጠማ።"],
  [3, "Electrical Services", "Wiring, sockets, lighting and fault repair.", 25, "💡", "የኤሌክትሪክ አገልግሎት", "የሽቦ ዝርጋታ፣ ሶኬት፣ መብራት እና የብልሽት ጥገና።"],
  [4, "AC Maintenance", "Servicing, gas refill and installation.", 35, "❄️", "የአየር ማቀዝቀዣ ጥገና", "ጥገና፣ ጋዝ መሙላት እና ገጠማ።"],
  [5, "Carpentry", "Doors, shelves, furniture and repairs.", 30, "🪚", "አናጺነት", "በሮች፣ መደርደሪያዎች፣ የቤት ዕቃዎች እና ጥገና።"],
  [6, "Painting", "Interior and exterior painting with a clean finish.", 50, "🎨", "ቀለም ቅብ", "የውስጥና የውጭ ቀለም ቅብ በንጹህ አጨራረስ።"],
  [7, "Gardening", "Lawn care, planting and trimming.", 20, "🌿", "የአትክልት ክብካቤ", "የሣር እንክብካቤ፣ ተከላ እና ቁርጠራ።"],
  [8, "Laundry", "Wash, dry and fold with pickup and delivery.", 10, "🧺", "የልብስ ማጠብ", "ማጠብ፣ ማድረቅ እና ማጠፍ፣ ከቤት ወስዶ ማድረስ ጋር።"],
  [9, "Appliance Repair", "Washers, fridges, ovens and more.", 30, "🔧", "የቤት እቃ ጥገና", "የልብስ ማጠቢያ፣ ፍሪጅ፣ ምድጃ እና ሌሎችም።"],
  [10, "Pest Control", "Safe treatment for insects and rodents.", 40, "🪲", "ተባይ መከላከል", "ለነፍሳትና ለአይጦች ደህንነቱ የተጠበቀ ሕክምና።"],
].map(([id, name, description, price_from, icon, name_am, description_am]) => ({ id, name, description, price_from, icon, name_am, description_am }));

export async function getServices() {
  const snapshot = await getDocs(query(collection(db, "services"), limit(100)));
  return snapshot.docs.map((item) => ({ ...item.data(), id: Number(item.data().id || item.id) })).sort((a, b) => a.id - b.id);
}

export async function getAdminServices() {
  const snapshot = await getDocs(query(collection(db, "services"), limit(200)));
  return snapshot.docs.map((item) => ({ ...item.data(), id: Number(item.data().id || item.id), docId: item.id })).sort((a, b) => a.id - b.id);
}

export async function migrateLegacyCatalog() {
  const current = await getAdminServices();
  if (current.length) return { migrated: 0, skipped: true };
  const batch = writeBatch(db);
  legacyCatalog.forEach((service) => batch.set(doc(db, "services", String(service.id)), { ...service, imageUrl: "", createdAt: serverTimestamp(), updatedAt: serverTimestamp() }));
  await batch.commit();
  return { migrated: legacyCatalog.length, skipped: false };
}

export function isBootstrapAdminEmail(email) {
  return BOOTSTRAP_ADMIN_EMAILS.includes(String(email || "").trim().toLowerCase());
}

export async function getAdminInvite(email) {
  const snapshot = await getDoc(doc(db, "adminInvites", encodeURIComponent(String(email).trim().toLowerCase())));
  return snapshot.exists() ? snapshot.data() : null;
}

export async function createAdminInvite(email, creator) {
  const normalized = String(email || "").trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)) throw new Error("Enter a valid admin email address.");
  await setDoc(doc(db, "adminInvites", encodeURIComponent(normalized)), { email: normalized, createdBy: creator.uid, createdAt: serverTimestamp() });
}

export async function getAdminInvites() {
  const snapshot = await getDocs(query(collection(db, "adminInvites"), limit(100)));
  return snapshot.docs.map((item) => ({ id: item.id, ...item.data() }));
}

export async function removeAdminInvite(invite) {
  await deleteDoc(doc(db, "adminInvites", invite.id));
}

export async function getUserProfile(user) {
  const snapshot = await getDoc(doc(db, "users", user.uid));
  return snapshot.exists() ? snapshot.data() : {};
}

export async function saveUserProfile(user, name, role) {
  await setDoc(doc(db, "users", user.uid), { name, email: user.email, ...(role ? { role } : {}), updatedAt: serverTimestamp() }, { merge: true });
}

function luhn(number) {
  let sum = 0;
  let double = false;
  for (let index = number.length - 1; index >= 0; index -= 1) {
    let digit = Number(number[index]);
    if (double) { digit *= 2; if (digit > 9) digit -= 9; }
    sum += digit;
    double = !double;
  }
  return sum % 10 === 0;
}

export async function createBooking(user, service, form, payment) {
  if (!form.address?.trim() || !/^\d{4}-\d{2}-\d{2}$/.test(form.date) || !payment.method) throw new Error("Please complete the address, date and payment method.");
  const manualPayment = ["cbe", "telebirr"].includes(payment.method);
  if (manualPayment && (!payment.account_name?.trim() || !/^\+?[0-9\s-]{7,20}$/.test(payment.phone || "") || !/^[a-zA-Z0-9-]{4,80}$/.test(payment.transaction_number?.trim() || ""))) throw new Error("Enter the payer name, a valid phone number, and the transaction number.");
  const paymentStatus = payment.method === "card" ? "paid" : manualPayment ? "pending_verification" : "pay_on_arrival";
  const paymentMethod = payment.method === "card" ? "card" : payment.method === "cash" ? "cash" : payment.method;
  const cardNumber = String(payment.card_number || "").replace(/\s/g, "");
  if (paymentMethod === "card" && (!/^\d{13,19}$/.test(cardNumber) || !luhn(cardNumber) || !/^\d{2}\/\d{2}$/.test(payment.expiry || "") || !/^\d{3,4}$/.test(payment.cvc || ""))) throw new Error("Please enter valid test card details.");
  const result = await addDoc(collection(db, "bookings"), {
    userId: user.uid,
    serviceId: service.id,
    service: service.name,
    service_am: service.name_am || "",
    address: form.address.trim(),
    date: form.date,
    notes: (form.notes || "").trim(),
    amount: service.price_from,
    payment_method: paymentMethod,
    payment_status: paymentStatus,
    ...(manualPayment ? { payer_name: payment.account_name.trim(), payer_phone: payment.phone.trim(), transaction_number: payment.transaction_number.trim() } : {}),
    status: "pending",
    card_last4: paymentMethod === "card" ? cardNumber.slice(-4) : null,
    createdAt: serverTimestamp(),
  });
  return { id: result.id, amount: service.price_from, payment_status: paymentStatus, payment_method: paymentMethod };
}

export async function getMyBookings(user) {
  const snapshot = await getDocs(query(collection(db, "bookings"), where("userId", "==", user.uid), limit(100)));
  return snapshot.docs.map((item) => ({ id: item.id, ...item.data() })).sort((a, b) => String(b.date).localeCompare(String(a.date)));
}

export async function getAdminBookings() {
  const snapshot = await getDocs(query(collection(db, "bookings"), limit(200)));
  return snapshot.docs.map((item) => ({ id: item.id, ...item.data() })).sort((a, b) => String(b.date).localeCompare(String(a.date)));
}

export async function updateBookingStatus(bookingId, status) {
  const allowed = ["pending", "confirmed", "in_progress", "completed", "cancelled"];
  if (!allowed.includes(status)) throw new Error("Invalid booking status.");
  await updateDoc(doc(db, "bookings", bookingId), { status, updatedAt: serverTimestamp() });
}

export async function updatePaymentVerification(bookingId, paymentStatus, message, adminUser) {
  if (!["paid", "rejected"].includes(paymentStatus)) throw new Error("Invalid payment verification status.");
  await updateDoc(doc(db, "bookings", bookingId), { payment_status: paymentStatus, payment_verification_message: String(message || "").trim().slice(0, 500), payment_verified_at: serverTimestamp(), payment_verified_by: adminUser?.uid || "", updatedAt: serverTimestamp() });
}

export async function getPaymentAccounts() {
  const snapshot = await getDocs(query(collection(db, "paymentAccounts"), limit(10)));
  return snapshot.docs.map((item) => ({ id: item.id, ...item.data() }));
}

export async function savePaymentAccount(account) {
  const id = account.id === "telebirr" ? "telebirr" : "cbe";
  if (!account.account_name?.trim() || !account.account_number?.trim()) throw new Error("Add the account name and account number.");
  await setDoc(doc(db, "paymentAccounts", id), { id, provider: id, account_name: account.account_name.trim().slice(0, 100), account_number: account.account_number.trim().slice(0, 80), instructions: String(account.instructions || "").trim().slice(0, 300), enabled: account.enabled !== false, updatedAt: serverTimestamp() }, { merge: true });
}

export async function submitContact(form) {
  await addDoc(collection(db, "messages"), { name: form.name.trim(), email: form.email.trim().toLowerCase(), message: form.message.trim(), createdAt: serverTimestamp() });
  return { ok: true };
}

export async function saveService(service) {
  const id = String(service.id).trim();
  if (!id || !service.name?.trim() || !service.description?.trim() || Number(service.price_from) < 0) throw new Error("Add a name, description, and valid price.");
  await setDoc(doc(db, "services", id), {
    id: Number(id),
    name: service.name.trim(),
    description: service.description.trim(),
    price_from: Number(service.price_from),
    icon: service.icon?.trim() || "🔧",
    name_am: service.name_am?.trim() || "",
    description_am: service.description_am?.trim() || "",
    imageUrl: service.imageUrl || "",
    updatedAt: serverTimestamp(),
  }, { merge: true });
}

export async function removeService(service) {
  await deleteDoc(doc(db, "services", String(service.docId || service.id)));
}

export async function uploadServiceImage(file, serviceId) {
  if (!file?.type.startsWith("image/") || file.size > 5 * 1024 * 1024) throw new Error("Choose an image smaller than 5 MB.");
  const imageRef = ref(storage, `service-images/${serviceId}-${Date.now()}-${file.name.replace(/[^a-z0-9._-]/gi, "-")}`);
  const result = await uploadBytes(imageRef, file, { contentType: file.type });
  return getDownloadURL(result.ref);
}

export async function getAdminMessages() {
  const snapshot = await getDocs(query(collection(db, "messages"), limit(100)));
  return snapshot.docs.map((item) => ({ id: item.id, ...item.data() }));
}

function cleanReviewText(value, maxLength) {
  return String(value || "").replace(/<[^>]*>/g, "").trim().slice(0, maxLength);
}

export const REVIEW_STATUSES = ["pending", "approved", "rejected", "hidden"];

function reviewId(userId, serviceId) {
  return `${userId}_${serviceId}`.replace(/[^a-zA-Z0-9_-]/g, "_");
}

export async function getServiceReviews(serviceId) {
  const snapshot = await getDocs(query(collection(db, "reviews"), where("serviceId", "==", String(serviceId)), where("status", "==", "approved"), limit(200)));
  return snapshot.docs.map((item) => ({ id: item.id, ...item.data() })).filter((review) => review.status === "approved").sort((a, b) => reviewMillis(b.createdAt) - reviewMillis(a.createdAt));
}

export async function getMyServiceReview(userId, serviceId) {
  const snapshot = await getDoc(doc(db, "reviews", reviewId(userId, serviceId)));
  return snapshot.exists() ? { id: snapshot.id, ...snapshot.data() } : null;
}

export async function getAdminReviews() {
  const snapshot = await getDocs(query(collection(db, "reviews"), limit(500)));
  return snapshot.docs.map((item) => ({ id: item.id, ...item.data() })).sort((a, b) => reviewMillis(b.createdAt) - reviewMillis(a.createdAt));
}

export async function saveReview(user, serviceId, form, existingId = "") {
  const rating = Number(form.rating);
  const title = cleanReviewText(form.title, 120);
  const comment = cleanReviewText(form.comment, 2000);
  if (!user?.uid) throw new Error("Please sign in before submitting a review.");
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) throw new Error("Choose a rating from 1 to 5 stars.");
  if (comment.length < 20) throw new Error("Your review must be at least 20 characters.");
  const id = existingId || reviewId(user.uid, serviceId);
  await setDoc(doc(db, "reviews", id), {
    userId: user.uid,
    reviewerName: cleanReviewText(user.name || user.email?.split("@")[0], 100),
    reviewerPhoto: user.photoURL || "",
    serviceId: String(serviceId),
    rating,
    title,
    comment,
    imageUrls: Array.isArray(form.imageUrls) ? form.imageUrls.slice(0, 3) : [],
    status: form.status === "approved" && existingId ? "approved" : (form.status || "pending"),
    helpfulCount: Number(form.helpfulCount || 0),
    createdAt: form.createdAt || serverTimestamp(),
    updatedAt: serverTimestamp(),
  }, { merge: Boolean(existingId) });
  return id;
}

export async function deleteReview(reviewIdValue) {
  await deleteDoc(doc(db, "reviews", reviewIdValue));
}

export async function updateReviewStatus(reviewIdValue, status) {
  if (!REVIEW_STATUSES.includes(status)) throw new Error("Invalid review status.");
  await updateDoc(doc(db, "reviews", reviewIdValue), { status, updatedAt: serverTimestamp() });
}

export async function uploadReviewImage(file, reviewIdValue, userId) {
  if (!file?.type.startsWith("image/") || file.size > 5 * 1024 * 1024) throw new Error("Choose an image smaller than 5 MB.");
  const imageRef = ref(storage, `review-images/${userId}/${reviewIdValue}/${Date.now()}-${file.name.replace(/[^a-z0-9._-]/gi, "-")}`);
  const result = await uploadBytes(imageRef, file, { contentType: file.type });
  return getDownloadURL(result.ref);
}

export async function getHelpfulVote(reviewIdValue, userId) {
  const snapshot = await getDoc(doc(db, "reviews", reviewIdValue, "helpfulVotes", userId));
  return snapshot.exists();
}

export async function setHelpfulVote(reviewIdValue, userId, helpful) {
  const voteRef = doc(db, "reviews", reviewIdValue, "helpfulVotes", userId);
  if (helpful) await setDoc(voteRef, { userId, createdAt: serverTimestamp() });
  else await deleteDoc(voteRef);
}

export async function getHelpfulCount(reviewIdValue) {
  const snapshot = await getDocs(query(collection(db, "reviews", reviewIdValue, "helpfulVotes"), limit(500)));
  return snapshot.size;
}

export async function reportReview(reviewIdValue, userId, reason) {
  const cleaned = cleanReviewText(reason, 500);
  if (!cleaned) throw new Error("Please add a short reason for the report.");
  await setDoc(doc(db, "reviews", reviewIdValue, "reports", userId), { userId, reason: cleaned, createdAt: serverTimestamp() });
}

function reviewMillis(value) {
  return typeof value?.toMillis === "function" ? value.toMillis() : value?.seconds ? value.seconds * 1000 : 0;
}

export function firebaseError(error) {
  const messages = {
    "auth/email-already-in-use": "This email is already registered. Log in instead.",
    "auth/invalid-credential": "Wrong email or password.",
    "auth/invalid-email": "Enter a valid email address.",
    "auth/weak-password": "Password must be at least 6 characters.",
    "auth/too-many-requests": "Too many requests. Please wait a little and try again.",
    "auth/popup-closed-by-user": "Google sign-in was cancelled.",
    "permission-denied": "Firebase permissions are not configured for this operation yet.",
  };
  return new Error(messages[error?.code] || error?.message || "Request could not be completed.");
}
