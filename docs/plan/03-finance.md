# แผนการพัฒนา Phase 3: ระบบการเงิน บัญชี รายงาน และ Audit Log (Slice FINANCE)

**โปรเจกต์:** ระบบสมาชิกฟุตบอล คลองเรียน เอฟซี (`C:\dev\klongrian-fc`)  
**Tech Stack:** Next.js 16.5.1 (App Router, `src/proxy.ts`), React 19, Tailwind CSS v4, Supabase (Postgres + Storage + RLS + RPC), Vercel (Deploy + Cron)  
**อ้างอิงการออกแบบ:** Hybrid Design (`design-options/COMPARISON.md`) — ฝั่งแอดมินใช้โครงสร้าง **C-pro** (Sidebar + Wallet KPI Strip + Table/Detail Pane) ผสานชุดสี **A-clean** (`#16A34A` primary green, `#15803D` dark green, `#1D4ED8` secondary blue, พื้นขาว/เทาอ่อน `#F6F9F7`, ตัวอักษรเนื้อหาขั้นต่ำ `14px`)  
**สถานะก่อนเริ่ม:** Phase 1–2 เสร็จแล้ว (`0001_init.sql`, `0002_payments.sql`, ระบบสมาชิก, บัตร+QR, ชำระเงิน PromptPay + สลิป, คิวตรวจสลิปแอดมิน, รับเงินสด `record_cash`)

---

## 1. ขอบเขตงานและสถาปัตยกรรม (Scope & Architecture)

### สิ่งที่ต้องสร้างใน Slice FINANCE
1. **กระเป๋าเงิน (Wallets) & การโอนย้ายเงิน (Transfers):** จัดการกระเป๋าเงินสด/ธนาคาร ดูรายการเดินบัญชี (Ledger) และโอนเงินระหว่างกระเป๋าแบบ Atomic ผ่าน Postgres RPC
2. **รายรับ-รายจ่าย (Income / Expense) & ใบเสร็จ (Receipts):** บันทึกรายรับ/รายจ่าย เลือกหมวดหมู่ อัปโหลดรูป/PDF ใบเสร็จเข้า Supabase Storage (`receipts` bucket แบบ Private + Signed URL) และระบบยกเลิกรายการ (Void/Reverse) แทนการลบจริง
3. **หมวดหมู่ (Categories):** เพิ่ม/แก้ไข/ปิดใช้งาน (`active`) หมวดหมู่รายรับ-รายจ่าย
4. **ค้างจ่าย & บิลรายเดือนอัตโนมัติ (Overdue Invoices, Club Payables & Vercel Cron):**
   - **ลูกหนี้สมาชิกค้างชำระ (Overdue Invoices):** ติดตามบิลที่เลย `due_date`, อัปเดตสถานะ `overdue`, ยกเลิกบิล `void`
   - **เจ้าหนี้/รายจ่ายค้างจ่ายของชมรม (Club Payables):** บันทึกรายจ่ายที่ถึงกำหนดจ่ายในอนาคต (เช่น ค่าเช่าสนาม/ค่าโค้ช) และกดจ่ายออกจากกระเป๋าเงินเมื่อชำระจริง
   - **Auto Monthly Invoice (Vercel Cron):** สร้างบิลรายเดือนอัตโนมัติทุกวันที่ 1 ของเดือน พร้อมสุ่มเศษสตางค์ `unique_amount` ไม่ให้ซ้ำ
5. **ปิดยอดเงินสดประจำวัน (Daily Cash Close):** นับเงินสดจริงเทียบกับยอดระบบ คำนวณส่วนต่าง (Over/Short) และล็อกยอดรายวัน
6. **รายงานรายเดือน & Export (Monthly Reports, Excel/PDF):** สรุปรายรับ-รายจ่ายรายเดือน แยกตามหมวดหมู่ กราฟแนวโน้ม และดาวน์โหลด `.xlsx` (ExcelJS) / `.pdf` (pdfmake + ฟอนต์ภาษาไทย)
7. **Audit Log Viewer:** หน้าตรวจสอบประวัติการเปลี่ยนแปลงข้อมูลสำคัญ (`audit_logs`) พร้อมตัวกรองและแสดงผล `before`/`after` JSON diff

### จุดเชื่อมโยงกับ Slice อื่น (Cross-Slice Boundaries)
- **Migration Numbering:** ใช้ไฟล์ `supabase/migrations/0005_finance.sql` (ต่อจาก `0003_security_rls_fix.sql` และ `0004_pdpa_consent.sql` ของ `02-platform-qa.md`)
- **Admin Layout / Sidebar (`02-platform-qa.md`):** ใช้ `src/app/admin/layout.tsx` และ `AdminSidebar` ที่ `platform-qa` เป็นเจ้าของ (ไม่สร้างหรือแก้ไข `admin/layout.tsx` เอง) โดยหน้าฝั่งการเงินใช้ Route `/admin/finance`, `/admin/finance/transactions`, `/admin/finance/invoices`, `/admin/finance/payables`, `/admin/finance/cash-close`, `/admin/finance/reports`, `/admin/audit-logs` และทุกหน้า Dynamic ให้รองรับ `cacheComponents: true` ด้วย `<Suspense>` / `export const instant = false`
- **Supabase Admin Client & `vercel.json` (`02-platform-qa.md`):** ใช้ `src/lib/supabase/admin.ts` ร่วมกับ Slice อื่น และเพิ่ม Cron Entry ลงใน `vercel.json` กลาง (ร่วมกับ Slice LINE, ไม่เขียนทับไฟล์)
- **LINE Notifications (`04-line.md`):** เมื่อ Cron สร้างบิลรายเดือนใหม่ สามารถเรียก Helper/Hook แจ้งเตือนสมาชิกทาง LINE (`notifyNewInvoice` จาก Slice LINE) ใน `try/catch` เพื่อไม่ให้กระทบการสร้างบิลหากส่ง LINE ล้มเหลว

---

## 2. Dependencies และ Environment Variables

### 2.1 Packages ที่ต้องติดตั้งเพิ่มใน `package.json`
```bash
npm install exceljs pdfmake lucide-react
npm install -D @types/pdfmake
```
- `exceljs`: สร้างไฟล์ `.xlsx` บน Node.js Serverless Route โดยรองรับการจัดความกว้างคอลัมน์ ฟอร์แมตตัวเลข `#,##0.00` และภาษาไทยครบถ้วน
- `pdfmake` + ฟอนต์ `NotoSansThai` / `Sarabun` (เก็บใน `src/lib/pdf/fonts/`): สร้าง PDF ภาษาไทยบน Vercel Node.js Runtime ได้โดยไม่ต้องใช้ Headless Chrome/Puppeteer (ประหยัด Memory และ Cold Start เร็ว)
- `lucide-react`: ไอคอนมาตรฐานสำหรับ UI ฝั่ง Admin

### 2.2 Environment Variables (เพิ่มใน `.env.local` และ Vercel Project Settings)
| ตัวแปร | ใช้สำหรับ | หมายเหตุ |
|---|---|---|
| `SUPABASE_SERVICE_ROLE_KEY` | Vercel Cron (`/api/cron/monthly-invoices`) สำหรับสร้างบิลข้าม RLS | ห้ามเปิดเผยฝั่ง Client (`NEXT_PUBLIC_`) เด็ดขาด |
| `CRON_SECRET` | ตรวจสอบ Authorization Header (`Bearer <CRON_SECRET>`) จาก Vercel Cron | ตั้งค่าใน Vercel Environment Variables |

### 2.3 การตั้งค่าใน `vercel.json` (ใช้ร่วมกับ Slice อื่น โดย `02-platform-qa.md` เป็นเจ้าของไฟล์กลาง)
เพิ่ม Entry ต่อไปนี้ใน `crons` array ของ `vercel.json` (ร่วมกับ Cron ของ Slice LINE, ห้ามเขียนทับทั้งไฟล์):
```json
{
  "path": "/api/cron/monthly-invoices",
  "schedule": "0 1 1 * *"
}
```
> **หมายเหตุ:** `0 1 1 * *` (UTC) = 08:00 น. ตามเวลาประเทศไทย (`Asia/Bangkok`, UTC+7) ของวันที่ 1 ทุกเดือน

### 2.4 การตั้งค่า `next.config.ts` สำหรับฟอนต์ PDF บน Vercel
ระบุ `outputFileTracingIncludes` ใน `next.config.ts` เพื่อบังคับให้ Vercel Serverless Bundle รวมไฟล์ฟอนต์ภาษาไทย `.ttf` สำหรับ Route PDF Export:
```ts
outputFileTracingIncludes: {
  "/api/admin/finance/export/pdf": ["./src/lib/pdf/fonts/**/*"],
}
```

---

## 3. แผนงานราย Phase และ Tasks

---

### Phase 3A: Database Schema, Storage & Core RPCs
**ประมาณการรวม:** 4 ชั่วโมง

#### Task 3A.1: เขียน SQL Migration `supabase/migrations/0005_finance.sql`
- **ไฟล์ที่จะสร้าง:** `supabase/migrations/0005_finance.sql`
- **รายละเอียด Schema ที่เพิ่ม/ปรับปรุง:**
  1. **ปรับปรุง `categories`:**
     - เพิ่มคอลัมน์ `active boolean not null default true`, `sort_order int default 0`
     - เพิ่มหมวดหมู่โอนเงินภายในหรือคงไว้เฉพาะ `income`/`expense` ตาม Constraint เดิม
  2. **ปรับปรุง `wallets`:**
     - เพิ่มคอลัมน์ `active boolean not null default true`, `account_number text`, `updated_at timestamptz default now()`
  3. **ปรับปรุง `transactions`:**
     - เพิ่ม `occurred_at date not null default current_date` (วันที่เกิดรายการจริงในใบเสร็จ)
     - เพิ่ม `transfer_wallet_id int references wallets(id)` (ใช้เมื่อ `type = 'transfer'` ระบุกระเป๋าปลายทาง หรือใช้คู่รายการ `transfer_group_id uuid`)
     - เพิ่ม `status text not null default 'posted' check (status in ('posted','voided'))`
     - เพิ่ม `voided_by uuid references profiles(id)`, `voided_at timestamptz`, `void_reason text`
     - เพิ่ม Index: `idx_transactions_occurred_at`, `idx_transactions_wallet_id`, `idx_transactions_type_status`
  4. **แก้ไข Trigger `apply_tx()` และเพิ่ม `revert_tx_on_void()`:**
     - `apply_tx()` (AFTER INSERT):
       - ถ้า `new.type = 'income'`: บวก `new.amount` เข้า `new.wallet_id`
       - ถ้า `new.type = 'expense'`: ลบ `new.amount` ออกจาก `new.wallet_id`
       - ถ้า `new.type = 'transfer'`: ลบ `new.amount` ออกจาก `new.wallet_id` **และ** บวก `new.amount` เข้า `new.transfer_wallet_id` (ป้องกัน `transfer_wallet_id is null` หรือ `= wallet_id`)
     - `revert_tx_on_void()` (AFTER UPDATE OF `status`):
       - เมื่อ `old.status = 'posted'` และ `new.status = 'voided'` ให้กลับยอดเงินใน `wallets` คืนอัตโนมัติ (ป้องกันการลบแถว `DELETE` ด้วย RLS)
  5. **ปรับปรุง `invoices` (รองรับ Auto Monthly & Overdue):**
     - เพิ่ม `billing_month text` (รูปแบบ `'YYYY-MM'`, nullable สำหรับบิลที่สร้างมือ)
     - เพิ่ม `notes text`
     - เพิ่ม `unique index uq_invoices_member_month on invoices(member_id, billing_month) where billing_month is not null and status <> 'void'` (กัน Cron รันซ้ำแล้วออกบิลซ้ำเดือนเดียวกัน)
     - ปรับ Constraint/รองรับสถานะ `unpaid`, `paid`, `overdue`, `void`
  6. **สร้างตาราง `payables` (เจ้าหนี้/รายจ่ายค้างจ่ายของชมรม):**
     - `id serial primary key`
     - `vendor_name text not null` (เช่น สนามหญ้าเทียม, โค้ชสมชาย)
     - `category_id int references categories(id)`
     - `amount numeric(12,2) not null check (amount > 0)`
     - `due_date date not null`
     - `status text not null default 'unpaid' check (status in ('unpaid','paid','void'))`
     - `paid_tx_id int references transactions(id)`
     - `receipt_url text`, `note text`
     - `created_by uuid references profiles(id)`, `created_at timestamptz default now()`
  7. **สร้างตาราง `cash_closes` (ปิดยอดเงินสดประจำวัน):**
     - `id serial primary key`
     - `wallet_id int not null references wallets(id)`
     - `close_date date not null`
     - `expected_balance numeric(12,2) not null`
     - `actual_cash numeric(12,2) not null`
     - `diff numeric(12,2) generated always as (actual_cash - expected_balance) stored`
     - `note text`
     - `closed_by uuid references profiles(id)`, `closed_at timestamptz default now()`
     - `unique (wallet_id, close_date)`
  8. **Storage Bucket `receipts`:**
     - `insert into storage.buckets (id, name, public) values ('receipts', 'receipts', false) on conflict do nothing;`
     - RLS Policy บน `storage.objects`: เฉพาะ `is_staff()` เท่านั้นที่ `insert` และ `select` ใน bucket `'receipts'` ได้
  9. **RLS Policies ใหม่:**
     - เปิด RLS บน `payables`, `cash_closes` ให้เฉพาะ `is_staff()` เข้าถึงได้ (`for all using (is_staff())`)
     - ป้องกัน `DELETE` บน `transactions` (ให้ใช้ RPC `void_transaction` เท่านั้น)
  10. **Postgres RPC Functions (Atomic + Audit Log):**
      - `transfer_wallet(from_id int, to_id int, amt numeric, tx_note text, tx_date date default current_date) returns int`
      - `create_transaction(w_id int, tx_type text, cat_id int, amt numeric, tx_note text, r_url text, tx_date date default current_date) returns int`
      - `void_transaction(tx_id int, reason text) returns void`
      - `pay_payable(p_id int, w_id int, r_url text default null) returns int` (เปลี่ยนสถานะ payable เป็น `paid` + สร้าง `expense` transaction + เขียน `audit_logs`)
      - `close_daily_cash(w_id int, c_date date, actual numeric, c_note text) returns int`
      - `mark_overdue_invoices() returns int` (อัปเดต `invoices` ที่ `status = 'unpaid'` และ `due_date < current_date` เป็น `'overdue'`)
      - **แก้ไข `record_cash(inv_id int)` (`create or replace function`):** ปรับเงื่อนไขจากเดิม `where id=inv_id and status='unpaid'` ใน `0002_payments.sql` ให้เป็น `where id=inv_id and status in ('unpaid', 'overdue')` เพื่อให้บิลที่เลยกำหนดชำระแล้วสามารถรับเงินสดที่สนามได้
- **Acceptance Tests:**
  - รัน Migration บน Supabase Local/Staging ผ่านไม่มี SQL error
  - ทดสอบเรียก `transfer_wallet` ยอดกระเป๋าต้นทางลดและปลายทางเพิ่มเท่ากันพอดี, มีแถวใน `audit_logs`
  - ทดสอบ `void_transaction` ยอดกระเป๋ากลับคืนเท่าเดิม และไม่สามารถเรียก void ซ้ำรอบ 2 ได้
  - ทดสอบ `record_cash` กับบิลที่มี `status = 'overdue'` -> อนุมัติชำระเงินสดและเปลี่ยนบิลเป็น `'paid'` ได้สำเร็จ
- **ประมาณการ:** 2.5 ชั่วโมง

#### Task 3A.2: สร้าง Helper ตรวจสอบสิทธิ์ Staff และ Formatters ฝั่ง Server/Client
- **ไฟล์ที่จะสร้าง:**
  - `src/lib/auth/require-staff.ts` — ฟังก์ชัน `requireStaff()` สำหรับ Server Components / Server Actions / Route Handlers ตรวจ `auth.getUser()` + `profiles.role in ('owner', 'finance')` หากไม่ผ่านให้ redirect `/member` หรือ return `403`
  - `src/lib/format.ts` — `formatTHB(amount)`, `formatThaiDate(date)` (แสดง พ.ศ. หรือรูปแบบไทยอ่านง่าย), `toMonthKey(date)` (`YYYY-MM`)
- **Acceptance Tests:**
  - ผู้ใช้ role `member` หรือ `coach` เรียก Server Action การเงินแล้วถูกปฏิเสธ (`403` / throw error)
  - `formatTHB(1234.5)` คืนค่า `"฿1,234.50"`
- **ประมาณการ:** 1.5 ชั่วโมง

---

### Phase 3B: กระเป๋าเงิน (Wallets), หมวดหมู่ (Categories) และการโอนเงิน (Transfers)
**ประมาณการรวม:** 5 ชั่วโมง

#### Task 3B.1: หน้าภาพรวมกระเป๋าเงินและรายการเดินบัญชี (`/admin/finance`)
- **ไฟล์ที่จะสร้าง/แก้ไข:**
  - `src/app/admin/finance/page.tsx` — แสดง Wallet KPI Strip (รวมทุกกระเป๋า, เงินสด, ธนาคาร), ปุ่มลัด "บันทึกรายรับ/จ่าย", "โอนเงินระหว่างกระเป๋า", "ปิดยอดเงินสด", และตารางรายการเคลื่อนไหวล่าสุดทั้งหมด (กรองตามกระเป๋า/ประเภท/เดือน)
  - `src/app/admin/finance/wallets/[id]/page.tsx` — หน้า Statement ของกระเป๋าเงินนั้นๆ แสดงยอดเริ่มต้น ยอดเข้า-ออก และยอดคงเหลือสะสม
  - `src/app/admin/finance/actions.ts` — Server Actions: `createWallet`, `toggleWalletActive`, `transferBetweenWallets`
- **Acceptance Tests:**
  - แสดงยอดรวมของ `เงินสดชมรม` และ `บัญชีธนาคาร` ตรงกับฐานข้อมูล
  - กดเลือกกระเป๋าเงินเพื่อดู Ledger เฉพาะกระเป๋านั้นได้
- **ประมาณการ:** 2.5 ชั่วโมง

#### Task 3B.2: Modal / ฟอร์มโอนเงินระหว่างกระเป๋า (Wallet Transfer)
- **ไฟล์ที่จะสร้าง:**
  - `src/components/finance/transfer-dialog.tsx` — Client Component เลือกกระเป๋าต้นทาง, กระเป๋าปลายทาง (ห้ามซ้ำกัน), จำนวนเงิน (`> 0`), วันที่โอน, หมายเหตุ; เรียก `transferBetweenWallets` ที่ไปเรียก RPC `transfer_wallet`
- **Acceptance Tests:**
  - โอนเงิน ฿1,000 จาก `เงินสดชมรม` ไป `บัญชีธนาคาร`: ยอดเงินสดลด 1,000, ยอดธนาคารเพิ่ม 1,000, แสดงในตารางรายการเดินบัญชีทั้งสองฝั่ง
  - กรอกยอดเกินหรือเลือกกระเป๋าเดียวกัน -> แสดงข้อความ Error ภาษาไทยชัดเจน
- **ประมาณการ:** 1.5 ชั่วโมง

#### Task 3B.3: หน้าจัดการหมวดหมู่รายรับ-รายจ่าย (`/admin/finance/categories`)
- **ไฟล์ที่จะสร้าง:**
  - `src/app/admin/finance/categories/page.tsx`
  - `src/app/admin/finance/categories/actions.ts` — `upsertCategory`, `toggleCategoryActive`
- **Acceptance Tests:**
  - เพิ่มหมวดหมู่ใหม่ (เช่น รายจ่าย `"ค่าซักชุดแข่ง"`) และปิดใช้งานหมวดหมู่ที่ไม่ได้ใช้แล้ว (ยังคงแสดงในรายการย้อนหลัง แต่ไม่แสดงใน Dropdown สร้างรายการใหม่)
- **ประมาณการ:** 1 ชั่วโมง

---

### Phase 3C: รายรับ-รายจ่าย พร้อมอัปโหลดใบเสร็จ และระบบ Void
**ประมาณการรวม:** 5 ชั่วโมง

#### Task 3C.1: หน้าบันทึกรายรับ-รายจ่าย (`/admin/finance/transactions`)
- **ไฟล์ที่จะสร้าง:**
  - `src/app/admin/finance/transactions/page.tsx` — ตารางรายการ `transactions` พร้อม Filter (เดือน, ประเภท `income`/`expense`/`transfer`, กระเป๋าเงิน, หมวดหมู่, สถานะ `posted`/`voided`), ปุ่มดูรูปใบเสร็จ (Signed URL 600 วินาที), และปุ่ม Void รายการ
  - `src/components/finance/transaction-form-dialog.tsx` — ฟอร์มบันทึกรายรับ/รายจ่าย:
    1. เลือกประเภท (`รายรับ` / `รายจ่าย`) -> กรอง `categories` ที่ `active = true` ตามประเภทอัตโนมัติ
    2. เลือกกระเป๋าเงิน (`wallets`)
    3. กรอกจำนวนเงิน, วันที่เกิดรายการ (`occurred_at`), หมายเหตุ
    4. อัปโหลดใบเสร็จ (`image/*` หรือ `application/pdf`, จำกัดขนาดไม่เกิน 5MB) ไปยัง Supabase Storage bucket `receipts` ที่ path `{year}/{month}/{uuid}.{ext}`
    5. เรียก Server Action `createTransaction` -> เรียก RPC `create_transaction`
- **Acceptance Tests:**
  - บันทึกรายจ่าย `"ค่าสนาม"` ฿1,500 พร้อมแนบรูปใบเสร็จ -> ไฟล์ถูกอัปโหลดเข้า `receipts` bucket, ยอดกระเป๋าเงินลดลง ฿1,500, กดดูรูปใบเสร็จผ่าน Signed URL ได้
  - ผู้ใช้ทั่วไปที่ไม่ได้เป็น Staff ไม่สามารถเปิด Signed URL หรืออัปโหลดเข้า `receipts` ได้
- **ประมาณการ:** 3.5 ชั่วโมง

#### Task 3C.2: ระบบยกเลิกรายการ (Void Transaction)
- **ไฟล์ที่จะสร้าง/แก้ไข:**
  - `src/components/finance/void-transaction-dialog.tsx` — กล่องยืนยันการ Void พร้อมช่องกรอกเหตุผล (บังคับกรอก)
  - เพิ่ม Action `voidTransaction(txId, reason)` ใน `src/app/admin/finance/actions.ts`
- **Acceptance Tests:**
  - กด Void รายการรายจ่าย ฿1,500 -> สถานะเปลี่ยนเป็น `voided` (แสดงขีดฆ่า/Badge สีแดง), ยอดกระเป๋าเงินคืนกลับมา +฿1,500, และมี Log ใน `audit_logs` พร้อมเหตุผล
- **ประมาณการ:** 1.5 ชั่วโมง

---

### Phase 3D: ค้างจ่าย (Overdue Invoices & Club Payables) และ Vercel Cron รายเดือน
**ประมาณการรวม:** 6 ชั่วโมง

#### Task 3D.1: ฟังก์ชันสุ่มเศษสตางค์ Unique Amount และระบบจัดการบิลค้างชำระ (รวมฝั่งสมาชิก)
- **ไฟล์ที่จะสร้าง/แก้ไข:**
  - `src/lib/finance/unique-amount.ts` — ฟังก์ชัน `generateUniqueAmount(baseAmount, usedAmountsSet)`: สุ่มเศษสตางค์ `.01` ถึง `.99` ที่ไม่ชนกับบิลที่ยัง `unpaid`/`overdue` อยู่ (ถ้าเต็ม 99 ช่อง ให้ขยับฐาน +1 บาทแล้วสุ่มใหม่)
  - `src/app/admin/finance/invoices/page.tsx` — หน้าจัดการบิลสมาชิก (ใส่ `export const instant = false` / `<Suspense>`, แท็บ: `ทั้งหมด`, `รอชำระ`, `ค้างชำระ (Overdue)`, `ชำระแล้ว`), แสดงจำนวนวันที่เลยกำหนด, ปุ่มสร้างบิลรายบุคคล, ปุ่มยกเลิกบิล (`void`)
  - `src/app/admin/finance/invoices/actions.ts` — `createManualInvoice`, `voidInvoice`, `runMarkOverdue`
  - **แก้ไข Query หน้าบิลสมาชิก (`src/app/member/page.tsx` และ `src/app/member/pay/[id]/page.tsx`):** ปรับเงื่อนไขจากเดิมที่ดึงเฉพาะ `status = 'unpaid'` ให้รองรับ `.in("status", ["unpaid", "overdue"])` เพื่อให้สมาชิกยังมองเห็นและกดจ่ายบิลที่เลยกำหนดชำระแล้วได้ (พร้อมแสดงป้ายเตือนสีแดง "เลยกำหนดชำระ" สำหรับสถานะ `overdue`)
- **Acceptance Tests:**
  - สร้างบิลใหม่ยอดฐาน `300` ขณะที่มี `300.01` ค้างอยู่ -> ระบบสุ่มได้ `300.xx` ที่ไม่ซ้ำ `300.01`
  - บิลที่ `due_date < วันนี้` และยังไม่จ่าย ถูกแสดงในแท็บ `ค้างชำระ (Overdue)`
  - สมาชิกที่มีบิลสถานะ `overdue` ยังเห็นบิลใน `/member` และเข้า `/member/pay/[id]` เพื่อแนบสลิปหรือจ่ายเงินสดได้ปกติ
- **ประมาณการ:** 2.5 ชั่วโมง

#### Task 3D.2: หน้าเจ้าหนี้/รายจ่ายค้างจ่ายของชมรม (Club Payables)
- **ไฟล์ที่จะสร้าง:**
  - `src/app/admin/finance/payables/page.tsx`
  - `src/app/admin/finance/payables/actions.ts` — `createPayable`, `markPayablePaid` (เรียก RPC `pay_payable`), `voidPayable`
- **Acceptance Tests:**
  - เพิ่มรายการค้างจ่าย `"ค่าเช่าสนาม เดือน พ.ค."` ฿4,000 กำหนดจ่ายสิ้นเดือน -> ยังไม่หักยอดกระเป๋าเงิน
  - กด `"ชำระแล้ว"` เลือกกระเป๋า `"บัญชีธนาคาร"` + แนบสลิป/ใบเสร็จ -> สถานะเป็น `paid`, สร้างรายการ `expense` ฿4,000 อัตโนมัติ, ยอดธนาคารลดลง ฿4,000
- **ประมาณการ:** 1.5 ชั่วโมง

#### Task 3D.3: Vercel Cron สร้างบิลรายเดือนอัตโนมัติ (`/api/cron/monthly-invoices`)
- **ไฟล์ที่จะสร้าง/แก้ไข:**
  - `vercel.json` (เพิ่ม Cron entry `/api/cron/monthly-invoices` schedule `0 1 1 * *` ร่วมกับ `02-platform-qa.md`)
  - `src/app/api/cron/monthly-invoices/route.ts` (`GET` handler สำหรับ Vercel Cron):
    1. ตรวจ `CRON_SECRET` อย่างปลอดภัย: `const auth = req.headers.get("authorization"); if (!process.env.CRON_SECRET || auth !== \`Bearer ${process.env.CRON_SECRET}\`) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });` (ป้องกันกรณี env var เป็น `undefined`)
    2. เรียกใช้ Supabase Admin Client จาก `src/lib/supabase/admin.ts` (ที่ `02-platform-qa.md` สร้างไว้)
    3. เรียก `rpc("mark_overdue_invoices")` เพื่ออัปเดตบิลเก่าที่เลยกำหนด
    4. ดึง `memberships` ที่ `status = 'active'` และเชื่อมกับ `packages` ที่ `duration_days = 30` (รายเดือน)
    5. คำนวณ `billing_month = YYYY-MM` ปัจจุบัน (ตาม timezone `Asia/Bangkok`)
    6. ข้ามสมาชิกที่มีบิลใน `billing_month` นี้อยู่แล้ว (Idempotent)
    7. สุ่ม `unique_amount` และ insert ลง `invoices` (`due_date` = วันที่ 7 ของเดือน)
    8. บันทึกสรุปผลลง `audit_logs` (`actor_id = null`, `action = 'cron_monthly_invoices'`, `after = { created, skipped, overdue_marked }`)
    9. คืน JSON สรุปผล `200 OK`
- **Acceptance Tests:**
  - เรียก `GET /api/cron/monthly-invoices` โดยไม่มี Header -> ได้ `401 Unauthorized`
  - เรียกพร้อม `Bearer CRON_SECRET` รอบแรก -> สร้างบิลให้สมาชิก Active ครบทุกคนพร้อม `unique_amount` ไม่ซ้ำกัน
  - เรียกซ้ำรอบสองในเดือนเดียวกัน -> `created: 0` (ไม่สร้างบิลซ้ำ)
- **ประมาณการ:** 2 ชั่วโมง

---

### Phase 3E: ปิดยอดเงินสดประจำวัน (Daily Cash Close)
**ประมาณการรวม:** 3 ชั่วโมง

#### Task 3E.1: หน้าปิดยอดเงินสดประจำวัน (`/admin/finance/cash-close`)
- **ไฟล์ที่จะสร้าง:**
  - `src/app/admin/finance/cash-close/page.tsx`
  - `src/app/admin/finance/cash-close/actions.ts` — `submitCashClose` (เรียก RPC `close_daily_cash`)
  - `src/components/finance/cash-close-form.tsx` — ฟอร์มเลือกกระเป๋าเงินสด (`type = 'cash'`), แสดงยอดเงินสดตามระบบ ณ ปัจจุบัน (`expected_balance`), ช่องกรอกยอดนับได้จริง (`actual_cash`) หรือเครื่องคิดเลขช่วยนับธนบัตร/เหรียญ, คำนวณส่วนต่าง (เขียว = ตรง, เหลือง/แดง = ขาด/เกิน) แบบ Real-time, และตารางประวัติการปิดยอดย้อนหลัง
- **Acceptance Tests:**
  - ยอดในระบบ `฿5,200.00`, กรอกยอดนับจริง `฿5,150.00` -> แสดงส่วนต่าง `-฿50.00` พร้อมบันทึกสำเร็จ
  - ป้องกันการปิดยอดซ้ำในวันเดียวกันของกระเป๋าเดียวกัน (Unique constraint แสดงข้อความแจ้งเตือนชัดเจน)
- **ประมาณการ:** 3 ชั่วโมง

---

### Phase 3F: รายงานรายเดือน (Monthly Reports) & Excel / PDF Export
**ประมาณการรวม:** 6 ชั่วโมง

#### Task 3F.1: หน้าสรุปรายงานการเงินรายเดือน (`/admin/finance/reports`)
- **ไฟล์ที่จะสร้าง:**
  - `src/app/admin/finance/reports/page.tsx` — เลือกเดือน/ปี (`YYYY-MM`) แสดง:
    - KPI 4 ช่อง: รายรับรวม, รายจ่ายรวม, กำไร/ขาดทุนสุทธิ, ยอดบิลค้างชำระสะสม
    - กราฟแท่งเปรียบเทียบรายรับ vs รายจ่าย 6 เดือนย้อนหลัง (สร้างด้วย SVG/Tailwind Responsive Bar Chart หรือ Recharts)
    - ตารางสรุปแยกตามหมวดหมู่ (รายรับแยกหมวด / รายจ่ายแยกหมวด พร้อม % สัดส่วน)
    - ปุ่มดาวน์โหลด **Export Excel (.xlsx)** และ **Export PDF (.pdf)**
  - `src/lib/finance/report-query.ts` — Shared query function ดึงข้อมูลรายงานของเดือนที่เลือก ใช้ร่วมกันทั้งหน้าเว็บ, Excel Export และ PDF Export (ไม่เขียน Query ซ้ำซ้อน)
- **Acceptance Tests:**
  - ตัวเลขรายรับรวมและรายจ่ายรวมไม่นับรวมรายการที่ `status = 'voided'` และไม่นับ `transfer` เป็นรายได้/ค่าใช้จ่าย
  - เปลี่ยนเดือนแล้วข้อมูลและกราฟอัปเดตถูกต้อง
- **ประมาณการ:** 2.5 ชั่วโมง

#### Task 3F.2: Export Excel (`.xlsx`)
- **ไฟล์ที่จะสร้าง:**
  - `src/app/api/admin/finance/export/excel/route.ts` (`GET ?month=YYYY-MM`)
  - กำหนด `export const runtime = "nodejs";` และ `export const dynamic = "force-dynamic";`
  - ใช้ `requireStaff()` ตรวจสิทธิ์
  - ใช้ `exceljs` สร้าง Workbook 3 Sheets:
    1. `สรุปประจำเดือน` (รายรับ-รายจ่ายแยกหมวดหมู่ + ยอดสุทธิ)
    2. `รายการเดินบัญชี` (ทุกรายการ `posted` ในเดือนนั้น: วันที่, ประเภท, หมวดหมู่, กระเป๋า, จำนวนเงิน, หมายเหตุ, ผู้บันทึก)
    3. `ค้างชำระ` (รายการบิลสมาชิกที่ `unpaid`/`overdue` ณ สิ้นเดือน)
  - ตั้ง Header `Content-Type: application/vnd.openxmlformats-officedocument.spreadsheetml.sheet` และ `Content-Disposition: attachment; filename="klongrian-fc-finance-YYYY-MM.xlsx"`
- **Acceptance Tests:**
  - ดาวน์โหลดไฟล์ `.xlsx` เปิดด้วย Microsoft Excel / Google Sheets ได้ปกติ ภาษาไทยไม่เพี้ยน ตัวเลขคำนวณ `SUM` ได้จริง
- **ประมาณการ:** 1.5 ชั่วโมง

#### Task 3F.3: Export PDF (`.pdf`)
- **ไฟล์ที่จะสร้าง/แก้ไข:**
  - `src/lib/pdf/fonts/` — วางไฟล์ฟอนต์ `Sarabun-Regular.ttf` และ `Sarabun-Bold.ttf` (หรือ `NotoSansThai`)
  - `next.config.ts` — เพิ่ม `outputFileTracingIncludes` ให้ `/api/admin/finance/export/pdf` รวมไฟล์ `./src/lib/pdf/fonts/**/*` บน Vercel
  - `src/lib/pdf/finance-report.ts` — สร้างเอกสาร PDF ด้วย `pdfmake` (หัวกระดาษสโมสรฟุตบอลคลองเรียน เอฟซี, ตารางสรุปรายรับ-รายจ่าย, ตารางรายการเดินบัญชี, ช่องลงนามผู้จัดทำ/ผู้อนุมัติ)
  - `src/app/api/admin/finance/export/pdf/route.ts` (`GET ?month=YYYY-MM`, กำหนด `export const runtime = "nodejs";` และ `export const dynamic = "force-dynamic";`)
- **Acceptance Tests:**
  - ดาวน์โหลดไฟล์ `.pdf` ได้สำเร็จ วรรณยุกต์/สระภาษาไทยไม่ลอยหรือทับกัน แสดงผลครบทุกคอลัมน์
- **ประมาณการ:** 2 ชั่วโมง

---

### Phase 3G: Audit Log Viewer & Navigation Integration
**ประมาณการรวม:** 3 ชั่วโมง

#### Task 3G.1: หน้า Audit Log Viewer (`/admin/audit-logs`)
- **ไฟล์ที่จะสร้าง:**
  - `src/app/admin/audit-logs/page.tsx` — ตารางแสดง `audit_logs` (แบ่งหน้า Pagination 50 รายการ/หน้า) พร้อม Filter: `entity` (`payment`, `transaction`, `wallet`, `invoice`, `payable`, `cash_close`), `action`, ช่วงวันที่, และปุ่มกดดูรายละเอียด JSON Diff (`before` vs `after`) ใน Modal/Drawer
  - `src/components/finance/audit-diff-dialog.tsx` — แสดง JSON `before` และ `after` เทียบกันให้อ่านง่าย
- **Acceptance Tests:**
  - เมื่อแอดมินกดอนุมัติสลิป, โอนเงิน, Void รายการ, หรือรัน Cron -> มีบันทึกปรากฏใน `/admin/audit-logs` พร้อมชื่อผู้กระทำ (`profiles.full_name`) และเวลาที่ถูกต้อง
  - Role `coach` หรือ `member` เข้า `/admin/audit-logs` ไม่ได้
- **ประมาณการ:** 2 ชั่วโมง

#### Task 3G.2: เชื่อมเมนูการเงินเข้ากับ `AdminSidebar` และตรวจสอบ `cacheComponents`
- **การทำงานร่วมกับ `02-platform-qa.md`:**
  - ไม่สร้างหรือแก้ไข `src/app/admin/layout.tsx` เอง — ใช้ `AdminSidebar` และ `src/app/admin/layout.tsx` จาก `02-platform-qa.md` เป็นหลัก
  - ตรวจสอบทุกหน้า Dynamic ใน `/admin/finance/*` และ `/admin/audit-logs` ว่ามี `export const instant = false` หรือห่อ Data Fetching Component ด้วย `<Suspense>` เพื่อรองรับ `cacheComponents: true` ของ Next.js 16
- **Acceptance Tests:**
  - คลิกสลับระหว่าง คิวตรวจสลิป -> กระเป๋าเงิน -> รายรับ/รายจ่าย -> บิลค้างชำระ -> ปิดยอดเงินสด -> รายงาน -> Audit Log ผ่าน `AdminSidebar` ได้ครบทุกหน้าโดยไม่ 404 และ build (`next build`) ผ่านไม่มี error จาก `cacheComponents`
- **ประมาณการ:** 1 ชั่วโมง

---

## 4. สรุปประมาณการเวลาและลำดับงาน (Summary)

| Phase | เนื้อหา | ประมาณการ |
|---|---|---|
| **3A** | Migration `0005_finance.sql`, Storage `receipts`, RPCs, Auth helper | 4 ชม. |
| **3B** | Wallets, Wallet Ledger, Transfers, Categories | 5 ชม. |
| **3C** | Income/Expense + Receipt Upload + Void Transaction | 5 ชม. |
| **3D** | Overdue Invoices, Club Payables, Vercel Cron Monthly Invoices | 6 ชม. |
| **3E** | Daily Cash Close | 3 ชม. |
| **3F** | Monthly Reports + Excel/PDF Export | 6 ชม. |
| **3G** | Audit Log Viewer + Admin Navigation Integration | 3 ชม. |
| **รวมทั้งหมด** | | **32 ชั่วโมง (~4 วันทำการ)** |
