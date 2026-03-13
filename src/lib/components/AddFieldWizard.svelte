<script lang="ts">
  import { createEventDispatcher, onMount, tick } from "svelte";
  import { Sprout, Wheat, TrendingUp, DollarSign } from "lucide-svelte";
  import type { Currency, Crop, Priority, Unit, CreateFieldPayload } from "$lib/types";

  let L: typeof import("leaflet") | null = null;
  let leafletCssLoaded = false;

  type WizardEvents = { create: CreateFieldPayload; close: void; };
  export let open = false;
  const dispatch = createEventDispatcher<WizardEvents>();

  let step = 0;

  let name = "";
  let areaUnit: Unit = "ha";
  let areaVal: string | number = "";

  let fertPrice: string | number = "";
  let waterPrice: string | number = "";
  let currency: Currency = "EUR";

  let locationLabel = "";
  let lat: number | null = null;
  let lon: number | null = null;

  let crop: Crop | null = null;
  let priority: Priority | null = null;

  let plantedDate = "";
  let soilBucketMm: string | number = "60";
  let cropCycleDays: string | number = "";

  let mapEl: HTMLDivElement | null = null;
  let map: any = null;
  let marker: any = null;
  let mapReady = false;

  const toM2 = (value: number, unit: Unit) =>
    unit === "ha" ? value * 10000 :
    unit === "ac" ? value * 4046.8564224 :
    value;

  function destroyMap() { try { if (map) { map.off(); map.remove(); } } catch {}
    map = null; marker = null; mapReady = false; }

  function close() { open = false; destroyMap(); dispatch("close"); }
  function next() { if (step < 2) step += 1; }
  function prev() { if (step > 0) step -= 1; }

  function defaultCycle(c: Crop | null): number {
    if (c === "corn") return 120;
    if (c === "wheat") return 110;
    return 115;
  }

  function createField() {
    if (!canFinish) return;

    const areaValue = Number(areaVal) || 0;
    const area_m2 = toM2(areaValue, areaUnit);

    const plantedISO =
      plantedDate && /^\d{4}-\d{2}-\d{2}$/.test(plantedDate)
        ? new Date(plantedDate + "T00:00:00Z").toISOString()
        : undefined;

    const payload: CreateFieldPayload = {
      name: name.trim(),
      area_m2,
      area_input: { value: areaValue, unit: areaUnit },
      location: { lat: lat!, lon: lon!, label: locationLabel.trim() || undefined },
      crop: crop!,
      priority: priority!,

      fertilizer: { price_per_kg: Number(fertPrice) || 0, currency },
      water:      { price_per_m3: Number(waterPrice) || 0, currency },

      planted_at: plantedISO,
      soil_bucket_mm: Number(soilBucketMm) || 60,
      crop_cycle_days: Number(cropCycleDays) || defaultCycle(crop),
    };

    dispatch("create", payload);
    reset();
    close();
  }

  function reset() {
    step = 0; name = ""; areaUnit = "ha"; areaVal = "";
    fertPrice = ""; waterPrice = ""; currency = "EUR";
    locationLabel = ""; lat = null; lon = null; crop = null; priority = null;
    plantedDate = ""; soilBucketMm = "60"; cropCycleDays = "";
  }

  $: if (!open && map) { destroyMap(); }

  $: validDetails =
      name.trim().length > 0 &&
      Number(areaVal) > 0 &&
      Number(fertPrice) >= 0 &&
      Number(waterPrice) >= 0 &&
      lat !== null && lon !== null;

  $: canNext = (step === 0 && validDetails) || (step === 1 && crop !== null) || (step === 2 && priority !== null);
  $: canFinish = step === 2 && validDetails && crop !== null && priority !== null;

  function cleanDecimalInput(e: Event, setter: (v: string) => void) {
    const el = e.currentTarget as HTMLInputElement;
    let s = el.value.replace(/[^0-9.]/g, "");
    const first = s.indexOf(".");
    if (first !== -1) s = s.slice(0, first + 1) + s.slice(first + 1).replace(/\./g, "");
    setter(s);
  }

  $: if (open) initMap();
  async function initMap() {
    if (!open) return;
    await tick();
    if (mapReady || !mapEl) return;

    if (typeof window !== "undefined") {
      if (!L) { const mod = await import("leaflet"); L = mod; }
      if (!leafletCssLoaded) {
        const link = document.createElement("link");
        link.rel = "stylesheet";
        link.href = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css";
        document.head.appendChild(link);
        leafletCssLoaded = true;
      }
    }
    if (!L) return;

    map = L.map(mapEl, { center: [46.0, 25.0], zoom: 5, zoomControl: true, attributionControl: true });
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OSM</a>'
    }).addTo(map);

    const pin = L.divIcon({ className: "ao-pin", html: '<div class="ao-dot"></div>', iconSize: [20,20], iconAnchor: [10,10] });

    function setMarker(ll: any) {
      if (!map) return;
      if (!marker) {
        marker = L.marker(ll, { icon: pin, draggable: true }).addTo(map);
        marker.on("dragend", () => {
          const p = marker!.getLatLng();
          lat = Number(p.lat.toFixed(6));
          lon = Number(p.lng.toFixed(6));
        });
      } else {
        marker.setLatLng(ll);
      }
      lat = Number(ll.lat.toFixed(6));
      lon = Number(ll.lng.toFixed(6));
    }

    map.on("click", (e: any) => setMarker(e.latlng));

    if (lat !== null && lon !== null) {
      const ll = L.latLng(lat, lon);
      setMarker(ll);
      map.setView(ll, 10);
    }

    mapReady = true;
    await tick();
    requestAnimationFrame(() => { try { map?.invalidateSize(); } catch {} });
  }
</script>


{#if open}
  <!-- svelte-ignore a11y_click_events_have_key_events -->
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <div id="backdrop" on:click|self={close}>
    <div id="modal" role="dialog" aria-modal="true" aria-labelledby="wizard-title">
      <!-- Header -->
      <div id="head">
        <h3 id="wizard-title">Add Field</h3>
        <div id="steps">
          <span class="dot {step === 0 ? 'active' : ''}" title="Details"></span>
          <span class="dot {step === 1 ? 'active' : ''}" title="Crop"></span>
          <span class="dot {step === 2 ? 'active' : ''}" title="Priority"></span>
        </div>
        <button id="x" aria-label="Close" on:click={close}>×</button>
      </div>

      <!-- Body -->
      <div id="body">
        {#if step === 0}
          <div class="panel">
            <h4 class="subtitle">Field details</h4>

            <div class="form-grid">
              <label class="row">
                <span>Name</span>
                <input placeholder="e.g. North Plot" bind:value={name} required />
              </label>

              <div class="gridArea">
                <label class="row">
                  <span>Area</span>
                  <input
                    type="text"
                    inputmode="decimal"
                    pattern="^[0-9]+(\\.[0-9]+)?$"
                    placeholder="e.g. 2.5"
                    bind:value={areaVal}
                    on:input={(e) => cleanDecimalInput(e, v => areaVal = v)}
                  />
                </label>
                <div class="unit-toggle" role="tablist" aria-label="Area units">
                  <button class:active={areaUnit === 'ha'} on:click={() => (areaUnit = 'ha')} role="tab">ha</button>
                  <button class:active={areaUnit === 'm2'} on:click={() => (areaUnit = 'm2')} role="tab">m²</button>
                  <button class:active={areaUnit === 'ac'} on:click={() => (areaUnit = 'ac')} role="tab">ac</button>
                </div>
              </div>

              <div class="row">
                <span>Pick location (click on map)</span>
                <div id="map" bind:this={mapEl} aria-label="Map to pick field location"></div>
                <div class="coords">
                  <div>Lat: <b>{lat ?? '—'}</b></div>
                  <div>Lon: <b>{lon ?? '—'}</b></div>
                </div>
              </div>

              <label class="row">
                <span>Location label (optional)</span>
                <input placeholder="e.g. Cluj-Napoca" bind:value={locationLabel} />
                <small class="hint">Only for display. Weather will use coordinates.</small>
              </label>

              <div class="grid2">
                <label class="row">
                  <span>Fertilizer price (per kg)</span>
                  <input
                    type="text"
                    inputmode="decimal"
                    pattern="^[0-9]+(\\.[0-9]+)?$"
                    placeholder="e.g. 1.20"
                    bind:value={fertPrice}
                    on:input={(e) => cleanDecimalInput(e, v => fertPrice = v)}
                  />
                </label>
                <label class="row">
                  <span>Currency</span>
                  <select bind:value={currency}>
                    <option value="EUR">EUR</option>
                    <option value="USD">USD</option>
                    <option value="RON">RON</option>
                  </select>
                </label>
              </div>

              <div class="grid2">
                <label class="row">
                  <span>Water price (per m³)</span>
                  <input
                    type="text"
                    inputmode="decimal"
                    pattern="^[0-9]+(\\.[0-9]+)?$"
                    placeholder="e.g. 0.50"
                    bind:value={waterPrice}
                    on:input={(e) => cleanDecimalInput(e, v => waterPrice = v)}
                  />
                </label>
                <label class="row">
                  <span>Planted date</span>
                  <input type="date" bind:value={plantedDate} />
                </label>
              </div>

              <fieldset class="adv">
                <legend>Advanced</legend>
                <div class="grid2">
                  <label class="row">
                    <span>Soil bucket capacity (mm)</span>
                    <input
                      type="text"
                      inputmode="decimal"
                      pattern="^[0-9]+(\\.[0-9]+)?$"
                      placeholder="60"
                      bind:value={soilBucketMm}
                      on:input={(e) => cleanDecimalInput(e, v => soilBucketMm = v)}
                    />
                    <small class="hint">Simple soil water “tank” for % calculation</small>
                  </label>
                  <label class="row">
                    <span>Crop cycle (days)</span>
                    <input
                      type="text"
                      inputmode="numeric"
                      pattern="^[0-9]+$"
                      placeholder={String(defaultCycle(crop))}
                      bind:value={cropCycleDays}
                      on:input={(e) => {
                        const el = e.currentTarget as HTMLInputElement;
                        cropCycleDays = el.value.replace(/[^0-9]/g, "");
                      }}
                    />
                    <small class="hint">Defaults: corn 120, wheat 110</small>
                  </label>
                </div>
              </fieldset>

            </div>
          </div>
        {/if}

        {#if step === 1}
          <div class="panel">
            <h4 class="subtitle">What do you want to grow?</h4>
            <div class="choices">
              <button type="button" class="choice {crop === 'corn' ? 'active' : ''}" on:click={() => (crop = 'corn')}>
                <Sprout size={28} stroke-width={2} class="icon" />
                <span class="label">Corn</span>
              </button>
              <button type="button" class="choice {crop === 'wheat' ? 'active' : ''}" on:click={() => (crop = 'wheat')}>
                <Wheat size={28} stroke-width={2} class="icon" />
                <span class="label">Wheat</span>
              </button>
            </div>
          </div>
        {/if}

        {#if step === 2}
          <div class="panel">
            <h4 class="subtitle">What should this field prioritize?</h4>
            <div class="choices">
              <button type="button" class="choice {priority === 'yield' ? 'active' : ''}" on:click={() => (priority = 'yield')}>
                <TrendingUp size={28} stroke-width={2} class="icon" />
                <span class="label">Yield</span>
              </button>
              <button type="button" class="choice {priority === 'profit' ? 'active' : ''}" on:click={() => (priority = 'profit')}>
                <DollarSign size={28} stroke-width={2} class="icon" />
                <span class="label">Profit</span>
              </button>
            </div>
          </div>
        {/if}
      </div>

      <!-- Footer -->
      <div id="foot">
        <div class="left">
          {#if step > 0}
            <button class="btn ghost" on:click={prev}>Previous</button>
          {/if}
        </div>
        <div class="right">
          {#if step < 2}
            <button class="btn solid" disabled={!canNext} on:click={next}>Next</button>
          {:else}
            <button class="btn solid" disabled={!canFinish} on:click={createField}>Create field</button>
          {/if}
        </div>
      </div>
    </div>
  </div>
{/if}

<style>
  :root{
    --green:#2f6b2f; --panel:#fff; --border:#e5e5e5; --muted:#6f6f6f;
    --shadow: 0 20px 50px rgba(0,0,0,0.25); --radius:14px; --ghost:#f6f8f6;
  }
  #backdrop{ position:fixed; inset:0; display:grid; place-items:center; background:rgba(0,0,0,0.28); z-index:100; padding:16px; box-sizing:border-box; }
  #modal{ width:min(820px, 96vw); background:var(--panel); border:1px solid var(--border); border-radius:var(--radius); box-shadow:var(--shadow); display:flex; flex-direction:column; max-height:90vh; }
  #head{ display:flex; align-items:center; gap:12px; padding:14px 16px; border-bottom:1px solid var(--border); }
  #head h3{ margin:0; font-size:1.05rem; font-weight:700; }
  #steps{ margin-left:auto; display:flex; align-items:center; gap:6px; }
  .dot{ width:8px; height:8px; border-radius:50%; background:#dcdcdc; }
  .dot.active{ background:var(--green); box-shadow:0 0 0 3px rgba(47,107,47,0.15); }
  #x{ margin-left:8px; width:32px; height:32px; border-radius:10px; border:1px solid var(--border); background:#fff; cursor:pointer; }

  #body{ padding:16px; overflow:auto; }
  .panel{ display:grid; gap:14px; }
  .subtitle{ margin:0; font-size:1rem; }

  .form-grid{ display:grid; gap:12px; }
  .row{ display:grid; gap:6px; }
  .row span{ font-size:12px; color:var(--muted); }
  .hint{ color:var(--muted); font-size:12px; }

  .grid2{ display:grid; grid-template-columns:1fr 1fr; gap:12px; }
  .gridArea{ display:grid; grid-template-columns: 1fr auto; gap:12px; align-items:end; }

  input, select{ padding:10px 12px; border:1px solid var(--border); border-radius:10px; background:#fff; outline:none; }
  input:focus, select:focus{ border-color:#cbd8cb; box-shadow:0 0 0 3px rgba(47,107,47,0.12); }

  .unit-toggle{ display:flex; background:#fff; border:1px solid var(--border); border-radius:10px; overflow:hidden; height:40px; }
  .unit-toggle button{ flex:1; border:0; background:transparent; cursor:pointer; }
  .unit-toggle button.active{ background:#eef7ee; color:#1b1b1b; }

  #map{ height: 260px; width: 100%; border:1px solid var(--border); border-radius:12px; overflow:hidden; }
  .coords{ display:flex; gap:16px; font-size:12px; color:#444; margin-top:6px; }

  .choices{ display:flex; gap:12px; flex-wrap:wrap; }
  .choice{
    flex:1 1 180px; min-width:160px; display:grid; place-items:center; gap:8px;
    padding:16px 14px; border:1px solid var(--border); border-radius:14px; background:#fff; cursor:pointer;
    transition:transform 120ms ease, box-shadow 160ms ease, border-color 160ms ease, background 160ms ease;
    color: #2f6b2f;
  }
  .choice .label{ font-weight:600; color:#1b1b1b; }
  .choice:hover{ transform:translateY(-1px); box-shadow:0 8px 18px rgba(0,0,0,0.08); }
  .choice.active{ border-color:#d7ead7; background:linear-gradient(180deg,#ffffff,#f7fbf7); box-shadow: inset 0 0 0 1px #e6f2e6, 0 8px 18px rgba(0,0,0,0.08); }

  #foot{ display:flex; align-items:center; justify-content:space-between; padding:12px 16px; border-top:1px solid var(--border); background:var(--ghost); border-bottom-left-radius:var(--radius); border-bottom-right-radius:var(--radius); }
  .btn{ padding:10px 14px; border-radius:10px; border:1px solid var(--border); cursor:pointer; }
  .btn.ghost{ background:#fff; }
  .btn.solid{ background:#2f6b2f; border-color:#2f6b2f; color:#fff; }
  .btn:disabled{ opacity:.5; cursor:not-allowed; }
</style>
