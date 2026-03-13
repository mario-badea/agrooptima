<script lang="ts">
  import "../../app.css";
  import Navbar from "$lib/components/Navbar.svelte";
  import Sidebar from "$lib/components/Sidebar.svelte";
  import AddFieldWizard from "$lib/components/AddFieldWizard.svelte";
  import FieldItem from "$lib/components/FieldItem.svelte";
  import type { Field, CreateFieldPayload } from "$lib/types";

  const API_BASE = "http://localhost:3000";
  let USERNAME = "guest";
  if (typeof window !== "undefined") {
    USERNAME = window.sessionStorage.getItem("username") || "guest";
  }
  let showWizard = false;
  let fields: Field[] = [];
  let loading = false;
  let errorMsg: string | null = null;

  async function fetchFields() {
    loading = true;
    errorMsg = null;
    try {
      const res = await fetch(`${API_BASE}/api/users/${USERNAME}/fields`);
      if (!res.ok) throw new Error("Failed to fetch fields");
      fields = await res.json();
    } catch {
      errorMsg = "Could not load fields.";
      fields = [];
    } finally {
      loading = false;
    }
  }

  async function handleCreate(e: CustomEvent<CreateFieldPayload>) {
    const payload = e.detail;
    try {
      const res = await fetch(`${API_BASE}/api/users/${USERNAME}/fields`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
      if (!res.ok) {
        alert("Failed to save field.");
        return;
      }
      await fetchFields();
    } catch {
      alert("Network error saving field.");
    } finally {
      showWizard = false;
    }
  }

  async function removeField(id: string) {
    if (!confirm("Remove this field?")) return;
    try {
      const res = await fetch(`${API_BASE}/api/users/${USERNAME}/fields/${id}`, {
        method: "DELETE"
      });
      if (!res.ok && res.status !== 204) {
        alert("Failed to delete field.");
        return;
      }
      await fetchFields();
    } catch {
      alert("Network error deleting field.");
    }
  }

  import { onMount } from "svelte";
  onMount(fetchFields);
</script>

<div id="app">
  <Navbar />
  <div id="stage">
    <div id="sidebar-wrapper"><Sidebar /></div>

    <main id="content">
      <div class="section head">
        <h2>Fields</h2>
        <button class="add" on:click={() => (showWizard = true)}>+ Add Field</button>
      </div>

      <div class="section">
        {#if loading}
          <div class="empty">Loading…</div>
        {:else if errorMsg}
          <div class="empty">{errorMsg}</div>
        {:else if fields.length === 0}
          <div class="empty">No fields yet. Click “Add Field”.</div>
        {:else}
          <div class="grid">
            {#each fields as f (f.id)}
              <FieldItem
                field={f}
                on:remove={() => removeField(f.id)}
              />
            {/each}
          </div>
        {/if}
      </div>
    </main>
  </div>
</div>

<AddFieldWizard
  bind:open={showWizard}
  on:create={handleCreate}
/>


<style>
  :root {
    --nav-h:56px; --side-w:300px; --gutter:24px;
    --panel:#fff; --border:#e5e5e5; --bg:#f6f8f6;
  }
  #app { height:100vh; display:flex; flex-direction:column; background:var(--bg); }
  #stage { display:grid; grid-template-columns: var(--side-w) 1fr;
           grid-template-rows: calc(100vh - var(--nav-h));
           height: calc(100vh - var(--nav-h)); }
  #sidebar-wrapper { position:sticky; top:0; height:calc(100vh - var(--nav-h));
                     border-right:1px solid var(--border); overflow:hidden; }
  #content { padding:var(--gutter); overflow:auto; display:grid;
             gap:var(--gutter); align-content:start; box-sizing:border-box; }
  .section { background:var(--panel); border:1px solid var(--border);
             border-radius:14px; padding:16px;
             box-shadow:0 6px 16px rgba(0,0,0,0.06); }
  .section.head { display:flex; align-items:center; justify-content:space-between; }
  .add { padding:10px 12px; border-radius:10px; border:1px solid var(--border);
         background:#2f6b2f; color:#fff; cursor:pointer; }
  .empty { color:#6f6f6f; }
  .grid { display:grid; grid-template-columns: 1fr; gap:16px; }
</style>
