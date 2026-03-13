import express from "express";
import cors from "cors";
import { promises as fs } from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { randomUUID } from "crypto";
import dotenv from "dotenv";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DB_ROOT = path.resolve(__dirname, "db");

const PORT = process.env.PORT || 3000;
const FERT_DECAY_PER_DAY = { yield: 0.015, profit: 0.030 };
const FERT_KG_HA_PER_DAY = { corn: 1.4, wheat: 1.0 };
const KC_BY_CROP = { corn: 1.15, wheat: 1.05 };
const PRIORITY_FACTOR = { yield: 1.00, profit: 1.20 };

if (!process.env.JWT_SECRET) {
  console.error("JWT_SECRET environment variable is required. See .env.example.");
  process.exit(1);
}
const JWT_SECRET = process.env.JWT_SECRET;
const JWT_EXPIRES = process.env.JWT_EXPIRES || "7d";
const BCRYPT_ROUNDS = parseInt(process.env.BCRYPT_ROUNDS || "12", 10);

const USERS_DIR = path.join(DB_ROOT, "users");
function safeUser(u) { return String(u || "").trim().replace(/[^a-zA-Z0-9_-]/g, ""); }
async function ensureUsersDir() { await ensureDir(USERS_DIR); }
function userPath(username) { return path.join(USERS_DIR, `${username}.json`); }

async function readUser(username) {
  const raw = await fs.readFile(userPath(username), "utf-8");
  return JSON.parse(raw);
}
async function writeUser(username, data) {
  await ensureUsersDir();
  await writeJSON(userPath(username), data);
}
function signToken(payload) {
  return jwt.sign(payload, JWT_SECRET, { algorithm: "HS256", expiresIn: JWT_EXPIRES });
}
function picsum(username, size = 128) {
  return `https://picsum.photos/seed/${encodeURIComponent(username)}/${size}/${size}`;
}

function clamp(x, a, b) { return Math.max(a, Math.min(b, x)); }
function daysSince(iso) {
  const d = new Date(iso);
  if (isNaN(d.getTime())) return 0;
  return Math.max(Math.floor((Date.now() - d.getTime()) / 86400000), 0);
}

function computeFertilizer(field) {
  const k = FERT_DECAY_PER_DAY[field.priority] ?? FERT_DECAY_PER_DAY.yield;
  const d = daysSince(field.last_fertilized_at);
  const fert_pct = clamp(Math.round(100 * Math.exp(-k * d)), 0, 100);

  const kgHaPerDay = FERT_KG_HA_PER_DAY[field.crop] ?? 1.0;
  const fert_kg_day = +(field.area_m2 * (kgHaPerDay / 10000)).toFixed(2);

  const price = Number(field.fertilizer?.price_per_kg ?? 0);
  const fert_cost_per_day = +(fert_kg_day * price).toFixed(2);
  const fert_currency = field.fertilizer?.currency || "EUR";

  return { fert_pct, fert_kg_day, fert_cost_per_day, fert_currency, fert_days_since: d };
}

function computeWater(field, weather) {
  const soilBucket = Number(field.soil_bucket_mm ?? 60);
  const area_m2 = Number(field.area_m2 ?? 0);
  const price_per_m3 = Number(field.water?.price_per_m3 ?? 0);
  const currency = field.water?.currency || "EUR";

  const temp_c = Number(weather?.temp_c ?? 22);
  const humidity_pct = clamp(Number(weather?.humidity_pct ?? 55), 0, 100);
  const rain_mm_24h = Math.max(Number(weather?.rain_mm_24h ?? 0), 0);
  const days = Math.max(Number(weather?.days_override ?? daysSince(field.last_watered_at)), 0);

  const RH = humidity_pct / 100;
  const base_evap = clamp(0.12 * (temp_c + 5) * (1 - 0.5 * RH), 1, 8);

  const kc = KC_BY_CROP[field.crop] ?? 1.0;
  const pf = PRIORITY_FACTOR[field.priority] ?? 1.0;
  const ETc_per_day = base_evap * kc * pf;

  const depletion_mm = Math.max(ETc_per_day * days - rain_mm_24h, 0);
  const water_mm = clamp(soilBucket - depletion_mm, 0, soilBucket);
  const water_pct = Math.round(100 * (water_mm / soilBucket));

  const refill_mm = Math.max(soilBucket - water_mm, 0);
  const irrigation_m3 = +((refill_mm / 1000) * area_m2).toFixed(3);
  const water_cost_to_fill = +(irrigation_m3 * price_per_m3).toFixed(2);

  return {
    water_pct,
    bucket_mm: soilBucket,
    kc: +kc.toFixed(2),
    etc_today_mm: +ETc_per_day.toFixed(2),
    rain_today_mm: +rain_mm_24h.toFixed(1),
    net_today_mm: +(ETc_per_day - rain_mm_24h).toFixed(1),
    irrigation_mm: +refill_mm.toFixed(1),
    irrigation_m3,
    water_cost_to_fill,
    water_currency: currency
  };
}

async function ensureDir(dir) { await fs.mkdir(dir, { recursive: true }); }
async function ensureUserDir(username) { const dir = path.join(DB_ROOT, username); await ensureDir(dir); return dir; }
function isObject(v) { return v && typeof v === "object" && !Array.isArray(v); }
function nowISO() { return new Date().toISOString(); }
async function readJSON(file) { const raw = await fs.readFile(file, "utf-8"); return JSON.parse(raw); }
async function writeJSON(file, data) { await fs.writeFile(file, JSON.stringify(data, null, 2), "utf-8"); }

async function listUserFields(username) {
  const dir = await ensureUserDir(username);
  const files = await fs.readdir(dir).catch(() => []);
  const out = [];
  for (const f of files) {
    if (!f.endsWith(".json")) continue;
    try { out.push(await readJSON(path.join(dir, f))); } catch {}
  }
  out.sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)));
  return out;
}

function fieldPath(username, id) { return path.join(DB_ROOT, username, `${id}.json`); }

function asISODateOrUndefined(v) {
  if (!v) return undefined;
  const s = String(v).trim();
  const d = /^\d{4}-\d{2}-\d{2}$/.test(s) ? new Date(s + "T00:00:00Z") : new Date(s);
  if (isNaN(d.getTime()) || d > new Date()) return undefined;
  return d.toISOString();
}

function defaultCycleForCrop(crop) { return crop === "corn" ? 120 : crop === "wheat" ? 110 : 115; }

function validateAreaInput(area_input) {
  if (!area_input) return null;
  const value = Number(area_input.value);
  const unit = area_input.unit;
  if (!Number.isFinite(value) || value <= 0) return null;
  if (!["ha", "m2", "ac"].includes(unit)) return null;
  return { value, unit };
}

function toM2(value, unit) {
  switch (unit) {
    case "m2": return value;
    case "ha": return value * 10_000;
    case "ac": return value * 4046.8564224;
    default:   return value;
  }
}

function validateCreate(body) {
  if (!isObject(body)) return { ok: false, error: "invalid_body" };

  const name = String(body.name ?? "").trim();
  if (!name) return { ok: false, error: "name_required" };

  const area_input = validateAreaInput(body.area_input);
  if (!area_input) return { ok: false, error: "area_input_invalid" };
  const area_m2 = Number(body.area_m2 ?? toM2(area_input.value, area_input.unit));

  const location = isObject(body.location)
    ? { lat: Number(body.location.lat), lon: Number(body.location.lon), label: body.location.label ? String(body.location.label) : undefined }
    : null;
  if (!location || !Number.isFinite(location.lat) || !Number.isFinite(location.lon)) return { ok: false, error: "location_invalid" };

  const crop = body.crop === "corn" || body.crop === "wheat" ? body.crop : null;
  if (!crop) return { ok: false, error: "crop_invalid" };

  const priority = body.priority === "yield" || body.priority === "profit" ? body.priority : null;
  if (!priority) return { ok: false, error: "priority_invalid" };

  const fertilizer = isObject(body.fertilizer)
    ? { price_per_kg: Number(body.fertilizer.price_per_kg ?? 0), currency: ["EUR", "USD", "RON"].includes(body.fertilizer.currency) ? body.fertilizer.currency : "EUR" }
    : { price_per_kg: 0, currency: "EUR" };

  const water = isObject(body.water)
    ? { price_per_m3: Number(body.water.price_per_m3 ?? 0), currency: ["EUR", "USD", "RON"].includes(body.water.currency) ? body.water.currency : "EUR" }
    : { price_per_m3: 0, currency: "EUR" };

  const planted_at = asISODateOrUndefined(body.planted_at);

  const soil_bucket_mm_num = Number(body.soil_bucket_mm);
  const soil_bucket_mm = Number.isFinite(soil_bucket_mm_num) && soil_bucket_mm_num > 0 ? soil_bucket_mm_num : undefined;

  const crop_cycle_days_num = Number(body.crop_cycle_days);
  const crop_cycle_days = Number.isFinite(crop_cycle_days_num) && crop_cycle_days_num > 0 ? crop_cycle_days_num : undefined;

  const notes = body.notes ? String(body.notes) : undefined;
  const shape = isObject(body.shape) ? body.shape : null;

  return { ok: true, value: { name, area_input, area_m2, location, crop, priority, fertilizer, water, planted_at, soil_bucket_mm, crop_cycle_days, notes, shape } };
}

const app = express();
await ensureDir(DB_ROOT);
app.use(cors());
app.use(express.json({ limit: "1mb" }));

app.get("/api/health", (_req, res) => { res.json({ ok: true, time: nowISO() }); });

app.post("/api/users/register", async (req, res) => {
  try {
    const username = safeUser(req.body?.username);
    const password = String(req.body?.password || "");
    if (!username || password.length < 8) return res.status(400).json({ error: "bad_input" });

    await ensureUsersDir();
    try {
      await fs.access(userPath(username));
      return res.status(409).json({ error: "username_taken" });
    } catch {}

    const password_hash = await bcrypt.hash(password, BCRYPT_ROUNDS);
    const profile_pic = picsum(username, 128);
    const now = nowISO();
    const user = { username, password_hash, created_at: now, last_login_at: null, profile_pic, roles: ["user"] };
    await writeUser(username, user);

    const token = signToken({ username, roles: user.roles });
    return res.status(201).json({ token, username, profile_pic });
  } catch {
    res.status(500).json({ error: "failed_to_register" });
  }
});

app.post("/api/users/login", async (req, res) => {
  try {
    const username = safeUser(req.body?.username);
    const password = String(req.body?.password || "");
    if (!username || !password) return res.status(400).json({ error: "bad_input" });

    const user = await readUser(username).catch(() => null);
    if (!user) return res.status(401).json({ error: "invalid_credentials" });

    const ok = await bcrypt.compare(password, user.password_hash);
    if (!ok) return res.status(401).json({ error: "invalid_credentials" });

    user.last_login_at = nowISO();
    await writeUser(username, user);

    const token = signToken({ username, roles: user.roles || ["user"] });
    return res.json({ token, username, profile_pic: user.profile_pic });
  } catch {
    res.status(500).json({ error: "failed_to_login" });
  }
});

function getAuthedUsername(req) {
  const h = req.headers.authorization || "";
  if (!h.startsWith("Bearer ")) return null;
  try {
    const payload = jwt.verify(h.slice(7).trim(), JWT_SECRET);
    return typeof payload.username === "string" ? payload.username : null;
  } catch { return null; }
}

function safeUsername(u) { return /^[a-zA-Z0-9_-]{3,32}$/.test(u); }

app.use("/api/users/:username", (req, res, next) => {
  let u = req.params.username;
  const authed = getAuthedUsername(req);

  if (u === "@me" && authed) u = authed;
  if (authed) u = authed;

  if (!safeUsername(u)) return res.status(400).json({ error: "bad_username" });
  req.params.username = u;
  next();
});

app.post("/api/users/:username/fields", async (req, res) => {
  try {
    const { username } = req.params;
    if (!username) return res.status(400).json({ error: "username_required" });

    const v = validateCreate(req.body);
    if (!v.ok) return res.status(400).json({ error: v.error });

    const id = randomUUID();
    const ts = nowISO();
    const soilBucket = v.value.soil_bucket_mm ?? 60;
    const cycleDays  = v.value.crop_cycle_days ?? defaultCycleForCrop(v.value.crop);
    const plantedAt  = v.value.planted_at ?? ts;

    const record = {
      id, username,
      name: v.value.name, area_input: v.value.area_input, area_m2: v.value.area_m2,
      location: v.value.location, crop: v.value.crop, priority: v.value.priority,
      fertilizer: v.value.fertilizer, water: v.value.water,
      created_at: ts, last_watered_at: ts, last_fertilized_at: ts,
      planted_at: plantedAt, soil_bucket_mm: soilBucket, crop_cycle_days: cycleDays,
      notes: v.value.notes, shape: v.value.shape
    };

    const dir = await ensureUserDir(username);
    await writeJSON(path.join(dir, `${id}.json`), record);
    res.status(201).json(record);
  } catch {
    res.status(500).json({ error: "failed_to_create_field" });
  }
});

app.get("/api/users/:username/fields", async (req, res) => {
  try {
    const { username } = req.params;
    const rows = await listUserFields(username);
    const out = rows.map(f => ({ ...f, ...computeFertilizer(f) }));
    res.json(out);
  } catch {
    res.status(500).json({ error: "failed_to_list_fields" });
  }
});

app.get("/api/users/:username/fields/:id", async (req, res) => {
  try {
    const { username, id } = req.params;
    const item = await readJSON(fieldPath(username, id));
    res.json(item);
  } catch {
    res.status(404).json({ error: "not_found" });
  }
});

app.post("/api/users/:username/fields/:id/water_estimate", async (req, res) => {
  try {
    const { username, id } = req.params;
    const field = await readJSON(fieldPath(username, id));
    const stats = computeWater(field, req.body || {});
    res.json({ ...field, ...stats });
  } catch {
    res.status(404).json({ error: "not_found" });
  }
});

app.patch("/api/users/:username/fields/:id", async (req, res) => {
  try {
    const { username, id } = req.params;
    const file = fieldPath(username, id);
    const existing = await readJSON(file);

    const allowed = ["name","area_input","area_m2","location","crop","priority","fertilizer","water","notes","shape","planted_at","soil_bucket_mm","crop_cycle_days"];
    const patch = {};
    for (const k of allowed) if (k in req.body) patch[k] = req.body[k];

    if (patch.area_input) {
      const ai = validateAreaInput(patch.area_input);
      if (!ai) return res.status(400).json({ error: "area_input_invalid" });
      patch.area_input = ai;
      patch.area_m2 = Number(patch.area_m2 ?? toM2(ai.value, ai.unit));
    }
    if (patch.location) {
      const loc = patch.location;
      if (!isObject(loc) || !Number.isFinite(Number(loc.lat)) || !Number.isFinite(Number(loc.lon)))
        return res.status(400).json({ error: "location_invalid" });
      patch.location = { lat: Number(loc.lat), lon: Number(loc.lon), label: loc.label ? String(loc.label) : undefined };
    }
    if (patch.crop && !["corn","wheat"].includes(patch.crop)) return res.status(400).json({ error: "crop_invalid" });
    if (patch.priority && !["yield","profit"].includes(patch.priority)) return res.status(400).json({ error: "priority_invalid" });

    if (patch.fertilizer) {
      const f = patch.fertilizer;
      patch.fertilizer = {
        price_per_kg: Number(f?.price_per_kg ?? existing.fertilizer?.price_per_kg ?? 0),
        currency: ["EUR","USD","RON"].includes(f?.currency) ? f.currency : (existing.fertilizer?.currency || "EUR")
      };
    }
    if (patch.water) {
      const w = patch.water;
      patch.water = {
        price_per_m3: Number(w?.price_per_m3 ?? existing.water?.price_per_m3 ?? 0),
        currency: ["EUR","USD","RON"].includes(w?.currency) ? w.currency : (existing.water?.currency || "EUR")
      };
    }
    if ("planted_at" in patch) {
      const iso = asISODateOrUndefined(patch.planted_at);
      if (!iso) return res.status(400).json({ error: "planted_at_invalid_or_future" });
      patch.planted_at = iso;
    }
    if ("soil_bucket_mm" in patch) {
      const v = Number(patch.soil_bucket_mm);
      if (!Number.isFinite(v) || v <= 0) return res.status(400).json({ error: "soil_bucket_mm_invalid" });
      patch.soil_bucket_mm = v;
    }
    if ("crop_cycle_days" in patch) {
      const v = Number(patch.crop_cycle_days);
      if (!Number.isFinite(v) || v <= 0) return res.status(400).json({ error: "crop_cycle_days_invalid" });
      patch.crop_cycle_days = v;
    }

    const updated = { ...existing, ...patch };
    await writeJSON(file, updated);
    res.json(updated);
  } catch {
    res.status(500).json({ error: "failed_to_update_field" });
  }
});

app.post("/api/users/:username/fields/:id/water", async (req, res) => {
  try {
    const { username, id } = req.params;
    const file = fieldPath(username, id);
    const existing = await readJSON(file);
    existing.last_watered_at = nowISO();
    await writeJSON(file, existing);
    res.json(existing);
  } catch {
    res.status(404).json({ error: "not_found" });
  }
});

app.post("/api/users/:username/fields/:id/fertilize", async (req, res) => {
  try {
    const { username, id } = req.params;
    const file = fieldPath(username, id);
    const existing = await readJSON(file);
    existing.last_fertilized_at = nowISO();
    await writeJSON(file, existing);
    res.json(existing);
  } catch {
    res.status(404).json({ error: "not_found" });
  }
});

app.delete("/api/users/:username/fields/:id", async (req, res) => {
  try {
    const { username, id } = req.params;
    await fs.unlink(fieldPath(username, id));
    res.status(204).end();
  } catch {
    res.status(404).json({ error: "not_found" });
  }
});

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
