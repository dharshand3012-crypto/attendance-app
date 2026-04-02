const { createClient } = require('@supabase/supabase-js');
require('dotenv').config();

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
const supabase = createClient(supabaseUrl, supabaseKey);

async function finalCheck() {
  const tables = ['students', 'teachers', 'master_timetable', 'timetable', 'admins', 'attendance_records', 'teacher_submissions'];
  console.log('Final Table Status Check:');
  for (const t of tables) {
    const { count, error } = await supabase.from(t).select('*', { count: 'exact', head: true });
    if (error) {
      console.log(`❌ Table '${t}': Error: ${error.message}`);
    } else {
      console.log(`✅ Table '${t}': Online (${count} rows)`);
    }
  }
}

finalCheck();
