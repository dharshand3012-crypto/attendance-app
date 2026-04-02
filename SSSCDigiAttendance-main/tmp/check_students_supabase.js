const { createClient } = require('@supabase/supabase-js');

const supabaseUrl = 'https://nlcnagqmdsjdntgaxcjy.supabase.co';
const supabaseAnonKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im5sY25hZ3FtZHNqZG50Z2F4Y2p5Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzQ2Nzg4NzksImV4cCI6MjA5MDI1NDg3OX0.wFraQuuGhoOZDLjCYMNhBK7A06bJ_WeO19kF6CtmI9g';

const supabase = createClient(supabaseUrl, supabaseAnonKey);

async function checkStudent() {
  const regNumber = '267325104085';
  console.log(`Searching for student with Reg Number: ${regNumber}`);

  // Try exact match
  const { data: exact, error: exactError } = await supabase
    .from('students')
    .select('*')
    .eq('reg_number', regNumber);

  if (exactError) console.error('Exact Match Error:', exactError.message);
  else console.log('Exact Match Result:', JSON.stringify(exact, null, 2));

  // Try ILIKE to catch any hidden characters or spacing
  const { data: loose, error: looseError } = await supabase
    .from('students')
    .select('*')
    .ilike('reg_number', `%${regNumber}%`);

  if (looseError) console.error('Loose Match Error:', looseError.message);
  else console.log('Loose Match Result:', JSON.stringify(loose, null, 2));

  // Try searching by name if we know a name, but we don't.
  // Let's just list the last 10 students added.
  const { data: recent, error: recentError } = await supabase
    .from('students')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(10);

  if (recentError) console.error('Recent Students Error:', recentError.message);
  else console.log('Recent 10 Students:', JSON.stringify(recent, null, 2));
}

checkStudent();
