if (!window.supabase) {
    throw new Error("Supabase library failed to load.");
}

const SUPABASE_URL = "https://mdsgytmbwvtsrdopjagr.supabase.co";
const SUPABASE_KEY = "sb_publishable_ScuQWcweTDBYfdbbQfqUxQ_VI1pZsZQ";

window.supabaseClient = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_KEY
);