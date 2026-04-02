const { createClient } = require('@supabase/supabase-js');
require('dotenv').config();

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
const supabase = createClient(supabaseUrl, supabaseKey);

async function checkAllColumns() {
  const { data, error } = await supabase.from('attendance_records').select('*').limit(1);
  if (error) {
     console.log('Error fetching columns:', error.message);
  } else if (data && data.length > 0) {
     console.log('Columns:', Object.keys(data[0]));
  } else {
     console.log('No data found to determine columns.');
  }
}

checkAllColumns();
