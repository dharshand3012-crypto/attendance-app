const { createClient } = require('@supabase/supabase-js');
require('dotenv').config();

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
const supabase = createClient(supabaseUrl, supabaseKey);

async function checkTeachers() {
  const { data, error } = await supabase
    .from('master_timetable')
    .select('*')
    .limit(10);
    
  if (error) {
    console.log('Error:', error.message);
  } else {
    console.log('Rows in master_timetable:', data.length);
    if (data.length > 0) {
      console.log('Sample row:', JSON.stringify(data[0], null, 2));
    }
  }
}

checkTeachers();
