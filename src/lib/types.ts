export type Currency = "EUR" | "USD" | "RON";
export type Crop = "corn" | "wheat";
export type Priority = "yield" | "profit";
export type Unit = "ha" | "m2" | "ac";

export type Fertilizer = { price_per_kg: number; currency: Currency };
export type Water = { price_per_m3: number; currency: Currency };
export type Location = { lat: number; lon: number; label?: string };

export type Field = {
  id: string;
  name: string;
  area_m2: number;
  area_input: { value: number; unit: Unit };
  location: Location;
  crop: Crop;
  priority: Priority;
  fertilizer: Fertilizer;
  water: Water;
  notes?: string;
  shape?: { type: "rect" | "poly"; data: any } | null;

  // persisted timestamps/config (match backend keys)
  created_at: string;           // ← was createdAt; backend returns created_at
  last_watered_at: string;
  last_fertilized_at: string;
  planted_at?: string;
  soil_bucket_mm?: number;
  crop_cycle_days?: number;

  // optional computed fields (backend-decorated)
  fert_pct?: number;            // 0–100
  fert_kg_day?: number;
  fert_cost_per_day?: number;
  fert_currency?: Currency;
  fert_days_since?: number;

  // (for later water compute)
  water_pct?: number;           // 0–100
  bucket_mm?: number;
  kc?: number;
  etc_today_mm?: number;
  rain_today_mm?: number;
  net_today_mm?: number;
  irrigation_mm?: number;
  irrigation_m3?: number;
};

// The payload that the wizard emits when creating a field
export type CreateFieldPayload = {
  name: string;
  area_m2: number;
  area_input: { value: number; unit: Unit };
  location: Location;
  crop: Crop;
  priority: Priority;
  fertilizer: Fertilizer;
  water: Water;
  planted_at?: string;
  soil_bucket_mm?: number;
  crop_cycle_days?: number;
  notes?: string;
  shape?: { type: "rect" | "poly"; data: any } | null;
};
