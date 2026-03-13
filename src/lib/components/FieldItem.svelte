<script lang="ts">
  import { createEventDispatcher } from "svelte";
  import type { Field } from "$lib/types";
  import { Sprout, Wheat, MapPin } from "lucide-svelte";

  export let field: Field;
  const dispatch = createEventDispatcher();

  function fmtArea(f: Field) {
    const { value, unit } = f.area_input;
    const m2 = Math.round(f.area_m2);
    return `${value} ${unit} (${m2.toLocaleString()} m²)`;
  }
</script>

<div class="card">
  <div class="head">
    <div class="title">
      <MapPin size={18} stroke-width={2} class="icon main" />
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
    <div class="row"><strong>Location:</strong> {field.location.lat}, {field.location.lon}</div>
    {#if field.notes}<div class="row notes">{field.notes}</div>{/if}
    {#if field.shape}<div class="row"><strong>Shape:</strong> {field.shape.type}</div>{/if}
  </div>

  <div class="actions">
    <button class="danger" on:click={() => dispatch("remove")}>✕ Remove</button>
  </div>
</div>

<style>
  .card {
    border: 1px solid #e0e0e0;
    border-radius: 10px;
    padding: 8px 12px;
    background: #fff;
    transition: transform 0.15s ease, box-shadow 0.15s ease;
    font-size: 15px;
  }
  .card:hover {
    transform: translateY(-2px);
    box-shadow: 0 4px 12px rgba(0,0,0,0.08);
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
    font-size: 17px; /* bigger name */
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
    background: #fff2f2;
    border-color: #e5baba;
    color: #8d1c1c;
  }

  .body {
    display: grid;
    gap: 6px;
    color: #333;
    margin-bottom: 10px;
    font-size: 15px; /* bump details text */
  }
  .row strong { margin-right: 4px; font-weight: 600; }
  .notes { color: #555; font-style: italic; }

  .actions {
    display: flex;
    justify-content: flex-end;
  }
  .danger {
    background: #d62828;
    color: #fff;
    border: none;
    border-radius: 8px;
    padding: 10px 16px; /* bigger, chunkier button */
    font-size: 15px;
    font-weight: 600;
    cursor: pointer;
    transition: background 0.15s ease, transform 0.1s ease;
  }
  .danger:hover {
    background: #b91d1d;
    transform: translateY(-1px);
  }
</style>
