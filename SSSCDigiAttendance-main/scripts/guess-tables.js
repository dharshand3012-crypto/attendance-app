const { createClient } = require('@supabase/supabase-js');
require('dotenv').config();

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
const supabase = createClient(supabaseUrl, supabaseKey);

async function checkTeachers() {
  const commonNames = ['Teachers', 'Teacher', 'master_timetable', 'master-timetable', 'timetable', 'Sheet1', 'results'];
  for (const name of commonNames) {
    try {
      const { data, count, error } = await supabase.from(name).select('*', { count: 'exact', head: true });
      if (!error) {
        console.log(`Table '${name}' exists and has ${count} rows.`);
      } else {
        // console.log(`Table '${name}' error: ${error.message}`);
      }
    } catch(e) {}
  }
}

checkTeachers();
