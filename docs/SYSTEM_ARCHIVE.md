# 🏛️ คลังสถาปัตยกรรมและการทำงานของระบบ (System Archive)
## ระบบสมาชิกฟุตบอล คลองเรียน เอฟซี (`C:\dev\klongrian-fc`)

> **Production URL:** `https://meber-boll.vercel.app`  
> **Repository:** `https://github.com/jok0907151-beep/meber-boll`  
> **ขนาดระบบ:** Next.js 16 (App Router) · **67 Routes** · **22 ตารางฐานข้อมูล** (`0001`–`0012`) · **19 Unit Tests**

---

## 1. สถาปัตยกรรมระบบ (System Architecture Diagram)

```mermaid
flowchart TB
  subgraph Clients["ผู้ใช้งาน (Clients)"]
    M["สมาชิก / ผู้ปกครอง<br/>PWA + WebAuthn Passkey + GPS"]
    C["โค้ช<br/>QR Scanner + Kiosk Tablet"]
    A["แอดมินการเงิน / เจ้าของชมรม<br/>Admin Dashboard"]
    L["LINE OA Users & Bank Feed"]
  end

  subgraph Edge["Vercel Edge & Next.js 16"]
    P["src/proxy.ts<br/>Auth & Route Guard"]
    UI["App Router Pages<br/>/member, /coach, /kiosk, /admin"]
    API["Route Handlers & Server Actions<br/>/api/member/*, /api/coach/*, /api/admin/*"]
    WH["LINE Webhook<br/>/api/line/webhook (HMAC-SHA256)"]
    CRON["Vercel Cron Jobs<br/>monthly-invoices · expiring-memberships"]
  end

  subgraph Data["Supabase (ap-southeast-1)"]
    AUTH["Supabase Auth<br/>Email / Passkey MagicLink"]
    DB["PostgreSQL + RLS + RPC<br/>22 ตาราง · 17+ ฟังก์ชัน"]
    ST["Supabase Storage (Private)<br/>slips · receipts · attendance-proofs"]
  end

  M & C & A --> P --> UI & API
  L --> WH
  UI & API --> AUTH & DB & ST
  WH --> DB
  CRON --> DB
  API -->|Flex Push / Multicast| L
```

---

## 2. ลำดับขั้นตอนการชำระเงิน (Payment Sequence Diagram)

```mermaid
sequenceDiagram
  autonumber
  actor Member as สมาชิก / ผู้ปกครอง
  participant Web as Next.js (/member/pay/[id])
  participant DB as Supabase (Postgres + Storage)
  actor Admin as แอดมิน / โค้ช
  participant LINE as LINE Messaging API

  Note over Member,DB: ช่องทางที่ 1: สแกน PromptPay + แนบสลิป (v1)
  Member->>Web: เปิดบิลค้างชำระ (unpaid / overdue)
  Web-->>Member: แสดง QR PromptPay ยอดเศษสตางค์ (เช่น 300.17)
  Member->>Web: อัปโหลดรูปสลิป
  Web->>Web: คำนวณ SHA-256 + อ่าน QR บนสลิป (jsQR)
  Web->>DB: อัปโหลดรูปเข้า bucket slips + insert payments (กันซ้ำด้วย UNIQUE)
  Admin->>Web: เปิดคิวตรวจสลิป (/admin) เห็นคะแนน Match Score
  Admin->>DB: กดยืนยัน → เรียก RPC approve_payment()
  DB->>DB: อัปเดตบิล paid → ต่ออายุ memberships → ลงบัญชีรายรับ → Audit Log
  Web->>LINE: ส่ง Flex Message แจ้งวันหมดอายุใหม่ให้สมาชิก

  Note over Member,DB: ช่องทางที่ 2: เงินสดหน้าสนาม / หลังบ้าน
  Member->>Admin: จ่ายเงินสด (รายครั้ง / รายเดือน)
  Admin->>DB: กดรับเงินสด (/coach/scan หรือ /admin) → record_cash()
  DB->>DB: ลงบัญชีเข้ากระเป๋า "เงินสดชมรม" + ต่ออายุ + เช็กชื่อทันที

  Note over Member,LINE: ช่องทางที่ 3: ดึงยอด LINE อัตโนมัติ (v2 — ปิดสวิตช์ไว้)
  LINE->>Web: ข้อความเงินเข้าธนาคาร → /api/line/webhook
  Web->>DB: ถ้า auto_match_enabled=true → จับคู่ unique_amount → auto_approve_invoice()
```

---

## 3. แผนผังฐานข้อมูล (Database ERD)

```mermaid
erDiagram
  profiles ||--o{ memberships : has
  profiles ||--o{ invoices : billed
  profiles ||--o{ attendance : checks_in
  profiles ||--o{ webauthn_credentials : owns
  profiles ||--o{ push_subscriptions : subscribes
  profiles ||--o{ pdpa_consents : accepts
  profiles ||--o{ line_link_codes : generates
  profiles ||--o{ profiles : "parent_id (ผู้ปกครอง)"
  profiles ||--o{ profiles : "mentor_id (สายรหัส)"

  packages ||--o{ memberships : defines
  packages ||--o{ invoices : prices
  invoices ||--o{ payments : receives
  payments ||--o{ transactions : records
  payments ||--o{ bank_incoming : matches

  wallets ||--o{ transactions : holds
  wallets ||--o{ cash_closes : closes
  categories ||--o{ transactions : classifies
  categories ||--o{ payables : classifies
  transactions ||--o{ payables : pays

  events ||--o{ attendance : tracks

  profiles {
    uuid id PK
    user_role role
    text member_code
    text full_name
    text nickname
    date birth_date
    text age_group
    text position
    text jersey_number
    text checkin_pin
    boolean is_active
    uuid parent_id FK
    uuid mentor_id FK
    text line_user_id
  }
  invoices {
    int id PK
    uuid member_id FK
    int package_id FK
    numeric amount
    numeric unique_amount
    text billing_month
    text status
  }
  payments {
    int id PK
    int invoice_id FK
    pay_method method
    numeric amount
    text slip_hash UK
    text slip_ref UK
    int match_score
    pay_status status
  }
  transactions {
    int id PK
    int wallet_id FK
    int transfer_wallet_id FK
    int category_id FK
    text type
    numeric amount
    text status
    date occurred_at
  }
  attendance {
    bigint id PK
    int event_id FK
    uuid member_id FK
    text status
    text proof_method
    double lat
    double lng
  }
```

---

## 4. สรุปการทำงานทั้งหมด: มีกี่ส่วน และรองรับอะไรบ้าง (9 โมดูลหลัก)

| ส่วนที่ | ชื่อระบบ | รองรับอะไรบ้าง |
|---|---|---|
| **1** | **ระบบสมาชิก & สิทธิ์ 4 ระดับ** | `owner`, `finance`, `coach`, `member`, เพิ่มสมาชิกใหม่แบบละเอียด, คำนวณอายุ & แนะนำรุ่นอายุอัตโนมัติ, เปิด-ปิดสถานะ (`is_active`), จัดการแพ็กเกจรายคน, พิมพ์บัตร QR แข็ง |
| **2** | **โหมดผู้ปกครอง & สายรหัส** | ผู้ปกครองดูแลบุตรหลานหลายคนในบัญชีเดียว (`ParentSwitcher`), ระบบสายรหัส & ผังอายุจากบนลงล่าง (`/admin/lineage`) |
| **3** | **ระบบเช็กชื่อ & ป้องกันการแกล้งกัน** | 6 วิธี: สแกนนิ้วบนมือถือตัวเอง + GPS สนาม, โค้ชสแกน Dynamic QR (เปลี่ยนทุก 60 วิ), กด Manual ต้องรอสมาชิกกดอนุญาต (`pending_confirm`), แท็บเล็ตสนาม Kiosk PIN (`/kiosk`), สแกน QR ป้ายสนาม (`/member/self-checkin`), บัตร QR เคลือบแข็ง |
| **4** | **ระบบชำระเงิน & กันโกงสลิป** | PromptPay QR ยอดเศษสตางค์ไม่ซ้ำ, อ่าน QR สลิป + SHA-256 กันสลิปซ้ำ, Match Score %, คิวตรวจสลิปพร้อมคีย์ลัด, รับเงินสดหน้าสนาม & หลังบ้าน, v2 Auto-Match ผ่าน LINE (มีสวิตช์เปิด/ปิด) |
| **5** | **ระบบการเงิน & บัญชีชมรม** | กระเป๋าเงินสด/ธนาคาร, โอนเงินระหว่างกระเป๋า, รายรับ-รายจ่าย (ค่าสนามรายวัน, สปอนเซอร์, เงินรักษาสมาชิก, เงินทำบุญ, รายได้กิจกรรม, อื่น ๆ) พร้อมแนบใบเสร็จ, Void รายการ, เจ้าหนี้ชมรม, ปิดยอดเงินสดรายวัน, Cron ออกบิลรายเดือน |
| **6** | **รายงาน & Audit Log** | สรุปรายเดือน, กราฟ 6 เดือน, สัดส่วนตามหมวดหมู่, Export Excel (`.xlsx` 3 ชีต) และ PDF (`.pdf` ฟอนต์ไทย Sarabun), Audit Log Viewer เทียบ Before/After JSON |
| **7** | **LINE OA & Web Push** | Webhook, ผูกบัญชีด้วยรหัส 6 หลัก หรือ LIFF, แจ้งเตือนบิล/สลิป/ใกล้หมดอายุ 3 วัน (Cron), Broadcast ตามรุ่นอายุ, Rich Menu, Web Push Notification |
| **8** | **PWA, Passkey & Store Readiness** | ติดตั้งลงมือถือแบบ PWA, ใช้งาน Offline เบื้องต้น, ล็อกอินด้วยลายนิ้วมือ/Face ID (WebAuthn), Re-auth ก่อนอนุมัติเงิน, เตรียม Capacitor + Universal Links ขึ้น Play Store / App Store |
| **9** | **ความปลอดภัย & PDPA** | RLS ทุกตาราง, Trigger กันแก้ `role` ตัวเอง, Modal ยินยอม PDPA, หน้า `/privacy`, Export ข้อมูลส่วนตัวเป็น JSON, GitHub Actions CI + Vitest (19 tests) + Playwright E2E |
