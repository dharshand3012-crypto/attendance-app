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

async function seedAdmin() {
  const { data: existing } = await supabase.from('admins').select('id').limit(1);
  if (existing && existing.length > 0) {
    console.log('✅ Admin account already exists.');
    return;
  }

  const { data, error } = await supabase.from('admins').insert([
    { username: 'admin', password: 'password', name: 'Master Administrator' }
  ]);

  if (error) {
    console.error('❌ Error seeding admin:', error.message);
  } else {
    console.log('🎉 Admin account created successfully!');
    console.log('ID: admin');
    console.log('Password: password');
  }
}

seedAdmin();
