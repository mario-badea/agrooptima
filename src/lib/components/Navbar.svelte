<script>
  export let title = "AgroOptima";
  export let avatarUrl = "https://via.placeholder.com/80";

  import { goto } from "$app/navigation";
  import { auth } from "$lib/stores/auth";
  import { apiFetch } from "$lib/api";

  function onRegister() { goto("/register"); }
  function onLogin() { goto("/login"); }
  function onLogout() {
    auth.logout();
    window.sessionStorage.removeItem("username");
    goto("/login");
  }

  const DEMO_USER = "demo";
  const DEMO_PASS = "demo-account";

  async function demoMode() {
    try {
      const res = await apiFetch("/users/login", {
        method: "POST",
        body: JSON.stringify({ username: DEMO_USER, password: DEMO_PASS })
      });
      auth.login(res.username, res.token, res.profile_pic || null);
      goto("/");
    } catch {
      try {
        const res = await apiFetch("/users/register", {
          method: "POST",
          body: JSON.stringify({ username: DEMO_USER, password: DEMO_PASS })
        });
        auth.login(res.username, res.token, res.profile_pic || null);
        goto("/");
      } catch {
        alert("Demo failed. Is the API running on :3000?");
      }
    }
  }

  let showProfile = false;
  let t;
  const openProfile = () => { clearTimeout(t); showProfile = true; };
  const closeProfile = () => { clearTimeout(t); t = setTimeout(() => (showProfile = false), 120); };
</script>

<nav id="navbar" on:mouseleave={closeProfile}>
  <div id="nav-inner">
    <h1 id="app-name">{title}</h1>

    <!-- svelte-ignore a11y_no_static_element_interactions -->
    <div class="cluster" on:mouseenter={openProfile}>
      <button id="avatar-btn" aria-haspopup="menu" aria-expanded={showProfile}>
        <img src={$auth.profile_pic || avatarUrl} alt="Profile"/>
      </button>
    </div>
  </div>
</nav>

{#if showProfile}
  <!-- svelte-ignore a11y_interactive_supports_focus -->
  <div id="profile-menu" role="menu" on:mouseenter={openProfile} on:mouseleave={closeProfile}>
    <div class="menu-head">
      <div class="dot" style="background: {$auth.token ? '#22a352' : '#c52222'}; box-shadow: 0 0 0 3px rgba(34,163,82,0.18);"></div>
      <div class="label">{$auth.token ? `Signed in as ${$auth.username}` : "Signed out"}</div>
    </div>

    {#if !$auth.token}
      <button class="menu-item" role="menuitem" on:click={onLogin}>
        <svg width="18" height="18" viewBox="0 0 24 24"><path d="M12 12a5 5 0 1 0-5-5 5 5 0 0 0 5 5Zm0 2c-4.418 0-8 1.79-8 4v1h16v-1c0-2.21-3.582-4-8-4Z" fill="currentColor"/></svg>
        Login
      </button>
      <button class="menu-item" role="menuitem" on:click={onRegister}>
        <svg width="18" height="18" viewBox="0 0 24 24"><path d="M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8Zm9 5h-2.07a7.963 7.963 0 0 1-1.02 2.46l1.47 1.47-1.42 1.42-1.47-1.47A7.963 7.963 0 0 1 13 18.93V21h-2v-2.07a7.963 7.963 0 0 1-2.46-1.02l-1.47 1.47-1.42-1.42 1.47-1.47A7.963 7.963 0 0 1 5.07 13H3v-2h2.07a7.963 7.963 0 0 1 1.02-2.46L4.62 7.07 6.04 5.65l1.47 1.47A7.963 7.963 0 0 1 11 5.07V3h2v2.07a7.963 7.963 0 0 1 2.46 1.02l1.47-1.47 1.42 1.42-1.47 1.47A7.963 7.963 0 0 1 18.93 11H21v2Z" fill="currentColor"/></svg>
        Register
      </button>
      <button class="menu-item" role="menuitem" on:click={demoMode}>
        <svg width="18" height="18" viewBox="0 0 24 24"><path d="M3 12h13l-4-4 1.4-1.4L20.8 14l-7.4 7.4L12 20l4-4H3z" fill="currentColor"/></svg>
        Demo mode
      </button>
    {:else}
      <button class="menu-item" role="menuitem" on:click={() => goto("/")}>
        <svg width="18" height="18" viewBox="0 0 24 24"><path d="M12 3l9 8h-3v9H6v-9H3z" fill="currentColor"/></svg>
        Dashboard
      </button>
      <button class="menu-item" role="menuitem" on:click={onLogout}>
        <svg width="18" height="18" viewBox="0 0 24 24"><path d="M16 13v-2H7V8l-5 4 5 4v-3zM20 3H10v2h10v14H10v2h10a2 2 0 0 0 2-2V5a2 2 0 0 0-2-2z" fill="currentColor"/></svg>
        Logout
      </button>
    {/if}
    <hr/>
  </div>
{/if}

<style>
  :root {
    --green: #2f6b2f;
    --surface: #ffffff;
    --surface-2: #f6f8f6;
    --text: #1b1b1b;
    --muted: #6f6f6f;
    --border: #e5e5e5;
    --shadow: 0 12px 24px rgba(0,0,0,0.12);
    --nav-h: 56px;
    --gutter-vw: 5vw;
    --radius: 12px;
  }

  #navbar {
    background: var(--green);
    color: #fff;
    height: var(--nav-h);
    display: flex;
    align-items: center;
    position: relative;
    z-index: 50;
  }

  #nav-inner {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0 var(--gutter-vw);
    width: 100%;
    box-sizing: border-box;
  }

  #app-name {
    margin: 0;
    font-size: 1.15rem;
    font-weight: 700;
    letter-spacing: .2px;
    text-align: left;
  }

  .cluster {
    display: flex;
    align-items: center;
    gap: 1.2rem;
  }

  #avatar-btn {
    width: 38px; height: 38px;
    border-radius: 50%;
    border: 2px solid rgba(255,255,255,0.95);
    overflow: hidden;
    padding: 0;
    background: #ddd;
    cursor: pointer;
  }
  #avatar-btn img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    display: block;
  }

  #profile-menu {
    position: fixed;
    top: var(--nav-h);
    right: var(--gutter-vw);
    background: var(--surface);
    color: var(--text);
    border: 1px solid var(--border);
    border-radius: var(--radius);
    min-width: 220px;
    box-shadow: var(--shadow);
    z-index: 45;
    padding: 8px;
    animation: pop 140ms ease-out;
  }

  @keyframes pop {
    from { opacity: 0; transform: translateY(-6px) scale(.98); }
    to   { opacity: 1; transform: translateY(0) scale(1); }
  }

  .menu-head {
    display: flex; align-items: center; gap: 8px;
    font-size: 12px; color: var(--muted);
    padding: 6px 8px 4px 8px;
  }
  .menu-head .dot {
    width: 8px; height: 8px; border-radius: 50%;
  }

  .menu-item {
    display: flex; align-items: center; gap: 10px;
    width: 100%; padding: 10px 10px; margin: 4px 0;
    background: var(--surface-2);
    border: 1px solid var(--border);
    border-radius: 10px;
    cursor: pointer;
    font-size: .95rem;
    transition: background 120ms ease, transform 80ms ease, border-color 120ms ease;
  }
  .menu-item:hover {
    background: #eef7ee; border-color: #d7ead7; transform: translateY(-1px);
  }

  hr {
    border: 0; border-top: 1px solid var(--border);
    margin: 8px 2px;
  }
</style>
