const { createClient } = require('@supabase/supabase-js');
require('dotenv').config();

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
const supabase = createClient(supabaseUrl, supabaseKey);

async function checkTimetable() {
  console.log('Querying table "timetable"...');
  const { data, count, error } = await supabase
    .from('timetable')
    .select('*', { count: 'exact', head: true });
    
  if (error) {
    console.log('timetable error:', error.message, error.code);
  } else {
    console.log('timetable count:', count);
  }

  console.log('\nQuerying table "teachers"...');
  const { data: tData, count: tCount, error: tError } = await supabase
    .from('teachers')
    .select('*', { count: 'exact', head: true });
    
  if (tError) {
    console.log('teachers error:', tError.message, tError.code);
  } else {
    console.log('teachers count:', tCount);
  }
}

checkTimetable();
