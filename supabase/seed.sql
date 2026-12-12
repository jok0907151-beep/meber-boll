-- Seed Data สำหรับ Local Dev / Staging (idempotent)
update settings set value = '"0812345678"' where key = 'promptpay_id';
update settings set value = 'false' where key = 'auto_match_enabled';

-- หมายเหตุ: สำหรับ Local/Staging หากต้องการสร้างผู้ใช้ทดสอบผ่าน SQL Editor
-- ให้สร้างผ่าน Supabase Auth UI หรือ Admin API เพื่อความปลอดภัยของรหัสผ่าน
-- จากนั้นใช้คำสั่งด้านล่างเพื่อกำหนด Role และข้อมูลตัวอย่าง:
/*
update profiles set role = 'owner', full_name = 'คุณไจ๋ไจ๋ (เจ้าของชมรม)' where id = '<OWNER_UUID>';
update profiles set role = 'finance', full_name = 'แอดมินการเงิน สมหญิง' where id = '<FINANCE_UUID>';
update profiles set role = 'coach', full_name = 'โค้ชเอก' where id = '<COACH_UUID>';
*/
