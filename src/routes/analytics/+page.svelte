<script>
  import "../../app.css";
  import Navbar from "$lib/components/Navbar.svelte";
  import Sidebar from "$lib/components/Sidebar.svelte";
  import { onMount } from "svelte";

  const API_BASE = "http://localhost:3000";
  let USERNAME = "guest";
  if (typeof window !== "undefined") {
    USERNAME = window.sessionStorage.getItem("username") || "guest";
  }
  let fields = [];
  let loading = false;
  let errorMsg = null;

  let labels = [];
  let waterM3PerDay = [];
  let fertKgPerDay = [];
  let waterCanvas = null;
  let fertCanvas = null;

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

  async function fetchOpenMeteoWeather(lat, lon) {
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
      const arr = j.hourly.precipitation.map(v => Number(v) || 0);
      for (let i = Math.max(0, arr.length - 24); i < arr.length; i++) rain_mm_24h += arr[i];
    }
    return { temp_c, humidity_pct, rain_mm_24h: +rain_mm_24h.toFixed(1) };
  }

  async function buildAnalytics() {
    labels = [];
    waterM3PerDay = [];
    fertKgPerDay = [];

    const estimates = await Promise.all(
      fields.map(async (f) => {
        try {
          const wx = await fetchOpenMeteoWeather(f.location.lat, f.location.lon);
          const res = await fetch(`${API_BASE}/api/users/${USERNAME}/fields/${f.id}/water_estimate`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(wx)
          });
          if (!res.ok) throw new Error(`water_estimate HTTP ${res.status}`);
          const decorated = await res.json();
          const etc = Number(decorated.etc_today_mm ?? 0);
          const m3day = +((etc / 1000) * f.area_m2).toFixed(2);
          return { name: f.name, m3day, fertKgDay: Number(f.fert_kg_day ?? 0) };
        } catch {
          return { name: f.name, m3day: 0, fertKgDay: Number(f.fert_kg_day ?? 0) };
        }
      })
    );

    for (const e of estimates) {
      labels.push(e.name);
      waterM3PerDay.push(e.m3day);
      fertKgPerDay.push(e.fertKgDay);
    }

    queueMicrotask(() => {
      drawBars(waterCanvas, labels, waterM3PerDay, "Daily water usage (m³/day)");
      drawBars(fertCanvas, labels, fertKgPerDay, "Daily fertilizer usage (kg/day)");
    });
  }

  function harvestDateISO(f) {
    const planted = f.planted_at || f.created_at;
    const base = new Date(planted);
    const days = Number(f.crop_cycle_days ?? (f.crop === "corn" ? 120 : f.crop === "wheat" ? 110 : 115));
    return new Date(base.getTime() + days * 86400000).toISOString();
  }

  function daysTo(dateISO) {
    return Math.max(Math.ceil((new Date(dateISO).getTime() - Date.now()) / 86400000), 0);
  }

  function niceDate(iso) {
    try { return new Date(iso).toLocaleDateString(); } catch { return iso; }
  }

  function drawBars(canvas, labels, data, title, color = "#3a7") {
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const DPR = (typeof window !== "undefined" ? window.devicePixelRatio : 1) || 1;
    const cssW = canvas.clientWidth || 800;
    const cssH = 320;
    canvas.width  = Math.floor(cssW * DPR);
    canvas.height = Math.floor(cssH * DPR);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

    const pad = { left: 48, right: 16, top: 40, bottom: 64 };
    const W = cssW, H = cssH;
    const cw = W - pad.left - pad.right;
    const ch = H - pad.top - pad.bottom;

    ctx.clearRect(0, 0, W, H);
    ctx.font = "13px Arial";
    ctx.textBaseline = "top";
    ctx.fillStyle = "#000";

    ctx.font = "14px Arial";
    ctx.fillText(title, 8, 10);
    ctx.font = "13px Arial";

    ctx.strokeStyle = "#d0d0d0";
    ctx.beginPath();
    ctx.moveTo(pad.left, pad.top);
    ctx.lineTo(pad.left, pad.top + ch);
    ctx.lineTo(pad.left + cw, pad.top + ch);
    ctx.stroke();

    const maxV = Math.max(1, Math.max(...data));
    const niceMax = Math.pow(10, Math.floor(Math.log10(maxV)));
    const topTick = Math.ceil(maxV / niceMax) * niceMax;
    const ticks = 4;
    ctx.textAlign = "right";
    for (let i = 0; i <= ticks; i++) {
      const v = (i * topTick) / ticks;
      const y = pad.top + ch - (v / topTick) * ch;
      ctx.fillText(String(Number.isInteger(v) ? v : v.toFixed(1)), pad.left - 6, y - 6);
      ctx.strokeStyle = "#eee";
      ctx.beginPath();
      ctx.moveTo(pad.left, y);
      ctx.lineTo(pad.left + cw, y);
      ctx.stroke();
    }

    const n = data.length || 1;
    const barW = cw / n;
    const gap = Math.min(12, barW * 0.25);
    const innerW = Math.max(1, barW - gap);

    for (let i = 0; i < n; i++) {
      const v = data[i] ?? 0;
      const h = (v / topTick) * ch;
      const x = pad.left + i * barW + gap / 2;
      const y = pad.top + ch - h;

      ctx.fillStyle = color;
      ctx.fillRect(x, y, innerW, h);

      ctx.fillStyle = "#000";
      ctx.textAlign = "center";
      ctx.textBaseline = "bottom";
      ctx.fillText(String(v), x + innerW / 2, y - 4);

      const label = String(labels[i] ?? "");
      const short = label.length > 14 ? label.slice(0, 13) + "…" : label;
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      ctx.fillText(short, x + innerW / 2, pad.top + ch + 6);
    }
  }

  onMount(async () => {
    await fetchFields();
    if (fields.length) await buildAnalytics();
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
        <h2>Analytics</h2>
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
              <div class="card">
                <h3>{f.name}</h3>
                <div>Expected harvest date: <b>{niceDate(harvestDateISO(f))}</b></div>
                <div>Days remaining: <b>{daysTo(harvestDateISO(f))}</b></div>
              </div>
            {/each}
          </div>
        {/if}
      </div>

      {#if fields.length}
        <div class="section">
          <h3>Daily water usage</h3>
          <canvas bind:this={waterCanvas} style="width: 100%; height: 320px;"></canvas>
        </div>

        <div class="section">
          <h3>Daily fertilizer usage</h3>
          <canvas bind:this={fertCanvas} style="width: 100%; height: 320px;"></canvas>
        </div>
      {/if}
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
    --shadow: 0 12px 24px rgba(0,0,0,0.12);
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

  .grid { display: grid; grid-template-columns: 1fr; gap: 12px; }
  .card { padding: 12px; border: 1px solid var(--border); border-radius: 10px; }
  .empty { color: #6f6f6f; }
</style>
