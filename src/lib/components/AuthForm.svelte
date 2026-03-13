<script lang="ts">
  import { auth } from "$lib/stores/auth";
  import { apiFetch } from "$lib/api";
  import { createEventDispatcher } from "svelte";

  export let mode: "login" | "register" = "login";

  const dispatch = createEventDispatcher();

  let username = "";
  let password = "";
  let loading = false;
  let errorMsg: string | null = null;
  let showPassword = false;

  async function submit() {
    errorMsg = null;
    if (!username || !password) { errorMsg = "Username and password required."; return; }
    if (mode === "register" && password.length < 8) { errorMsg = "Min 8 characters."; return; }

    loading = true;
    try {
      const body = JSON.stringify({ username, password });
      const res = await apiFetch(`/users/${mode === "register" ? "register" : "login"}`, {
        method: "POST", body
      });
      auth.login(res.username, res.token, res.profile_pic || null);
      if (typeof window !== "undefined") {
       window.sessionStorage.setItem("username", res.username);
      }
      dispatch("success", { username: res.username });
    } catch (e: any) {
      errorMsg = e?.message || "Request failed.";
    } finally {
      loading = false;
    }
  }
</script>

<div class="auth-panel">
  <h2 style="margin:0 0 8px 0;">{mode === "login" ? "Login" : "Create account"}</h2>
  <p style="margin:0 0 12px 0; opacity:.7;">
    {mode === "login" ? "Welcome back. Enter your credentials." : "Pick a username and a strong password."}
  </p>

  {#if errorMsg}
    <div class="error">{errorMsg}</div>
  {/if}

  <div class="field">
    <!-- svelte-ignore a11y_label_has_associated_control -->
    <label>Username</label>
    <input
      type="text"
      bind:value={username}
      placeholder="e.g. ion_popescu"
      autocomplete="username"
      on:keydown={(e)=> e.key==="Enter" && submit()}
    />
  </div>

  <div class="field">
    <!-- svelte-ignore a11y_label_has_associated_control -->
    <label>Password</label>
    <div class="pw-wrap">
      <input
        type={showPassword ? "text" : "password"}
        bind:value={password}
        placeholder={mode === "login" ? "Your password" : "At least 8 characters"}
        autocomplete={mode === "login" ? "current-password" : "new-password"}
        on:keydown={(e)=> e.key==="Enter" && submit()}
      />
      <button class="ghost" type="button" on:click={() => showPassword = !showPassword}>
        {showPassword ? "Hide" : "Show"}
      </button>
    </div>
  </div>

  <button class="primary" on:click={submit} disabled={loading} aria-busy={loading}>
    {loading ? "Please wait…" : (mode === "login" ? "Login" : "Create account")}
  </button>
</div>

<style>
  .auth-panel {
    background: var(--panel, #fff);
    border: 1px solid var(--border, #e5e5e5);
    border-radius: 14px;
    padding: 16px;
    box-shadow: 0 6px 16px rgba(0,0,0,0.06);
    width: min(440px, 92vw);
    margin: 24px auto;
  }
  .field { margin: 10px 0 12px 0; }
  label { display:block; font-weight:600; margin-bottom:6px; }
  input {
    width: 100%; box-sizing: border-box;
    border: 1px solid var(--border, #e5e5e5); border-radius: 10px;
    padding: 10px 12px; font-size: 14px; outline: none; background: #fff;
  }
  .pw-wrap { display:flex; gap:8px; align-items:center; }
  .pw-wrap input { flex:1; }
  .ghost {
    border: 1px solid var(--border, #e5e5e5);
    background: #fff; border-radius: 10px; padding: 8px 10px; cursor: pointer;
  }
  .primary {
    width: 100%;
    border: 1px solid var(--border, #e5e5e5);
    background: #111; color: #fff; border-radius: 10px;
    padding: 10px 12px; font-weight:700; cursor: pointer;
  }
  .error {
    background: #ffe9e9; border: 1px solid #ffc8c8;
    color: #a40000; padding: 8px 10px; border-radius: 10px; margin-bottom: 10px;
  }
</style>
