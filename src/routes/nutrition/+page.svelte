<script lang="ts">
  import "../../app.css";
  import Navbar from "$lib/components/Navbar.svelte";
  import Sidebar from "$lib/components/Sidebar.svelte";
  import FieldFertilizerItem from "$lib/components/FieldFertilizerItem.svelte";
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
    loading = true; errorMsg = null;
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

  onMount(fetchFields);
</script>

<div id="app">
  <Navbar />
  <div id="stage">
    <div id="sidebar-wrapper"><Sidebar /></div>

    <main id="content">
      <div class="section"><h2>Nutrition</h2></div>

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
              <FieldFertilizerItem field={f} kgPerHaPerDay={1} />
            {/each}
          </div>
        {/if}
      </div>
    </main>
  </div>
</div>

<style>
  :root {
    --nav-h: 56px; --side-w: 300px; --gutter: 24px;
    --bg: #f6f8f6; --panel: #ffffff; --border: #e5e5e5;
  }
  #app { height:100vh; display:flex; flex-direction:column; background:var(--bg); }
  #stage { display:grid; grid-template-columns: var(--side-w) 1fr;
           grid-template-rows: calc(100vh - var(--nav-h));
           height: calc(100vh - var(--nav-h)); }
  #sidebar-wrapper { position:sticky; top:0; height:calc(100vh - var(--nav-h));
                     border-right:1px solid var(--border); overflow:hidden; }
  #content { padding:var(--gutter); overflow:auto; box-sizing:border-box;
             display:grid; gap:var(--gutter); align-content:start; }
  .section { background:var(--panel); border:1px solid var(--border);
             border-radius:14px; padding:16px; box-shadow:0 6px 16px rgba(0,0,0,0.06); }
  .section h2 { margin:0; font-size:1.2rem; }
  .grid { display:grid; grid-template-columns: 1fr; gap: 12px; }
  .empty { color:#6f6f6f; }
  @media (max-width:700px){ :root { --gutter:16px; } }
</style>
