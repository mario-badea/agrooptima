<script>
  import "../app.css";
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

  let kpiTotalFields = 0;
  let kpiTotalAreaHa = 0;
  let kpiWaterSpend = 0;
  let kpiFertSpend = 0;

  let perField = [];

  let etcCanvas = null;
  let waterPctCanvas = null;
  let roETC, roWPC;
  let isClient = false;

  let notes = "";

  const FX_BASE = { EUR: 1.0, USD: 1.1, RON: 5.0 };
  function fx(amount, from = "EUR", to = "EUR") {
    const bFrom = FX_BASE[from] ?? 1;
    const bTo   = FX_BASE[to] ?? 1;
    return amount * (bTo / bFrom);
  }

  function niceDate(iso) { try { return new Date(iso).toLocaleDateString(); } catch { return iso; } }
  function harvestDateISO(f) {
    const planted = f.planted_at || f.created_at;
    const base = new Date(planted);
    const days = Number(f.crop_cycle_days ?? (f.crop === "corn" ? 120 : f.crop === "wheat" ? 110 : 115));
    return new Date(base.getTime() + days * 86400000).toISOString();
  }
  function daysTo(iso) { return Math.max(Math.ceil((new Date(iso).getTime() - Date.now()) / 86400000), 0); }

  async function fetchFields() {
    loading = true; errorMsg = null;
    try {
      const r = await fetch(`${API_BASE}/api/users/${USERNAME}/fields`);
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      fields = await r.json();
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

  async function decorate() {
    if (!isClient || !fields.length) return;

    const rows = await Promise.all(fields.map(async (f) => {
      const wx = await fetchOpenMeteoWeather(f.location.lat, f.location.lon);
      const res = await fetch(`${API_BASE}/api/users/${USERNAME}/fields/${f.id}/water_estimate`, {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(wx)
      });
      let etc_mm = 0, water_pct = 100, water_m3_per_day = 0, water_cost = 0;
      if (res.ok) {
        const d = await res.json();
        etc_mm = Number(d?.etc_today_mm ?? 0);
        water_pct = Math.max(0, Math.min(100, Number(d?.water_pct ?? 100)));
        const m3 = (etc_mm / 1000) * Number(f.area_m2 ?? 0);
        const price = Number(f.water?.price_per_m3 ?? 0);
        water_m3_per_day = m3;
        water_cost = +fx(m3 * price, (f.water_currency || f.water?.currency || "EUR"), selectedCurrency).toFixed(2);
      }
      const fert_cost_raw = Number(f.fert_cost_per_day ?? 0);
      const fert_cost = +fx(fert_cost_raw, (f.fert_currency || f.fertilizer?.currency || "EUR"), selectedCurrency).toFixed(2);
      const hISO = harvestDateISO(f);
      return {
        id: f.id, name: f.name, etc_mm, water_pct,
        water_m3_per_day, water_cost,
        fert_cost,
        area_m2: f.area_m2,
        harvestISO: hISO,
        daysLeft: daysTo(hISO),
      };
    }));

    const byId = new Map(rows.map(r => [r.id, r]));
    perField = fields.map(f => byId.get(f.id)).filter(Boolean);

    computeKPIs();
    requestAnimationFrame(redrawCharts);
  }

  function computeKPIs() {
    kpiTotalFields = perField.length;
    kpiTotalAreaHa = +(fields.reduce((s, f) => s + (Number(f.area_m2 ?? 0) / 10000), 0).toFixed(2));
    kpiWaterSpend  = +(perField.reduce((s, r) => s + (r.water_cost || 0), 0).toFixed(2));
    kpiFertSpend   = +(perField.reduce((s, r) => s + (r.fert_cost  || 0), 0).toFixed(2));
  }

  function drawBars(canvas, labels, data, title, color = "#3a7") {
    if (!isClient || !canvas) return;
    const ctx = canvas.getContext("2d"); if (!ctx) return;

    const rect = canvas.getBoundingClientRect();
    const DPR  = (typeof window !== "undefined" ? window.devicePixelRatio : 1) || 1;
    const cssW = Math.max(1, Math.floor(rect.width));
    const cssH = Math.max(1, Math.floor(rect.height || 280));

    canvas.width = Math.floor(cssW * DPR);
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

      const lab = String(labels[i] ?? "");
      const short = lab.length > 14 ? lab.slice(0, 13) + "…" : lab;
      ctx.textAlign = "center"; ctx.textBaseline = "top"; ctx.fillStyle = "#000";
      ctx.fillText(short, x + innerW / 2, pad.top + ch + 6);
    }

    ctx.textAlign = "right"; ctx.textBaseline = "alphabetic";
  }

  function redrawCharts() {
    const labels = perField.map(p => p.name);
    const etc = perField.map(p => +(p.etc_mm ?? 0));
    const wpc = perField.map(p => +(p.water_pct ?? 0));
    drawBars(etcCanvas, labels, etc, "ET (mm/day)", "#37a");
    drawBars(waterPctCanvas, labels, wpc, "Water level (%)", "#7a3");
  }

  async function refreshAll() {
    await fetchFields();
    await decorate();
  }

  async function onCurrencyChange() {
    await decorate();
  }

  function loadNotes() {
    try { notes = localStorage.getItem("ao_notes") || ""; } catch {}
  }
  function saveNotes() {
    try { localStorage.setItem("ao_notes", notes || ""); } catch {}
  }

  onMount(async () => {
    isClient = true;
    loadNotes();
    await refreshAll();

    requestAnimationFrame(redrawCharts);

    if (typeof ResizeObserver !== "undefined") {
      roETC = new ResizeObserver(redrawCharts);
      roWPC = new ResizeObserver(redrawCharts);
      if (etcCanvas) roETC.observe(etcCanvas);
      if (waterPctCanvas) roWPC.observe(waterPctCanvas);
    }
    if (typeof window !== "undefined") window.addEventListener("resize", redrawCharts);
  });

  onDestroy(() => {
    if (roETC) roETC.disconnect();
    if (roWPC) roWPC.disconnect();
    if (typeof window !== "undefined") window.removeEventListener("resize", redrawCharts);
  });

  $: upcomingHarvest = perField
    .slice()
    .sort((a,b) => a.daysLeft - b.daysLeft)
    .slice(0, 6);

  $: irrigateToday = perField
    .filter(p => Number(p.water_pct) <= 40)
    .sort((a,b) => a.water_pct - b.water_pct)
    .slice(0, 6);

  $: topThirsty = perField.slice().sort((a,b) => a.water_pct - b.water_pct)[0];
  $: topCostWater = perField.slice().sort((a,b) => (b.water_cost||0) - (a.water_cost||0))[0];
  $: topCostFert  = perField.slice().sort((a,b) => (b.fert_cost||0)  - (a.fert_cost||0))[0];
</script>

<div id="app">
  <Navbar />

  <div id="stage">
    <div id="sidebar-wrapper">
      <Sidebar />
    </div>

    <main id="content">
      <!-- Overview -->
      <div class="section">
        <h2 style="margin-bottom: 10px;">Overview</h2>
        {#if loading}
          <div class="empty">Loading…</div>
        {:else if errorMsg}
          <div class="empty">{errorMsg}</div>
        {:else}
          <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:16px;align-items:stretch;">
            <div style="border:1px solid var(--border);border-radius:12px;padding:12px;">
              <div style="opacity:.7;">Fields</div>
              <div style="font-size:1.4rem;font-weight:700;">{kpiTotalFields}</div>
            </div>
            <div style="border:1px solid var(--border);border-radius:12px;padding:12px;">
              <div style="opacity:.7;">Total area (ha)</div>
              <div style="font-size:1.4rem;font-weight:700;">{kpiTotalAreaHa}</div>
            </div>
            <div style="border:1px solid var(--border);border-radius:12px;padding:12px;">
              <div style="opacity:.7;">Water spend today ({selectedCurrency})</div>
              <div style="font-size:1.4rem;font-weight:700;">{kpiWaterSpend.toFixed(2)}</div>
            </div>
            <div style="border:1px solid var(--border);border-radius:12px;padding:12px;">
              <div style="opacity:.7;">Fertilizer spend today ({selectedCurrency})</div>
              <div style="font-size:1.4rem;font-weight:700;">{kpiFertSpend.toFixed(2)}</div>
            </div>
          </div>

          <div style="margin-top:12px;display:flex;align-items:center;gap:12px;">
            <!-- svelte-ignore a11y_label_has_associated_control -->
            <label style="font-weight:600;">Currency</label>
            <div style="position:relative;display:inline-block;">
              <select bind:value={selectedCurrency} on:change={onCurrencyChange}
                      aria-label="Currency"
                      style="appearance:none;padding:8px 36px 8px 12px;border-radius:10px;border:1px solid var(--border);background:#fff;font-size:14px;outline:none;">
                <option value="EUR">EUR</option>
                <option value="USD">USD</option>
                <option value="RON">RON</option>
              </select>
              <span style="position:absolute;right:10px;top:50%;transform:translateY(-50%);opacity:.6;pointer-events:none;">▾</span>
            </div>
            <button on:click={refreshAll} style="margin-left:auto;padding:8px 12px;border:1px solid var(--border);border-radius:10px;background:#fff;">Refresh</button>
          </div>
        {/if}
      </div>

      <!-- Graphs -->
      <div class="section">
        <h2>Graphs</h2>
        <div style="display:grid;grid-template-columns:1fr;gap:16px;">
          <div>
            <h3 style="margin:8px 0 6px 0;">ET by field</h3>
            <canvas bind:this={etcCanvas} style="width:100%;height:300px;"></canvas>
          </div>
          <div>
            <h3 style="margin:8px 0 6px 0;">Water level by field</h3>
            <canvas bind:this={waterPctCanvas} style="width:100%;height:300px;"></canvas>
          </div>
        </div>
      </div>

      <!-- Schedules -->
      <div class="section">
        <h2>Schedules</h2>
        {#if !perField.length}
          <div class="empty">No fields yet.</div>
        {:else}
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:16px;">
            <div style="border:1px solid var(--border);border-radius:12px;padding:12px;">
              <h3 style="margin:0 0 8px 0;">Expected harvest</h3>
              {#each upcomingHarvest as r (r.id)}
                <div style="display:flex;justify-content:space-between;padding:6px 0;border-bottom:1px dashed var(--border);">
                  <div><b>{r.name}</b></div>
                  <div>{niceDate(r.harvestISO)} • {r.daysLeft}d</div>
                </div>
              {/each}
              {#if upcomingHarvest.length === 0}
                <div class="empty">No upcoming harvests.</div>
              {/if}
            </div>

            <div style="border:1px solid var(--border);border-radius:12px;padding:12px;">
              <h3 style="margin:0 0 8px 0;">Irrigate today (≤40%)</h3>
              {#each irrigateToday as r (r.id)}
                <div style="display:flex;justify-content:space-between;padding:6px 0;border-bottom:1px dashed var(--border);">
                  <div><b>{r.name}</b></div>
                  <div>{r.water_pct}%</div>
                </div>
              {/each}
              {#if irrigateToday.length === 0}
                <div class="empty">All fields are healthy.</div>
              {/if}
            </div>
          </div>
        {/if}
      </div>
    </main>

    <aside id="right-panel">
      <div class="rp-section">
        <h3>Insights</h3>
        {#if !perField.length}
          <div class="empty">No data yet.</div>
        {:else}
          <ul style="margin:8px 0 0 18px;line-height:1.5;">
            {#if topThirsty}
              <li><b>{topThirsty.name}</b> is driest at <b>{topThirsty.water_pct}%</b>.</li>
            {/if}
            {#if topCostWater}
              <li>Highest water spend today: <b>{topCostWater.name}</b> ~ <b>{topCostWater.water_cost.toFixed(2)} {selectedCurrency}</b>.</li>
            {/if}
            {#if topCostFert}
              <li>Highest fertilizer spend today: <b>{topCostFert.name}</b> ~ <b>{topCostFert.fert_cost.toFixed(2)} {selectedCurrency}</b>.</li>
            {/if}
            {#if upcomingHarvest[0]}
              <li>Nearest harvest: <b>{upcomingHarvest[0].name}</b> on <b>{niceDate(upcomingHarvest[0].harvestISO)}</b> ({upcomingHarvest[0].daysLeft} days).</li>
            {/if}
          </ul>
        {/if}
      </div>

      <div class="rp-section">
        <h3>Notes</h3>
        <textarea bind:value={notes} on:input={saveNotes}
                  placeholder="Jot down reminders…"
                  style="width:100%;min-height:160px;box-sizing:border-box;border:1px solid var(--border);border-radius:10px;padding:10px;resize:vertical;"></textarea>
      </div>
    </aside>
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

  #app {
    height: 100vh;
    display: flex;
    flex-direction: column;
    background: var(--bg);
  }

  #stage {
    display: grid;
    grid-template-columns: var(--side-w) 1fr var(--right-w);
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

  #right-panel {
    background: var(--panel);
    border-left: 1px solid var(--border);
    padding: 16px;
    box-sizing: border-box;
    overflow: auto;
    box-shadow: -6px 0 18px rgba(0,0,0,0.08);
    display: grid;
    gap: 16px;
    align-content: start;
  }

  .rp-section {
    background: var(--panel);
    border: 1px solid var(--border);
    border-radius: 12px;
    padding: 12px;
    box-shadow: 0 4px 12px rgba(0,0,0,0.05);
  }
  .rp-section h3 { margin: 0; font-size: 1.05rem; }

  @media (max-width: 1100px) {
    #stage { grid-template-columns: var(--side-w) 1fr; }
    #right-panel { display: none; }
  }

  @media (max-width: 700px) {
    :root { --gutter: 16px; }
  }
</style>
