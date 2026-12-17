import { Miniflare } from 'miniflare';

const mf = new Miniflare({
  modules: true,
  scriptPath: '.output/public/_worker.js',
  compatibilityDate: '2024-04-01',
  compatibilityFlags: ['nodejs_compat', 'nodejs_compat_populate_process_env'],
  bindings: {
    SUPABASE_URL: "https://liqcjlgjilqagopwsucv.supabase.co",
    SUPABASE_SERVICE_ROLE_KEY: "sb_secret_TkojBNf-qxn3Iq9hsF3LHg_D1wgcRir",
    SUPABASE_PUBLISHABLE_KEY: "sb_publishable_Izd86I3i35uz1EWxnRkNBw_ktmFmvO5",
    SUPABASE_PROJECT_ID: "liqcjlgjilqagopwsucv",
    SUPABASE_SECRET_KEY: "sb_secret_TkojBNf-qxn3Iq9hsF3LHg_D1wgcRir",
    VITE_SUPABASE_URL: "https://liqcjlgjilqagopwsucv.supabase.co",
    VITE_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_Izd86I3i35uz1EWxnRkNBw_ktmFmvO5",
  },
  port: 8788
});

async function run() {
  try {
    const res = await mf.dispatchFetch('http://localhost:8788/');
    console.log(res.status, res.statusText);
    console.log(await res.text());
  } catch (e) {
    console.error(e);
  }
}

run();
