# Fixing Attendance Export UUID Error

The application is crashing with the error `invalid input syntax for type uuid: "1"`. This occurs because the `students` table uses integer IDs (e.g., `1`, `30`), but the `attendance_records` table is configured to expect a `UUID` for the `student_id` column.

## 1. Database Schema Fix (Required)

You need to run the following SQL script in your Supabase **SQL Editor** to fix the column types. This will change the `student_id` and `teacher_id` columns from `UUID` to `TEXT` (or `BIGINT`), matching the IDs provided by your app.

### SQL Snippet for Supabase dashboard (SQL Editor)
```sql
-- Fix attendance_records table
ALTER TABLE attendance_records 
ALTER COLUMN student_id TYPE TEXT;

-- Fix teacher_submissions table (if it exists and has the same issue)
ALTER TABLE teacher_submissions 
ALTER COLUMN teacher_id TYPE TEXT;

-- Optional: Re-create foreign key if needed
-- ALTER TABLE attendance_records ADD CONSTRAINT attendance_records_student_id_fkey FOREIGN KEY (student_id) REFERENCES students(id);
```

## 2. Code Improvements

### `app/admin-export.tsx`
- Fix the alert title logic to correctly show "Export Failed" instead of "Exporting" when an error occurs. (Line 68)

### `services/database.ts`
- Enhance `getAttendanceByDateRange` to ensure it doesn't pass invalid values if the schema somehow reverts or differs.

## 3. Verification
- After running the SQL in Supabase, clicking "Export & Share CSV" should successfully query the records (even if empty) without crashing.
