import { writable } from "svelte/store";

type AuthState = {
  username: string | null;
  token: string | null;
  profile_pic: string | null;
};

function createAuth() {
  const initial: AuthState = (() => {
    try {
      const raw = sessionStorage.getItem("ao_auth");
      return raw ? JSON.parse(raw) : { username: null, token: null, profile_pic: null };
    } catch { return { username: null, token: null, profile_pic: null }; }
  })();

  const { subscribe, set, update } = writable<AuthState>(initial);

  function persist(s: AuthState) {
    try { sessionStorage.setItem("ao_auth", JSON.stringify(s)); } catch {}
  }

  return {
    subscribe,
    set(v: AuthState) { persist(v); set(v); },
    login(username: string, token: string, profile_pic: string | null) {
      const s = { username, token, profile_pic };
      persist(s); set(s);
    },
    logout() {
      const s = { username: null, token: null, profile_pic: null };
      persist(s); set(s);
    }
  };
}

export const auth = createAuth();
