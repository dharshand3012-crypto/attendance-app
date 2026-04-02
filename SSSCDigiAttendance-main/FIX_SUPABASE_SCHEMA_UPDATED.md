# Fixing Supabase Schema - Missing Table and Column Types

The previous script failed because the `teacher_submissions` table does not exist in your database.
Run this updated SQL in your **Supabase SQL Editor** to create the missing table and fix the column type in `attendance_records`:

### Updated SQL Snippet
```sql
-- 1. Create teacher_submissions table if it does not exist
CREATE TABLE IF NOT EXISTS teacher_submissions (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    teacher_id TEXT NOT NULL,
    section TEXT NOT NULL,
    date DATE NOT NULL,
    period INTEGER NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    -- Optional: Unique constraint to prevent duplicate submissions
    UNIQUE(teacher_id, section, date, period)
);

-- 2. Fix attendance_records student_id column type
-- If this fails because student_id is already TEXT, don't worry, it means it's fixed.
ALTER TABLE attendance_records 
ALTER COLUMN student_id TYPE TEXT;
```

### Why this is needed:
1. **`teacher_submissions`**: This table is used by your app to track when a teacher finalizes attendance for a period. Since it's missing, the app will crash when a teacher tries to submit.
2. **`student_id TYPE TEXT`**: This fixes the "invalid input syntax for type uuid" error you saw earlier by matching the integer IDs in your students table to the records table.

Once you run this, your **Export Report** and **Attendance Submission** features should both work perfectly.
