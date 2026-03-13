<script lang="ts">
  import { goto } from "$app/navigation";
  import { LayoutDashboard, Map, Droplets, Leaf, BarChart3, Wallet } from "lucide-svelte";

  const items = [
    { key: "fields",     label: "Fields",     Icon: Map },
    { key: "irrigation", label: "Irrigation", Icon: Droplets },
    { key: "nutrition",  label: "Nutrition",  Icon: Leaf },
    { key: "analytics",  label: "Analytics",  Icon: BarChart3 },
    { key: "finance",    label: "Finance",    Icon: Wallet }
  ];
</script>

<aside id="sidebar">
  <div id="chrome">
    <div id="brand">
      <div id="badge">AO</div>
      <div class="brand-text">
        <div class="brand-line">AgroOptima</div>
        <div class="brand-sub">Farm Console</div>
      </div>
    </div>

    <!-- New: Dashboard (root "/") -->
    <div class="section">
      <div class="section-title">Dashboard</div>
      <nav class="nav">
        <button class="nav-item" on:click={() => goto("/")}>
          <LayoutDashboard size={18} stroke-width={2} color="currentColor" />
          <span>Dashboard</span>
          <span class="chev" aria-hidden="true">›</span>
        </button>
      </nav>
    </div>

    <hr class="divider" />

    <div class="section">
      <div class="section-title">Operations</div>
      <nav class="nav">
        {#each items.slice(0,3) as it}
          <button class="nav-item" on:click={() => goto(`/${it.key}`)}>
            <it.Icon size={18} stroke-width={2} color="currentColor" />
            <span>{it.label}</span>
            <span class="chev" aria-hidden="true">›</span>
          </button>
        {/each}
      </nav>
    </div>

    <hr class="divider" />

    <div class="section">
      <div class="section-title">Insights</div>
      <nav class="nav">
        {#each items.slice(3) as it}
          <button class="nav-item" on:click={() => goto(`/${it.key}`)}>
            <it.Icon size={18} stroke-width={2} color="currentColor" />
            <span>{it.label}</span>
            <span class="chev" aria-hidden="true">›</span>
          </button>
        {/each}
      </nav>
    </div>
  </div>
</aside>

<style>
  :root {
    --nav-h: 56px;
    --w: 300px;
    --r: 16px;
    --bg: rgba(246,248,246,0.75);
    --bg-solid: #f3f5f3;
    --stroke: #e6e9e6;
    --ink: #1b1b1b;
    --muted: #6f6f6f;
    --shadow-soft: 0 12px 28px rgba(0,0,0,0.12);
  }

  #sidebar {
    position: fixed;
    top: var(--nav-h);
    left: 0;
    width: var(--w);
    height: calc(100vh - var(--nav-h));
    z-index: 41;
    padding: 10px;
    box-sizing: border-box;
  }

  #chrome {
    height: 100%;
    border-radius: calc(var(--r) + 4px);
    background: var(--bg);
    border: 1px solid var(--stroke);
    box-shadow: var(--shadow-soft);
    display: flex;
    flex-direction: column;
    gap: 14px;
    backdrop-filter: blur(14px) saturate(1.15);
    -webkit-backdrop-filter: blur(14px) saturate(1.15);
  }
  @supports not ((backdrop-filter: blur(10px))) {
    #chrome { background: var(--bg-solid); }
  }

  #brand {
    display: flex; align-items: center; gap: 12px;
    padding: 12px;
    border-bottom: 1px solid rgb(192, 192, 192);
  }
  #badge {
    width: 34px; height: 34px; border-radius: 10px;
    background: linear-gradient(135deg, #3a7a3a, #2f6b2f);
    color: #fff; display: grid; place-items: center; font-weight: 700;
  }
  .brand-line { font-weight: 700; color: var(--ink); }
  .brand-sub { font-size: 12px; color: var(--muted); }

  .section { padding: 0 10px; }
  .section-title {
    font-size: 12px; color: var(--muted);
    padding: 8px 8px 4px 8px; margin-top: 6px;
  }

  .nav { display: grid; gap: 8px; padding: 6px; }

  .nav-item {
    display: grid;
    grid-template-columns: 18px 1fr auto;
    align-items: center;
    gap: 12px;
    padding: 12px;
    border-radius: 12px;
    border: 1px solid rgba(0,0,0,0.06);
    background: rgba(255,255,255,0.75);
    color: var(--ink);
    cursor: pointer;
    transition: all 160ms ease;
  }
  .nav-item:hover {
    background: #fff;
    border-color: var(--stroke);
    transform: translateY(-1px);
    box-shadow: 0 6px 14px rgba(0,0,0,0.08);
  }

  .divider {
    border: none;
    border-top: 1px solid rgb(192, 192, 192);
    margin: 4px 0;
  }
</style>
