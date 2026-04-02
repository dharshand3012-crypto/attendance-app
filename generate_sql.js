const xlsx = require('xlsx');
const path = require('path');

const filePath = path.join(__dirname, 'SSSCDigiAttendance-main/students.xlsx');
const workbook = xlsx.readFile(filePath);
const sheet = workbook.Sheets[workbook.SheetNames[0]];
const students = xlsx.utils.sheet_to_json(sheet);

console.log('-- Students SQL Seeding');
console.log('INSERT INTO students (reg_number, name, department, year, gmail, dob, section, hostel_status)');
console.log('VALUES');

const values = students.map(s => {
    const regNo = (s.Register_Number || s["Register Number"] || s.ID || s.reg || "").toString().trim();
    if (!regNo) return null;
    const name = (s.Name || s.name || s["Student Name"] || "").trim().replace(/'/g, "''");
    const dobRaw = (s.dob || s.DOB || s.Date_of_Birth || s["Date of Birth"] || "").toString();
    const dob = dobRaw.replace(/\D/g, ''); 
    const dept = (s.Department || s.Dept || s.dept || s.DEPARTMENT || "CSE").replace(/'/g, "''");
    const year = (s.Year || s.year || s.YEAR || "First Year").replace(/'/g, "''");
    const gmail = (s.Mail_ID || s.mail || s["EMAIL NO"] || s.email || "").trim().replace(/'/g, "''");
    const section = (s.section || s.Section || s.SECTION || "A").replace(/'/g, "''");
    const hostel = s.hostel_status || 'day_scholar';

    return `('${regNo}', '${name}', '${dept}', '${year}', '${gmail}', '${dob}', '${section}', '${hostel}')`;
}).filter(v => v !== null);

console.log(values.join(',\n') + ';');
