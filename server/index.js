import "dotenv/config";
import { randomBytes } from "node:crypto";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import { rateLimit } from "express-rate-limit";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import db from "./db.js";

const app = express();
const apiRouter = express.Router();
const NODE_ENV = process.env.NODE_ENV || "development";
const configuredOrigins = (process.env.CLIENT_ORIGIN || "http://localhost:5173").split(",").map((origin) => origin.trim()).filter(Boolean);
const ALLOWED_ORIGINS = new Set(configuredOrigins);
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

if (NODE_ENV === "production" && !process.env.JWT_SECRET) throw new Error("JWT_SECRET must be set in production.");
if (NODE_ENV === "production" && process.env.JWT_SECRET.length < 32) throw new Error("JWT_SECRET must contain at least 32 characters in production.");
if (NODE_ENV === "production" && !process.env.CLIENT_ORIGIN) throw new Error("CLIENT_ORIGIN must be set in production (comma-separated exact origins are supported).");
const SECRET = process.env.JWT_SECRET || randomBytes(32).toString("hex");
if (NODE_ENV !== "production" && !process.env.JWT_SECRET) console.warn("JWT_SECRET is not set; using a temporary development-only secret.");

const MSG = {
  en: {
    login_required: "Please log in to continue.", signup_invalid: "Enter your name, a valid email and a password of 6–72 characters.",
    email_exists: "This email is already registered. Log in instead.", wrong_login: "Wrong email or password.",
    fill_booking: "Please complete the address, date and payment method.", bad_date: "Choose a valid date today or later.", no_service: "Service not found.",
    card_number: "Card number is not valid.", card_expiry: "Expiry must look like MM/YY.", card_expired: "This card has expired.", card_cvc: "CVC must be 3 or 4 digits.",
    choose_payment: "Choose a payment method.", contact_invalid: "Enter your name, a valid email and a message.",
    too_long: "One or more fields are longer than allowed.", rate_limited: "Too many requests. Please wait a little and try again.", origin_denied: "Request origin is not allowed.",
  },
  am: {
    login_required: "ለመቀጠል እባክዎ ይግቡ።", signup_invalid: "ስምዎን፣ ትክክለኛ ኢሜይል እና 6–72 ቁምፊ ያለው የይለፍ ቃል ያስገቡ።",
    email_exists: "ይህ ኢሜይል ቀድሞ ተመዝግቧል። እባክዎ ይግቡ።", wrong_login: "ኢሜይል ወይም የይለፍ ቃል የተሳሳተ ነው።",
    fill_booking: "እባክዎ አድራሻ፣ ቀንና የክፍያ መንገድ ያስገቡ።", bad_date: "ዛሬ ወይም ከዚያ በኋላ ያለ ትክክለኛ ቀን ይምረጡ።", no_service: "አገልግሎቱ አልተገኘም።",
    card_number: "የካርድ ቁጥሩ ትክክል አይደለም።", card_expiry: "የሚያበቃበት ቀን እንደ MM/YY መሆን አለበት።", card_expired: "ይህ ካርድ ጊዜው አልፎበታል።", card_cvc: "CVC 3 ወይም 4 አሃዝ መሆን አለበት።",
    choose_payment: "የክፍያ መንገድ ይምረጡ።", contact_invalid: "ስምዎን፣ ትክክለኛ ኢሜይል እና መልዕክት ያስገቡ።",
    too_long: "አንድ ወይም ከዚያ በላይ መስኮች ከሚፈቀደው ርዝመት በላይ ናቸው።", rate_limited: "ብዙ ጥያቄዎች ተልከዋል። ጥቂት ጊዜ ጠብቀው እንደገና ይሞክሩ።", origin_denied: "የጥያቄው ምንጭ አልተፈቀደም።",
  },
};
const msg = (req, key) => MSG[(req.headers["accept-language"] || "").startsWith("am") ? "am" : "en"][key] || MSG.en[key] || "Request could not be completed.";
const fail = (req, res, status, key) => res.status(status).json({ error: msg(req, key) });
const isText = (value) => typeof value === "string";
const cleanText = (value) => (isText(value) ? value.trim() : "");
const isValidEmail = (value) => isText(value) && value.length <= 254 && EMAIL_RE.test(value.trim());
const makeToken = (user) => jwt.sign({ id: user.id, name: user.name, email: user.email }, SECRET, { expiresIn: "7d" });

function requireAuth(req, res, next) {
  const authorization = req.headers.authorization || "";
  try {
    req.user = jwt.verify(authorization.startsWith("Bearer ") ? authorization.slice(7) : "", SECRET);
    next();
  } catch {
    return fail(req, res, 401, "login_required");
  }
}

const limitHandler = (req, res) => fail(req, res, 429, "rate_limited");
const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 10, standardHeaders: "draft-8", legacyHeaders: false, handler: limitHandler });
const bookingLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 20, standardHeaders: "draft-8", legacyHeaders: false, handler: limitHandler });
const contactLimiter = rateLimit({ windowMs: 60 * 60 * 1000, limit: 5, standardHeaders: "draft-8", legacyHeaders: false, handler: limitHandler });

app.disable("x-powered-by");
app.use(helmet({ crossOriginResourcePolicy: { policy: "cross-origin" } }));
app.use(express.json({ limit: "16kb", strict: true }));
app.use((req, res, next) => {
  const origin = req.get("origin");
  if (origin && !ALLOWED_ORIGINS.has(origin)) return fail(req, res, 403, "origin_denied");
  next();
});
app.use(cors({ origin: (origin, callback) => callback(null, !origin || ALLOWED_ORIGINS.has(origin)), methods: ["GET", "POST", "OPTIONS"], allowedHeaders: ["Content-Type", "Authorization", "Accept-Language"] }));
app.use((req, res, next) => {
  if (req.path.startsWith("/api/auth") || req.path.startsWith("/api/bookings")) res.setHeader("Cache-Control", "no-store");
  next();
});

apiRouter.get("/health", (_req, res) => res.json({ ok: true }));

apiRouter.post("/auth/signup", authLimiter, (req, res) => {
  const body = req.body || {};
  const name = cleanText(body.name);
  const email = cleanText(body.email).toLowerCase();
  const password = body.password;
  if (!name || name.length > 100 || !isValidEmail(email) || !isText(password) || password.length < 6 || password.length > 72) return fail(req, res, 400, "signup_invalid");
  try {
    const info = db.prepare("INSERT INTO users (name, email, password_hash) VALUES (?,?,?)").run(name, email, bcrypt.hashSync(password, 10));
    const user = { id: info.lastInsertRowid, name, email };
    return res.status(201).json({ token: makeToken(user), user });
  } catch (error) {
    if (error.code === "SQLITE_CONSTRAINT_UNIQUE") return fail(req, res, 409, "email_exists");
    throw error;
  }
});

apiRouter.post("/auth/login", authLimiter, (req, res) => {
  const body = req.body || {};
  const email = cleanText(body.email).toLowerCase();
  const password = body.password;
  if (email.length > 254 || !isText(password) || password.length > 72) return fail(req, res, 401, "wrong_login");
  const row = db.prepare("SELECT id, name, email, password_hash FROM users WHERE email = ?").get(email);
  if (!row || !bcrypt.compareSync(password, row.password_hash)) return fail(req, res, 401, "wrong_login");
  const user = { id: row.id, name: row.name, email: row.email };
  return res.json({ token: makeToken(user), user });
});

apiRouter.get("/auth/me", requireAuth, (req, res) => res.json({ user: { id: req.user.id, name: req.user.name, email: req.user.email } }));
apiRouter.get("/services", (_req, res) => {
  const services = db.prepare("SELECT id, name, description, price_from, icon, name_am, description_am FROM services ORDER BY id").all();
  res.setHeader("Cache-Control", "public, max-age=300, stale-while-revalidate=600");
  res.json(services);
});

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

function cardError(payment = {}) {
  const number = isText(payment.card_number) ? payment.card_number.replace(/\s/g, "") : "";
  const expiry = isText(payment.expiry) ? payment.expiry.trim() : "";
  const cvc = isText(payment.cvc) ? payment.cvc.trim() : "";
  if (!/^\d{13,19}$/.test(number) || !luhn(number)) return "card_number";
  const match = /^(\d{2})\/(\d{2})$/.exec(expiry);
  if (!match || Number(match[1]) < 1 || Number(match[1]) > 12) return "card_expiry";
  if (new Date(2000 + Number(match[2]), Number(match[1]), 1) <= new Date()) return "card_expired";
  if (!/^\d{3,4}$/.test(cvc)) return "card_cvc";
  return null;
}

function isCalendarDate(value) {
  if (!isText(value) || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

apiRouter.post("/bookings", requireAuth, bookingLimiter, (req, res) => {
  const body = req.body || {};
  const address = cleanText(body.address);
  const date = body.date;
  const notes = body.notes === undefined ? "" : cleanText(body.notes);
  const serviceId = Number(body.service_id);
  const payment = body.payment && typeof body.payment === "object" && !Array.isArray(body.payment) ? body.payment : {};
  if (!Number.isSafeInteger(serviceId) || serviceId < 1 || !address || !isCalendarDate(date) || !payment.method) return fail(req, res, 400, "fill_booking");
  if (address.length > 300 || notes.length > 1000) return fail(req, res, 400, "too_long");
  if (date < new Date().toISOString().slice(0, 10)) return fail(req, res, 400, "bad_date");
  const service = db.prepare("SELECT id, price_from FROM services WHERE id = ?").get(serviceId);
  if (!service) return fail(req, res, 404, "no_service");
  let status = "pay_on_arrival";
  let paymentMethod = "cash";
  let last4 = null;
  if (payment.method === "card") {
    const errorKey = cardError(payment);
    if (errorKey) return fail(req, res, 400, errorKey);
    status = "paid";
    paymentMethod = "card";
    last4 = payment.card_number.replace(/\s/g, "").slice(-4);
  } else if (payment.method !== "cash") {
    return fail(req, res, 400, "choose_payment");
  }
  const info = db.prepare(`INSERT INTO bookings (user_id, service_id, address, date, notes, amount, payment_method, payment_status, card_last4) VALUES (?,?,?,?,?,?,?,?,?)`)
    .run(req.user.id, service.id, address, date, notes, service.price_from, paymentMethod, status, last4);
  return res.status(201).json({ id: info.lastInsertRowid, amount: service.price_from, payment_status: status });
});

apiRouter.get("/bookings/mine", requireAuth, (req, res) => {
  const bookings = db.prepare(`
    SELECT b.id, b.service_id, b.address, b.date, b.notes, b.amount, b.payment_method, b.payment_status, b.card_last4, b.created_at,
           s.name AS service, s.name_am AS service_am, s.icon
    FROM bookings AS b JOIN services AS s ON s.id = b.service_id
    WHERE b.user_id = ? ORDER BY b.id DESC LIMIT 100
  `).all(req.user.id);
  res.json(bookings);
});

apiRouter.post("/contact", contactLimiter, (req, res) => {
  const body = req.body || {};
  const name = cleanText(body.name);
  const email = cleanText(body.email);
  const message = cleanText(body.message);
  if (!name || !isValidEmail(email) || !message) return fail(req, res, 400, "contact_invalid");
  if (name.length > 100 || message.length > 2000) return fail(req, res, 400, "too_long");
  db.prepare("INSERT INTO messages (name, email, message) VALUES (?,?,?)").run(name, email, message);
  return res.status(201).json({ ok: true });
});

app.use("/api", apiRouter);
app.use((_req, res) => res.status(404).json({ error: "Endpoint not found." }));
app.use((error, _req, res, _next) => {
  const status = Number.isInteger(error.status) && error.status >= 400 && error.status < 500 ? error.status : 500;
  if (status >= 500) console.error("Unhandled API error:", error.message);
  const message = status === 400 ? "Invalid request body." : status === 413 ? "Request body is too large." : "An unexpected server error occurred.";
  res.status(status).json({ error: message });
});

const PORT = Number(process.env.PORT) || 4000;
const server = app.listen(PORT, () => console.log(`API listening on port ${PORT} (${NODE_ENV}).`));
const shutdown = () => server.close(() => { db.close(); process.exit(0); });
process.once("SIGTERM", shutdown);
process.once("SIGINT", shutdown);
