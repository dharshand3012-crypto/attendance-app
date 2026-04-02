const { createClient } = require('@supabase/supabase-js');
require('dotenv').config();

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
const supabase = createClient(supabaseUrl, supabaseKey);

async function checkStudents() {
  const { data, error } = await supabase
    .from('students')
    .select('*');
    
  if (error) {
    console.log('Error:', error.message);
  } else {
    console.log('Rows in students:', data.length);
    console.log(data);
  }
}

checkStudents();
