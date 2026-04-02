const { createClient } = require('@supabase/supabase-js');
require('dotenv').config();

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
const supabase = createClient(supabaseUrl, supabaseKey);

async function checkSchema() {
  console.log('Checking column types for students and attendance_records...');
  
  // We can't use information_schema directly via supabase-js unless we use rpc or raw query (which we can't easily)
  // But we can try to find a system table or just guess based on errors.
  
  // Let's try to query attendance_records with a UUID filter.
  // If it works (or returns empty), it's a UUID.
  // If it says "cannot compare integer and uuid", it's a type mismatch.
  
  const fakeUuid = '00000000-0000-0000-0000-000000000000';
  const { error: uuidErr } = await supabase.from('attendance_records').select('*').eq('student_id', fakeUuid).limit(1);
  if (uuidErr) {
    console.log('Query with UUID error:', uuidErr.message);
  } else {
    console.log('Query with UUID worked (or returned empty).');
  }

  const { error: intErr } = await supabase.from('attendance_records').select('*').eq('student_id', 1).limit(1);
  if (intErr) {
    console.log('Query with INT error:', intErr.message);
  } else {
    console.log('Query with INT worked.');
  }

  const { error: studentIntErr } = await supabase.from('students').select('*').eq('id', 1).limit(1);
  if (studentIntErr) {
    console.log('Students Query with INT error:', studentIntErr.message);
  } else {
    console.log('Students Query with INT worked.');
  }
}

checkSchema();
