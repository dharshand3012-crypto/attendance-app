const { createClient } = require('@supabase/supabase-js');
require('dotenv').config();

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
const supabase = createClient(supabaseUrl, supabaseKey);

async function getAllColumns() {
  const { data, error } = await supabase.from('master_timetable').select('*').limit(1);
  if (error) {
    console.log('Error:', error.message);
  } else if (data && data.length > 0) {
    console.log('Real Keys in Database:', Object.keys(data[0]));
    console.log('First Record Data:', JSON.stringify(data[0], null, 2));
  }
}

getAllColumns();
