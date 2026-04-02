const { createClient } = require('@supabase/supabase-js');
require('dotenv').config();

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
const supabase = createClient(supabaseUrl, supabaseKey);

async function checkStudentsTable() {
  console.log('Fetching columns for students table...');
  const { data, error } = await supabase.from('students').select('*').limit(1);
  if (error) {
    console.error('Error fetching data from students:', error.message);
    return;
  }
  if (data && data.length > 0) {
    console.log('Students Sample Data:', data[0]);
    console.log('Students ID Type:', typeof data[0].id);
  } else {
    console.log('No data in students table.');
  }

  console.log('\nChecking attendance_records table again...');
  const { data: attData, error: attError } = await supabase.from('attendance_records').select('*').limit(1);
  console.log('Attendance Records error:', attError ? attError.message : 'none');
}

checkStudentsTable();
