const { createClient } = require('@supabase/supabase-js');
require('dotenv').config();

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
const supabase = createClient(supabaseUrl, supabaseKey);

async function checkAll() {
  const tables = ['students', 'teachers', 'master_timetable', 'timetable', 'admins', 'attendance_records'];
  for (const t of tables) {
    const { data, count, error } = await supabase.from(t).select('*', { count: 'exact', head: true });
    if (error) {
      console.log(`Table '${t}': ERROR - ${error.message} (${error.code})`);
    } else {
      console.log(`Table '${t}': ${count} rows`);
    }
  }
}

checkAll();
