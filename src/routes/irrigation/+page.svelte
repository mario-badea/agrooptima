<script lang="ts">
  import "../../app.css";
  import Navbar from "$lib/components/Navbar.svelte";
  import Sidebar from "$lib/components/Sidebar.svelte";
  import FieldIrrigationItem from "$lib/components/FieldIrrigationItem.svelte";
  import type { Field } from "$lib/types";
  import { onMount } from "svelte";

  const API_BASE = "http://localhost:3000";
  let USERNAME = "guest";
  if (typeof window !== "undefined") {
    USERNAME = window.sessionStorage.getItem("username") || "guest";
  }
  let fields: Field[] = [];
  let loading = false;
  let errorMsg: string | null = null;

  async function fetchFields() {
    loading = true;
    errorMsg = null;
    try {
      const res = await fetch(`${API_BASE}/api/users/${USERNAME}/fields`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      fields = await res.json();
    } catch {
      errorMsg = "Could not load fields.";
      fields = [];
    } finally {
      loading = false;
    }
  }

  async function fetchOpenMeteoWeather(lat: number, lon: number): Promise<{ temp_c: number; humidity_pct: number; rain_mm_24h: number; }> {
    const url =
      `https://api.open-meteo.com/v1/forecast` +
      `?latitude=${lat}&longitude=${lon}` +
      `&hourly=temperature_2m,relative_humidity_2m,precipitation` +
      `&current=temperature_2m,relative_humidity_2m,precipitation` +
      `&past_days=1&timezone=auto`;

    const r = await fetch(url);
    const j = await r.json();

    const temp_c = Number(j?.current?.temperature_2m ?? 22);
    const humidity_pct = Number(j?.current?.relative_humidity_2m ?? 55);

    let rain_mm_24h = 0;
    if (Array.isArray(j?.hourly?.precipitation)) {
      const arr: number[] = j.hourly.precipitation.map((v: any) => Number(v) || 0);
      for (let i = Math.max(0, arr.length - 24); i < arr.length; i++) rain_mm_24h += arr[i];
    }
    return { temp_c, humidity_pct, rain_mm_24h: +rain_mm_24h.toFixed(1) };
  }

  async function estimateAll() {
    if (!fields.length) return;
    const byId = new Map<string, Field>();
    await Promise.all(fields.map(async (f) => {
      try {
        const wx = await fetchOpenMeteoWeather(f.location.lat, f.location.lon);
        const res = await fetch(`${API_BASE}/api/users/${USERNAME}/fields/${f.id}/water_estimate`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(wx)
        });
        const decorated = res.ok ? await res.json() as Field : f;
        byId.set(f.id, decorated);
      } catch {
        byId.set(f.id, f);
      }
    }));
    fields = fields.map(f => byId.get(f.id) ?? f);
  }

  onMount(async () => {
    await fetchFields();
    await estimateAll();
  });
</script>


<div id="app">
  <Navbar />

  <div id="stage">
    <div id="sidebar-wrapper">
      <Sidebar />
    </div>

    <main id="content">
      <div class="section">
        <h2>Irrigation</h2>
      </div>

      <div class="section">
        {#if loading}
          <div class="empty">Loading…</div>
        {:else if errorMsg}
          <div class="empty">{errorMsg}</div>
        {:else if fields.length === 0}
          <div class="empty">No fields yet.</div>
        {:else}
          <div class="grid">
            {#each fields as f (f.id)}
              <FieldIrrigationItem field={f} mmPerDay={5} />
            {/each}
          </div>
        {/if}
      </div>
    </main>
  </div>
</div>


<style>
  :root {
    --nav-h: 56px;
    --side-w: 300px;
    --gutter: 24px;
    --bg: #f6f8f6;
    --panel: #ffffff;
    --border: #e5e5e5;
  }

  #app {
    height: 100vh;
    display: flex;
    flex-direction: column;
    background: var(--bg);
  }

  #stage {
    display: grid;
    grid-template-columns: var(--side-w) 1fr;
    grid-template-rows: calc(100vh - var(--nav-h));
    height: calc(100vh - var(--nav-h));
  }

  #sidebar-wrapper {
    position: sticky;
    top: 0;
    height: calc(100vh - var(--nav-h));
    border-right: 1px solid var(--border);
    overflow: hidden;
  }

  #content {
    padding: var(--gutter);
    overflow: auto;
    box-sizing: border-box;
    display: grid;
    gap: var(--gutter);
    align-content: start;
  }

  .section {
    background: var(--panel);
    border: 1px solid var(--border);
    border-radius: 14px;
    padding: 16px;
    box-shadow: 0 6px 16px rgba(0,0,0,0.06);
  }
  .section h2 { margin: 0; font-size: 1.2rem; }

  .grid {
    display: grid;
    grid-template-columns: 1fr;
    gap: 12px;
  }

  .empty { color: #6f6f6f; }

  @media (max-width: 700px) {
    :root { --gutter: 16px; }
  }
</style>
