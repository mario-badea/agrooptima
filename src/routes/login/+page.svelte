<script>
  import AuthForm from "$lib/components/AuthForm.svelte";
  import { goto } from "$app/navigation";
  function onSuccess() { goto("/"); }
</script>

<div style="display:grid;place-items:center;min-height:calc(100vh - var(--nav-h,56px));padding:16px;">
  <AuthForm mode="login" on:success={onSuccess} />
  <div style="margin-top:8px;opacity:.75;">
    No account? <a href="/register">Create one</a>
  </div>
</div>
