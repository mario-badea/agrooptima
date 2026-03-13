<script lang="ts">
  import type { Field } from "$lib/types";
  import { Droplets, MapPin, Sprout, Wheat } from "lucide-svelte";

  export let field: Field;
  export let mmPerDay: number = 5; // irrigation need (mm/day)

  const clamp = (n: number, a: number, b: number) => Math.max(a, Math.min(b, n));

  // m³/day = area_m2 * (mmPerDay / 1000)
  $: waterM3PerDay = +(field.area_m2 * (mmPerDay / 1000)).toFixed(2);

  // --- use server-computed water %, fallback to 100 if missing ---
  $: percent =
    typeof field?.water_pct === "number"
      ? clamp(field.water_pct, 0, 100)
      : 100;

  function fmtArea(f: Field) {
    const { value, unit } = f.area_input;
    const m2 = Math.round(f.area_m2);
    return `${value} ${unit} (${m2.toLocaleString()} m²)`;
  }

  // (optional) expose server extras if you want to show them in the template
  $: etcToday = field?.etc_today_mm ?? null;
  $: rainToday = field?.rain_today_mm ?? null;
  $: irrigMM = field?.irrigation_mm ?? null;
  $: irrigM3 = field?.irrigation_m3 ?? null;
</script>


<div class="card">
  <div class="head">
    <div class="title">
      <Droplets size={18} stroke-width={2.25} class="icon water" />
      <h3>{field.name}</h3>
    </div>
    <div class="meta">
      <span class="tag crop">
        {#if field.crop === "corn"}
          <Sprout size={16} stroke-width={2} class="icon" />
        {:else if field.crop === "wheat"}
          <Wheat size={16} stroke-width={2} class="icon" />
        {/if}
        {field.crop}
      </span>
      <span class="tag priority">Priority: {field.priority}</span>
    </div>
  </div>

  <div class="body">
    <div class="row">
      <strong>Area:</strong> {fmtArea(field)}
    </div>

    <div class="row location">
      <MapPin size={16} stroke-width={2} class="icon pin" />
      {#if field.location.label}
        <span>{field.location.label}</span>
        <span class="muted">({field.location.lat}, {field.location.lon})</span>
      {:else}
        <span>{field.location.lat}, {field.location.lon}</span>
      {/if}
    </div>

    <div class="row barrow">
      <div class="bar">
        <div class="fill" style={`width:${percent}%`}></div>
      </div>
      <div class="pct">{percent}%</div>
    </div>

    <div class="row usage">
      <span class="label">Water usage</span>
      <span class="value">{waterM3PerDay} m³/day</span>
      <span class="hint">({mmPerDay} mm/day)</span>
    </div>
  </div>
</div>

<style>
  .card {
    border: 1px solid #dbe7ff;
    border-radius: 10px;
    padding: 8px 12px; /* slim like your FieldItem */
    background: #fff;
    transition: transform 0.15s ease, box-shadow 0.15s ease;
    font-size: 15px;
    box-shadow: 0 4px 12px rgba(31,111,235,0.06);
  }
  .card:hover {
    transform: translateY(-2px);
    box-shadow: 0 6px 16px rgba(31,111,235,0.12);
  }

  .head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    margin-bottom: 6px;
  }
  .title {
    display: flex;
    align-items: center;
    gap: 6px;
  }
  h3 {
    font-size: 17px;
    margin: 0;
    font-weight: 600;
  }

  .meta {
    display: flex;
    gap: 6px;
    flex-wrap: wrap;
  }
  .tag {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    background: #f2f7f2;
    border: 1px solid #cde5cd;
    color: #246624;
    padding: 3px 8px;
    border-radius: 999px;
    font-size: 13px;
    font-weight: 500;
    line-height: 1.2;
  }
  .tag.priority {
    background: #eef3ff;
    border-color: #cfe0ff;
    color: #0e4fb9;
  }

  .body {
    display: grid;
    gap: 6px;
    color: #333;
    margin-bottom: 4px;
    font-size: 15px;
  }
  .row strong { margin-right: 4px; font-weight: 600; }
  .muted { color: #6f7f90; }

  .barrow { gap: 10px; }
  .bar {
    position: relative;
    flex: 1 1 auto;
    height: 10px;
    border-radius: 999px;
    background: linear-gradient(180deg, #e7f0ff 0%, #d6e7ff 100%);
    border: 1px solid #c8dcff;
    overflow: hidden;
  }
  .fill {
    position: absolute; left: 0; top: 0; bottom: 0;
    background: linear-gradient(90deg, #1f6feb 0%, #5aa0ff 100%);
    border-right: 1px solid rgba(255,255,255,0.7);
  }
  .pct {
    min-width: 48px;
    text-align: right;
    font-weight: 700;
    color: #0e4fb9;
  }

  .usage {
    display: flex;
    align-items: baseline;
    gap: 8px;
    border: 1px dashed #cfe0ff;
    border-radius: 8px;
    padding: 6px 8px;
    background: #f6faff;
  }
  .usage .label { color: #123a77; font-weight: 600; }
  .usage .value { font-weight: 800; color: #0e4fb9; }
  .usage .hint  { color: #6b8bbd; font-size: 12px; }
</style>
