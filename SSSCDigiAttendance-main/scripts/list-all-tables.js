const { createClient } = require('@supabase/supabase-js');
require('dotenv').config();

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
const supabase = createClient(supabaseUrl, supabaseKey);

async function listAllTables() {
  // Use a query that's likely to work to discover table names
  const { data, error } = await supabase.rpc('query_tables'); // Hope RPC exists or use something similar
  
  if (error) {
    // Another attempt using a generic select if we have rights
    const { data: qData, error: qErr } = await supabase.from('pg_tables').select('tablename').eq('schemaname', 'public');
    if (qErr) {
       console.log('Error reading tables:', qErr.message);
    } else {
       console.log('Tables in public schema:', qData.map(t => t.tablename));
    }
  } else {
    console.log('Tables found:', data);
  }
}

listAllTables();
