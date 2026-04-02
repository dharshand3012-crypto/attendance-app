const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');
const path = require('path');

const envPath = path.join(__dirname, '../.env');
const envContent = fs.readFileSync(envPath, 'utf8');
const env = {};
envContent.split('\n').forEach(line => {
  const [key, value] = line.split('=');
  if (key && value) env[key.trim()] = value.trim();
});

const supabase = createClient(env.EXPO_PUBLIC_SUPABASE_URL, env.EXPO_PUBLIC_SUPABASE_ANON_KEY);

async function checkAdmins() {
  const { data, error } = await supabase.from('admins').select('username, password');
  if (error) {
    console.error('Error fetching admins:', error.message);
  } else {
    console.log('Registered Admins:');
    console.log(JSON.stringify(data, null, 2));
  }
}

checkAdmins();
