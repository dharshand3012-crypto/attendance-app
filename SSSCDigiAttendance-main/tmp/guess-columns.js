const { createClient } = require('@supabase/supabase-js');
require('dotenv').config();

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
const supabase = createClient(supabaseUrl, supabaseKey);

async function getColumns() {
  console.log('Attempting to find column names for attendance_records...');
  // A trick: query a column we know doesn't exist to see if the error message lists columns (sometimes it does in some APIs, but not Supabase)
  // Or better, just select * and hope for a row.
  
  const { data, error } = await supabase.from('attendance_records').select('*').limit(1);
  if (error) {
    console.log('Error:', error.message);
  } else if (data && data.length > 0) {
    console.log('First record:', data[0]);
    console.log('Column names:', Object.keys(data[0]));
  } else {
    console.log('Table is empty. Cannot determine columns via select *.');
    
    // Try to guess by selecting common columns
    const guesses = ['id', 'student_id', 'date', 'period', 'status', 'reg_number', 'student_reg'];
    for (const g of guesses) {
      const { error: gErr } = await supabase.from('attendance_records').select(g).limit(0);
      if (!gErr) {
        console.log(`Column '${g}' exists.`);
      } else {
        console.log(`Column '${g}' does NOT exist (or error: ${gErr.message}).`);
      }
    }
  }
}

getColumns();
