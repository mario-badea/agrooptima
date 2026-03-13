import { get } from "svelte/store";
import { auth } from "$lib/stores/auth";

export const API_BASE = import.meta.env?.VITE_API_BASE || "http://localhost:3000/api";

export async function apiFetch(path: string, opts: RequestInit = {}) {
  const s = get(auth);
  const headers = new Headers(opts.headers || {});
  headers.set("Content-Type", "application/json");
  if (s.token) headers.set("Authorization", `Bearer ${s.token}`);

  const res = await fetch(`${API_BASE}${path}`, { ...opts, headers });
  // parse JSON or text safely
  const text = await res.text();
  let data: any = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = text; }

  if (!res.ok) {
    const msg = (data && (data.error || data.message)) || `HTTP ${res.status}`;
    throw new Error(msg);
  }
  return data;
}
