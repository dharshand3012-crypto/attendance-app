const xlsx = require('xlsx');
const path = require('path');

const filePath = path.join(__dirname, 'SSSCDigiAttendance-main/students.xlsx');
const workbook = xlsx.readFile(filePath);
const sheet = workbook.Sheets[workbook.SheetNames[0]];
const students = xlsx.utils.sheet_to_json(sheet);

console.log(JSON.stringify(students[0], null, 2));
