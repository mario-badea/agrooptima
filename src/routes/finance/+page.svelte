<script>
  import "../../app.css";
  import Navbar from "$lib/components/Navbar.svelte";
  import Sidebar from "$lib/components/Sidebar.svelte";
  import { onMount, onDestroy } from "svelte";

  const API_BASE = "http://localhost:3000";
  let USERNAME = "guest";
  if (typeof window !== "undefined") {
    USERNAME = window.sessionStorage.getItem("username") || "guest";
  }
  let fields = [];
  let loading = false;
  let errorMsg = null;

  let selectedCurrency = "EUR";

  let fertCanvas = null, waterCanvas = null;
  let fertLabels = [], fertMoney = [];
  let waterLabels = [], waterMoney = [];

  let roFert, roWater;
  let isClient = false;

  const FX_BASE = { EUR: 1.0, USD: 1.1, RON: 5.0 };
  function fx(amount, from = "EUR", to = "EUR") {
    const bFrom = FX_BASE[from] ?? 1;
    const bTo   = FX_BASE[to] ?? 1;
    return amount * (bTo / bFrom);
  }

  async function fetchFields() {
    loading = true; errorMsg = null;
    try {
      const res = await fetch(`${API_BASE}/api/users/${USERNAME}/fields`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      fields = await res.json();
    } catch {
      errorMsg = "Could not load fields."; fields = [];
    } finally { loading = false; }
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

  async function buildFinance() {
    if (!isClient || !fields.length) return;

    fertLabels = fields.map(f => f.name);
    fertMoney  = fields.map(f => {
      const cost = Number(f.fert_cost_per_day ?? 0);
      const from = (f.fert_currency || f.fertilizer?.currency || "EUR");
      return +fx(cost, from, selectedCurrency).toFixed(2);
    });

    const rows = await Promise.all(fields.map(async (f) => {
      try {
        const wx = await fetchOpenMeteoWeather(f.location.lat, f.location.lon);
        const res = await fetch(`${API_BASE}/api/users/${USERNAME}/fields/${f.id}/water_estimate`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(wx)
        });
        if (!res.ok) throw new Error(`water_estimate HTTP ${res.status}`);
        const d = await res.json();
        const etc = Number(d?.etc_today_mm ?? 0);
        const m3day = (etc / 1000) * Number(f.area_m2 ?? 0);
        const price = Number(f.water?.price_per_m3 ?? 0);
        const from = (f.water_currency || f.water?.currency || "EUR");
        return { name: f.name, money: +fx(m3day * price, from, selectedCurrency).toFixed(2) };
      } catch {
        return { name: f.name, money: 0 };
      }
    }));

    waterLabels = rows.map(r => r.name);
    waterMoney  = rows.map(r => r.money);

    requestAnimationFrame(redrawCharts);
  }

  function drawBars(canvas, labels, data, title, color = "#3a7") {
    if (!isClient || !canvas) return;
    const ctx = canvas.getContext("2d"); if (!ctx) return;

    const rect = canvas.getBoundingClientRect();
    const DPR  = (typeof window !== "undefined" ? window.devicePixelRatio : 1) || 1;
    const cssW = Math.max(1, Math.floor(rect.width));
    const cssH = Math.max(1, Math.floor(rect.height || 320));

    canvas.width  = Math.floor(cssW * DPR);
    canvas.height = Math.floor(cssH * DPR);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

    const pad = { left: 56, right: 16, top: 40, bottom: 64 };
    const W = cssW, H = cssH, cw = W - pad.left - pad.right, ch = H - pad.top - pad.bottom;

    ctx.clearRect(0, 0, W, H);
    ctx.font = "13px Arial"; ctx.textBaseline = "top"; ctx.fillStyle = "#000";

    ctx.font = "14px Arial"; ctx.fillText(title, 8, 10); ctx.font = "13px Arial";

    ctx.strokeStyle = "#d0d0d0"; ctx.beginPath();
    ctx.moveTo(pad.left, pad.top); ctx.lineTo(pad.left, pad.top + ch); ctx.lineTo(pad.left + cw, pad.top + ch); ctx.stroke();

    const maxV = Math.max(1, Math.max(...data));
    const pow10 = Math.pow(10, Math.floor(Math.log10(maxV)));
    const topTick = Math.ceil(maxV / pow10) * pow10;
    const ticks = 4;

    ctx.textAlign = "right";
    for (let i = 0; i <= ticks; i++) {
      const v = (i * topTick) / ticks;
      const y = pad.top + ch - (v / topTick) * ch;
      ctx.fillText(Number.isInteger(v) ? String(v) : v.toFixed(1), pad.left - 8, y - 6);
      ctx.strokeStyle = "#eee"; ctx.beginPath(); ctx.moveTo(pad.left, y); ctx.lineTo(pad.left + cw, y); ctx.stroke();
    }

    const n = data.length || 1;
    const barW = cw / n, gap = Math.min(12, barW * 0.25), innerW = Math.max(1, barW - gap);

    for (let i = 0; i < n; i++) {
      const v = data[i] ?? 0;
      const h = (v / topTick) * ch;
      const x = pad.left + i * barW + gap / 2;
      const y = pad.top + ch - h;

      ctx.fillStyle = color; ctx.fillRect(x, y, innerW, h);

      const txt = Number.isInteger(v) ? String(v) : v.toFixed(2);
      ctx.textAlign = "center";
      if (h < 18) { ctx.textBaseline = "bottom"; ctx.fillStyle = "#000"; ctx.fillText(txt, x + innerW/2, y - 4); }
      else        { ctx.textBaseline = "top";    ctx.fillStyle = "#fff"; ctx.fillText(txt, x + innerW/2, y + 2); }

      const lab = String(labels[i] ?? ""); const short = lab.length > 14 ? lab.slice(0, 13) + "…" : lab;
      ctx.textAlign = "center"; ctx.textBaseline = "top"; ctx.fillStyle = "#000";
      ctx.fillText(short, x + innerW / 2, pad.top + ch + 6);
    }

    ctx.textAlign = "right"; ctx.textBaseline = "alphabetic";
  }

  function redrawCharts() {
    if (!isClient) return;
    drawBars(fertCanvas,  fertLabels,  fertMoney,  `Fertilizer cost per day (${selectedCurrency})`, "#7a3");
    drawBars(waterCanvas, waterLabels, waterMoney, `Water cost per day (${selectedCurrency})`,     "#37a");
  }

  async function onCurrencyChange() {
    await buildFinance();
  }

  onMount(async () => {
    isClient = true;
    await fetchFields();
    await buildFinance();

    requestAnimationFrame(redrawCharts);

    if (typeof ResizeObserver !== "undefined") {
      roFert = new ResizeObserver(redrawCharts);
      roWater = new ResizeObserver(redrawCharts);
      if (fertCanvas) roFert.observe(fertCanvas);
      if (waterCanvas) roWater.observe(waterCanvas);
    }
    if (typeof window !== "undefined") {
      window.addEventListener("resize", redrawCharts);
    }
  });

  onDestroy(() => {
    if (roFert) roFert.disconnect();
    if (roWater) roWater.disconnect();
    if (typeof window !== "undefined") {
      window.removeEventListener("resize", redrawCharts);
    }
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
        <h2>Finance</h2>
      </div>

      <div class="section">
      <div class="toolbar">
        <!-- svelte-ignore a11y_label_has_associated_control -->
        <label class="label">Currency</label>
        <div class="select">
          <select bind:value={selectedCurrency} on:change={onCurrencyChange} aria-label="Currency">
            <option value="EUR">EUR</option>
            <option value="USD">USD</option>
            <option value="RON">RON</option>
          </select>
          <span class="chev">▾</span>
        </div>
      </div>
    </div>

      <div class="section">
        <h3>Daily fertilizer spend</h3>
        <canvas bind:this={fertCanvas} style="width: 100%; height: 320px;"></canvas>
      </div>

      <div class="section">
        <h3>Daily water spend</h3>
        <canvas bind:this={waterCanvas} style="width: 100%; height: 320px;"></canvas>
      </div>
    </main>
  </div>
</div>

<style>
  :root {
    --nav-h: 56px;
    --side-w: 300px;
    --right-w: 340px;
    --gutter: 24px;
    --bg: #f6f8f6;
    --panel: #ffffff;
    --border: #e5e5e5;
    --shadow: 0 12px 24px rgba(0,0,0,0.12);
  }

  #app { height: 100vh; display: flex; flex-direction: column; background: var(--bg); }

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

  .toolbar { display: flex; align-items: center; gap: 12px; }
  .label { font-weight: 600; }
  .select { position: relative; display: inline-block; }
  .select select {
    appearance: none; -webkit-appearance: none; -moz-appearance: none;
    padding: 8px 36px 8px 12px;
    border-radius: 10px;
    border: 1px solid var(--border);
    background: #fff;
    font-size: 14px;
    outline: none;
  }
  .select .chev {
    position: absolute; right: 10px; top: 50%; transform: translateY(-50%);
    pointer-events: none; opacity: 0.6;
  }

  @media (max-width: 1100px) {
    #stage { grid-template-columns: var(--side-w) 1fr; }
  }
  @media (max-width: 700px) {
    :root { --gutter: 16px; }
  }
</style>
