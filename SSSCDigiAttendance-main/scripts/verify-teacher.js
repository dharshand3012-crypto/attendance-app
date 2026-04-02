const { createClient } = require('@supabase/supabase-js');
require('dotenv').config();

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
const supabase = createClient(supabaseUrl, supabaseKey);

async function checkTeacher() {
  const mobile = '8903390236';
  console.log(`Checking for teacher with mobile: ${mobile}`);
  
  const { data, error } = await supabase
    .from('master_timetable')
    .select('*')
    .eq('teacher_mobile', mobile);

  if (error) {
    console.error('Error fetching teacher:', error);
    return;
  }

  if (data && data.length > 0) {
    console.log('Teacher found:');
    console.log(JSON.stringify(data, null, 2));
  } else {
    console.log('Teacher not found in master_timetable.');
    
    // Let's also check if there are ANY teachers
    const { data: allTeachers, error: allErr } = await supabase
      .from('master_timetable')
      .select('teacher_mobile, teacher_name')
      .limit(5);
      
    if (allErr) {
      console.error('Error fetching any teachers:', allErr);
    } else {
      console.log('Sample teachers in database:');
      console.log(allTeachers);
    }
  }
}

checkTeacher();
