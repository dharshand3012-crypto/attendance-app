const { createClient } = require('@supabase/supabase-js');
require('dotenv').config();

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
const supabase = createClient(supabaseUrl, supabaseKey);

async function checkAndPopulate() {
  console.log('Testing table counts...');
  const tables = ['students', 'teachers', 'master_timetable', 'timetable', 'admins', 'attendance_records'];
  for (const t of tables) {
    const { data, count, error } = await supabase.from(t).select('*', { count: 'exact', head: true });
    if (error) {
       console.log(`Table '${t}': Error: ${error.message} (Code: ${error.code})`);
    } else {
       console.log(`Table '${t}': ${count} rows found.`);
    }
  }

  // Attempt to query the master_timetable without filters for all data
  console.log('\nQuerying ANY content in master_timetable...');
  const { data: mData, error: mError } = await supabase.from('master_timetable').select('*');
  if (mError) {
    console.log('master_timetable query error:', mError.message);
  } else {
    console.log('master_timetable query result count:', mData ? mData.length : 0);
    console.log('master_timetable content:', mData);
  }
}

checkAndPopulate();
