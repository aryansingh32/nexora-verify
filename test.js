const { createClient } = require('@supabase/supabase-js');
const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SECRET_KEY;
if (typeof globalThis !== 'undefined') {
  globalThis.WebSocket = require('ws');
}
const supabase = createClient(supabaseUrl, supabaseKey);
