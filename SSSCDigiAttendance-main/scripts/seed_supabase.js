const xlsx = require('xlsx');
const path = require('path');
const { createClient } = require('@supabase/supabase-js');

// Load environment variables manually
// Since we are running outside of the app environment, we'll read the .env file
const fs = require('fs');
const envPath = path.join(__dirname, '../.env');
const envConfig = fs.readFileSync(envPath, 'utf8').split('\n');

const env = {};
envConfig.forEach(line => {
    const parts = line.split('=');
    if (parts.length === 2) {
        env[parts[0].trim()] = parts[1].trim();
    }
});

const supabaseUrl = env.EXPO_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
    console.error('❌ Error: Supabase URL or Anon Key not found in .env file!');
    process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseAnonKey);

async function seedStudents() {
    try {
        const filePath = path.join(__dirname, '../students.xlsx');
        console.log(`📂 Reading data from: ${filePath}`);
        
        const workbook = xlsx.readFile(filePath);
        const sheet = workbook.Sheets[workbook.SheetNames[0]];
        const students = xlsx.utils.sheet_to_json(sheet);

        if (students.length === 0) {
            console.log("⚠️ No students found in students.xlsx!");
            return;
        }

        console.log(`🚀 Found ${students.length} students. Syncing to Supabase...`);

        for (const s of students) {
            // Match variant Excel headers: Name, Register_Number, ID, etc.
            const regNo = (s.Register_Number || s["Register Number"] || s.ID || s.reg || "").toString().trim(); 
            if (!regNo) continue;

            const name = (s.Name || s.name || s["Student Name"] || "").trim();
            const dobRaw = (s.dob || s.DOB || s.Date_of_Birth || s["Date of Birth"] || "").toString();
            // Normalize DOB (remove dashes/slashes) to act as password
            const dob = dobRaw.replace(/\D/g, ''); 

            const payload = {
                reg_number: regNo,
                name: name,
                dept: s.Department || s.Dept || s.dept || s.DEPARTMENT || "CSE",
                year: s.Year || s.year || s.YEAR || "First Year",
                gmail: s.Mail_ID || s.mail || s["EMAIL NO"] || s.email || "",
                dob: dob,
                section: s.section || s.Section || s.SECTION || "A",
                mobile: (s.mobile || s.Mobile || s["MOBILE NO"] || "").toString().trim(),
                hostel_status: s.hostel_status || 'day_scholar'
            };

            const { data, error } = await supabase
                .from('students')
                .upsert(payload, { onConflict: 'reg_number' });

            if (error) {
                console.error(`❌ Failed to sync ${name}:`, error.message);
            } else {
                console.log(`✅ Synced to Supabase: ${name} (${regNo})`);
            }
        }
        console.log("\n✨ Supabase Seeding Completed!");
    } catch (e) {
        console.error("❌ Error during seeding:", e.message);
    } finally {
        process.exit();
    }
}

// Create the directory if it doesn't exist (though it should)
const dir = path.join(__dirname, '../scripts');
if (!fs.existsSync(dir)){
    fs.mkdirSync(dir, { recursive: true });
}

seedStudents();
