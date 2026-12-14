import { createClient } from "@supabase/supabase-js";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

const REMEMBER_FLAG_KEY = "aura_remember_session";

export function setRememberPreference(remember) {
  window.localStorage.setItem(REMEMBER_FLAG_KEY, remember ? "true" : "false");
}

export function getRememberPreference() {
  return window.localStorage.getItem(REMEMBER_FLAG_KEY) !== "false";
}

const dynamicAuthStorage = {
  getItem(key) {
    if (getRememberPreference()) {
      return window.localStorage.getItem(key);
    }
    return window.sessionStorage.getItem(key) ?? window.localStorage.getItem(key);
  },
  setItem(key, value) {
    if (getRememberPreference()) {
      window.localStorage.setItem(key, value);
    } else {
      window.sessionStorage.setItem(key, value);
    }
  },
  removeItem(key) {
    window.localStorage.removeItem(key);
    window.sessionStorage.removeItem(key);
  },
};

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    storage: dynamicAuthStorage,
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
  },
});