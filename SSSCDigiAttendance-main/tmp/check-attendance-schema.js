const { createClient } = require('@supabase/supabase-js');
require('dotenv').config();

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
const supabase = createClient(supabaseUrl, supabaseKey);

async function checkAttendanceRecords() {
  console.log('Fetching first record from attendance_records...');
  const { data, error } = await supabase
    .from('attendance_records')
    .select('*')
    .limit(1);

  if (error) {
    console.error('Error fetching data:', error.message);
    return;
  }

  if (data && data.length > 0) {
    console.log('Columns found:', Object.keys(data[0]));
    console.log('Data sample:', data[0]);
  } else {
    console.log('No data in attendance_records.');
  }
}

checkAttendanceRecords();
