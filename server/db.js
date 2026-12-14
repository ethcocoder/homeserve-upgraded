import path from "node:path";
import Database from "better-sqlite3";

const db = new Database(process.env.DB_PATH || path.resolve(process.cwd(), "homeserve.db"));
db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");
db.pragma("busy_timeout = 5000");

db.exec(`
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS services (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL UNIQUE,
  description TEXT NOT NULL,
  price_from INTEGER NOT NULL,
  icon TEXT NOT NULL,
  name_am TEXT NOT NULL DEFAULT '',
  description_am TEXT NOT NULL DEFAULT ''
);
CREATE TABLE IF NOT EXISTS bookings (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id),
  service_id INTEGER NOT NULL REFERENCES services(id),
  address TEXT NOT NULL,
  date TEXT NOT NULL,
  notes TEXT DEFAULT '',
  amount INTEGER NOT NULL,
  payment_method TEXT NOT NULL,
  payment_status TEXT NOT NULL,
  card_last4 TEXT,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  message TEXT NOT NULL,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);
`);

// Safe forward-only compatibility migrations for older databases created before Amharic support.
const cols = db.prepare("PRAGMA table_info(services)").all().map((column) => column.name);
if (!cols.includes("name_am")) db.exec("ALTER TABLE services ADD COLUMN name_am TEXT NOT NULL DEFAULT ''");
if (!cols.includes("description_am")) db.exec("ALTER TABLE services ADD COLUMN description_am TEXT NOT NULL DEFAULT ''");

// Non-destructive indexes keep a user's booking history responsive as the table grows.
db.exec(`
  CREATE INDEX IF NOT EXISTS idx_bookings_user_id_id ON bookings(user_id, id DESC);
  CREATE INDEX IF NOT EXISTS idx_messages_created_at ON messages(created_at DESC);
`);

// [name, description, price, icon, name_am, description_am]
const seed = [
  ["Home Cleaning", "Deep and regular cleaning for every room.", 30, "🧹", "የቤት ጽዳት", "ለእያንዳንዱ ክፍል ጥልቅ እና መደበኛ ጽዳት።"],
  ["Plumbing", "Leaks, blocked drains, taps and pipe fitting.", 25, "🚰", "የውሃ ቧንቧ ሥራ", "የውሃ ልቅሶ፣ የተደፈነ ቱቦ፣ ቧንቧ እና የቱቦ ገጠማ።"],
  ["Electrical Services", "Wiring, sockets, lighting and fault repair.", 25, "💡", "የኤሌክትሪክ አገልግሎት", "የሽቦ ዝርጋታ፣ ሶኬት፣ መብራት እና የብልሽት ጥገና።"],
  ["AC Maintenance", "Servicing, gas refill and installation.", 35, "❄️", "የአየር ማቀዝቀዣ ጥገና", "ጥገና፣ ጋዝ መሙላት እና ገጠማ።"],
  ["Carpentry", "Doors, shelves, furniture and repairs.", 30, "🪚", "አናጺነት", "በሮች፣ መደርደሪያዎች፣ የቤት ዕቃዎች እና ጥገና።"],
  ["Painting", "Interior and exterior painting with a clean finish.", 50, "🎨", "ቀለም ቅብ", "የውስጥና የውጭ ቀለም ቅብ በንጹህ አጨራረስ።"],
  ["Gardening", "Lawn care, planting and trimming.", 20, "🌿", "የአትክልት ክብካቤ", "የሣር እንክብካቤ፣ ተከላ እና ቁርጠራ።"],
  ["Laundry", "Wash, dry and fold with pickup and delivery.", 10, "🧺", "የልብስ ማጠብ", "ማጠብ፣ ማድረቅ እና ማጠፍ፣ ከቤት ወስዶ ማድረስ ጋር።"],
  ["Appliance Repair", "Washers, fridges, ovens and more.", 30, "🔧", "የቤት እቃ ጥገና", "የልብስ ማጠቢያ፣ ፍሪጅ፣ ምድጃ እና ሌሎችም።"],
  ["Pest Control", "Safe treatment for insects and rodents.", 40, "🪲", "ተባይ መከላከል", "ለነፍሳትና ለአይጦች ደህንነቱ የተጠበቀ ሕክምና።"],
];
const upsert = db.prepare(`
  INSERT INTO services (name, description, price_from, icon, name_am, description_am) VALUES (?,?,?,?,?,?)
  ON CONFLICT(name) DO UPDATE SET name_am = excluded.name_am, description_am = excluded.description_am
`);
db.transaction(() => seed.forEach((service) => upsert.run(...service)))();

export default db;
