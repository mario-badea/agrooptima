<script lang="ts">
  import type { Field } from "$lib/types";
  import { FlaskConical, MapPin, Sprout, Wheat } from "lucide-svelte";

  export let field: Field;
  export let kgPerHaPerDay: number = 1; // fallback nutrient need (kg/ha/day)

  // prefer backend-decorated values, else calculate
  $: percent = Number.isFinite((field as any).fert_pct)
    ? Math.max(0, Math.min(100, +(field as any).fert_pct))
    : 100;

  $: fertKgPerDay = Number.isFinite((field as any).fert_kg_day)
    ? +(field as any).fert_kg_day
    : +(field.area_m2 * (kgPerHaPerDay / 10_000)).toFixed(2);

  function fmtArea(f: Field) {
    const { value, unit } = f.area_input;
    const m2 = Math.round(f.area_m2);
    return `${value} ${unit} (${m2.toLocaleString()} m²)`;
  }
</script>

<div class="card">
  <div class="head">
    <div class="title">
      <FlaskConical size={18} stroke-width={2.25} class="icon fert" />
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
    <div class="row"><strong>Area:</strong> {fmtArea(field)}</div>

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
      <span class="label">Fertilizer usage</span>
      <span class="value">{fertKgPerDay} kg/day</span>
      <span class="hint">({kgPerHaPerDay} kg/ha/day)</span>
    </div>
  </div>
</div>

<style>
  .card {
    border: 1px solid #e7d9ce;
    border-radius: 10px;
    padding: 8px 12px;
    background: #fff;
    transition: transform 0.15s ease, box-shadow 0.15s ease;
    font-size: 15px;
    box-shadow: 0 4px 12px rgba(139,94,60,0.08);
  }
  .card:hover {
    transform: translateY(-2px);
    box-shadow: 0 6px 16px rgba(139,94,60,0.16);
  }

  .head {
    display: flex; align-items: center; justify-content: space-between;
    gap: 10px; margin-bottom: 6px;
  }
  .title { display: flex; align-items: center; gap: 6px; }
  h3 { font-size: 17px; margin: 0; font-weight: 600; }

  .meta { display: flex; gap: 6px; flex-wrap: wrap; }
  .tag {
    display: inline-flex; align-items: center; gap: 4px;
    background: #f6f3ef; border: 1px solid #e4d6c8; color: #5a3d27;
    padding: 3px 8px; border-radius: 999px; font-size: 13px; font-weight: 500; line-height: 1.2;
  }
  .tag.priority {
    background: #f7efe8; border-color: #e5cdbb; color: #7a4e2f;
  }

  .body { display: grid; gap: 6px; color: #333; margin-bottom: 4px; font-size: 15px; }
  .row strong { margin-right: 4px; font-weight: 600; }
  .muted { color: #7f7268; }

  .barrow { gap: 10px; }
  .bar {
    position: relative; flex: 1 1 auto; height: 10px; border-radius: 999px;
    background: linear-gradient(180deg, #efe3d7 0%, #e5d2c2 100%);
    border: 1px solid #dcc6b4; overflow: hidden;
  }
  .fill {
    position: absolute; left: 0; top: 0; bottom: 0;
    background: linear-gradient(90deg, #8b5e3c 0%, #b4825a 100%);
    border-right: 1px solid rgba(255,255,255,0.5);
  }
  .pct { min-width: 48px; text-align: right; font-weight: 700; color: #6c4a31; }

  .usage {
    display: flex; align-items: baseline; gap: 8px;
    border: 1px dashed #e4d6c8; border-radius: 8px;
    padding: 6px 8px; background: #fbf7f3;
  }
  .usage .label { color: #5a3d27; font-weight: 600; }
  .usage .value { font-weight: 800; color: #6c4a31; }
  .usage .hint  { color: #9b7d66; font-size: 12px; }
</style>
