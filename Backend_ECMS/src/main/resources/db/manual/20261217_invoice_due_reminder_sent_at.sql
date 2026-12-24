-- Add marker for one-time due-date reminder for tuition invoices.
ALTER TABLE invoices
    ADD COLUMN IF NOT EXISTS due_reminder_sent_at TIMESTAMP NULL;
