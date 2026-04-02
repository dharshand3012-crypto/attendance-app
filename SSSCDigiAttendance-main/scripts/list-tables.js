const { createClient } = require('@supabase/supabase-js');
require('dotenv').config();

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
const supabase = createClient(supabaseUrl, supabaseKey);

async function listTables() {
  const { data, error } = await supabase.rpc('get_tables'); // Hope this works or use something else
  if (error) {
    console.error('Error listing tables via RPC:', error);
    
    // Fallback: list from standard tables if we have admin perms, otherwise try common ones
    const commonTables = ['students', 'teachers', 'master_timetable', 'timetable', 'admins', 'attendance_records'];
    for (const table of commonTables) {
      const { data, count, error: tErr } = await supabase
        .from(table)
        .select('*', { count: 'exact', head: true });
        
      if (!tErr) {
        console.log(`Table '${table}' exists and has ${count} rows.`);
      } else {
        console.log(`Table '${table}' error: ${tErr.message}`);
      }
    }
  } else {
    console.log('Tables from RPC:', data);
  }
}

listTables();
