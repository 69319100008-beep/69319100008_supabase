-- ============================================================================
-- FixFlow Field Service & Helpdesk — One-Shot Supabase SQL Setup Script
-- ครอบคลุม: ตารางทั้งหมด, ข้อมูลตัวอย่าง, Enable RLS + 4 Policies แยกต่อตาราง,
-- และ Storage Bucket (repair-images) พร้อม Public Access & Upload Policies
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ----------------------------------------------------------------------------
-- 1. ตารางสถานะงานซ่อม (ticket_status)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.ticket_status (
  code TEXT PRIMARY KEY,
  label_th TEXT NOT NULL,
  label_en TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 1,
  color_hex TEXT NOT NULL DEFAULT '#64748B',
  is_terminal BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- 2. ตารางช่างภาคสนาม (technicians)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.technicians (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  emp_code TEXT UNIQUE NOT NULL,
  full_name TEXT NOT NULL,
  phone TEXT NOT NULL,
  line_user_id TEXT,
  specialty TEXT NOT NULL,
  business_unit TEXT NOT NULL CHECK (business_unit IN ('condo', 'appliance', 'factory')),
  status TEXT NOT NULL DEFAULT 'available' CHECK (status IN ('available', 'en_route', 'busy', 'off_duty')),
  current_lat DOUBLE PRECISION NOT NULL DEFAULT 13.7563,
  current_lng DOUBLE PRECISION NOT NULL DEFAULT 100.5018,
  avatar_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- 3. ตารางใบแจ้งซ่อม (tickets)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.tickets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_no TEXT UNIQUE NOT NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  business_unit TEXT NOT NULL CHECK (business_unit IN ('condo', 'appliance', 'factory')),
  category TEXT NOT NULL,
  priority TEXT NOT NULL DEFAULT 'medium' CHECK (priority IN ('low', 'medium', 'high', 'urgent')),
  status_code TEXT NOT NULL DEFAULT 'new' REFERENCES public.ticket_status(code) ON UPDATE CASCADE,
  customer_name TEXT NOT NULL,
  customer_phone TEXT NOT NULL,
  customer_line_id TEXT,
  location_address TEXT NOT NULL,
  lat DOUBLE PRECISION NOT NULL DEFAULT 13.7563,
  lng DOUBLE PRECISION NOT NULL DEFAULT 100.5018,
  image_url TEXT,
  image_size_kb NUMERIC(10, 2),
  technician_id UUID REFERENCES public.technicians(id) ON DELETE SET NULL,
  scheduled_at TIMESTAMPTZ,
  source_channel TEXT NOT NULL DEFAULT 'web' CHECK (source_channel IN ('web', 'line_liff', 'call_center')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- 4. ตารางประวัติการดำเนินงานและ LINE Webhook Sync (ticket_logs)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.ticket_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id UUID NOT NULL REFERENCES public.tickets(id) ON DELETE CASCADE,
  action_type TEXT NOT NULL,
  status_code TEXT NOT NULL,
  message TEXT NOT NULL,
  line_notified BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- 5. ตารางจัดการ Push Notification และแจ้งเตือนนัดหมาย (push_notifications)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.push_notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id UUID REFERENCES public.tickets(id) ON DELETE CASCADE,
  target_role TEXT NOT NULL CHECK (target_role IN ('technician', 'customer')),
  recipient_name TEXT NOT NULL,
  recipient_line_id TEXT,
  channel TEXT NOT NULL CHECK (channel IN ('tech_app_push', 'line_messaging_api')),
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  scheduled_for TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  delivery_status TEXT NOT NULL DEFAULT 'scheduled' CHECK (delivery_status IN ('scheduled', 'sent', 'failed')),
  sent_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indexes สำหรับเร่งความเร็วในการค้นหา
CREATE INDEX IF NOT EXISTS idx_tickets_status ON public.tickets(status_code);
CREATE INDEX IF NOT EXISTS idx_tickets_business ON public.tickets(business_unit);
CREATE INDEX IF NOT EXISTS idx_tickets_tech ON public.tickets(technician_id);
CREATE INDEX IF NOT EXISTS idx_ticket_logs_ticket ON public.ticket_logs(ticket_id);
CREATE INDEX IF NOT EXISTS idx_push_status ON public.push_notifications(delivery_status);

-- ============================================================================
-- RLS (Row Level Security) — เปิดใช้งานทุกตาราง + แยก 4 Policies (Select, Insert, Update, Delete)
-- ============================================================================

-- 1) ticket_status
ALTER TABLE public.ticket_status ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "ticket_status_select_all" ON public.ticket_status;
DROP POLICY IF EXISTS "ticket_status_insert_all" ON public.ticket_status;
DROP POLICY IF EXISTS "ticket_status_update_all" ON public.ticket_status;
DROP POLICY IF EXISTS "ticket_status_delete_all" ON public.ticket_status;

CREATE POLICY "ticket_status_select_all" ON public.ticket_status FOR SELECT USING (true);
CREATE POLICY "ticket_status_insert_all" ON public.ticket_status FOR INSERT WITH CHECK (true);
CREATE POLICY "ticket_status_update_all" ON public.ticket_status FOR UPDATE USING (true) WITH CHECK (true);
CREATE POLICY "ticket_status_delete_all" ON public.ticket_status FOR DELETE USING (true);

-- 2) technicians
ALTER TABLE public.technicians ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "technicians_select_all" ON public.technicians;
DROP POLICY IF EXISTS "technicians_insert_all" ON public.technicians;
DROP POLICY IF EXISTS "technicians_update_all" ON public.technicians;
DROP POLICY IF EXISTS "technicians_delete_all" ON public.technicians;

CREATE POLICY "technicians_select_all" ON public.technicians FOR SELECT USING (true);
CREATE POLICY "technicians_insert_all" ON public.technicians FOR INSERT WITH CHECK (true);
CREATE POLICY "technicians_update_all" ON public.technicians FOR UPDATE USING (true) WITH CHECK (true);
CREATE POLICY "technicians_delete_all" ON public.technicians FOR DELETE USING (true);

-- 3) tickets
ALTER TABLE public.tickets ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "tickets_select_all" ON public.tickets;
DROP POLICY IF EXISTS "tickets_insert_all" ON public.tickets;
DROP POLICY IF EXISTS "tickets_update_all" ON public.tickets;
DROP POLICY IF EXISTS "tickets_delete_all" ON public.tickets;

CREATE POLICY "tickets_select_all" ON public.tickets FOR SELECT USING (true);
CREATE POLICY "tickets_insert_all" ON public.tickets FOR INSERT WITH CHECK (true);
CREATE POLICY "tickets_update_all" ON public.tickets FOR UPDATE USING (true) WITH CHECK (true);
CREATE POLICY "tickets_delete_all" ON public.tickets FOR DELETE USING (true);

-- 4) ticket_logs
ALTER TABLE public.ticket_logs ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "ticket_logs_select_all" ON public.ticket_logs;
DROP POLICY IF EXISTS "ticket_logs_insert_all" ON public.ticket_logs;
DROP POLICY IF EXISTS "ticket_logs_update_all" ON public.ticket_logs;
DROP POLICY IF EXISTS "ticket_logs_delete_all" ON public.ticket_logs;

CREATE POLICY "ticket_logs_select_all" ON public.ticket_logs FOR SELECT USING (true);
CREATE POLICY "ticket_logs_insert_all" ON public.ticket_logs FOR INSERT WITH CHECK (true);
CREATE POLICY "ticket_logs_update_all" ON public.ticket_logs FOR UPDATE USING (true) WITH CHECK (true);
CREATE POLICY "ticket_logs_delete_all" ON public.ticket_logs FOR DELETE USING (true);

-- 5) push_notifications
ALTER TABLE public.push_notifications ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "push_notifications_select_all" ON public.push_notifications;
DROP POLICY IF EXISTS "push_notifications_insert_all" ON public.push_notifications;
DROP POLICY IF EXISTS "push_notifications_update_all" ON public.push_notifications;
DROP POLICY IF EXISTS "push_notifications_delete_all" ON public.push_notifications;

CREATE POLICY "push_notifications_select_all" ON public.push_notifications FOR SELECT USING (true);
CREATE POLICY "push_notifications_insert_all" ON public.push_notifications FOR INSERT WITH CHECK (true);
CREATE POLICY "push_notifications_update_all" ON public.push_notifications FOR UPDATE USING (true) WITH CHECK (true);
CREATE POLICY "push_notifications_delete_all" ON public.push_notifications FOR DELETE USING (true);

-- ============================================================================
-- Storage Bucket & Storage Policies (repair-images)
-- เปิด Public Access พร้อม Policy ให้ Authenticated และ Anon (สำหรับทดสอบ) อัปโหลดไฟล์ได้
-- ============================================================================
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'repair-images',
  'repair-images',
  true,
  5242880,
  ARRAY['image/webp', 'image/jpeg', 'image/png']
)
ON CONFLICT (id) DO UPDATE SET
  public = true,
  file_size_limit = 5242880,
  allowed_mime_types = ARRAY['image/webp', 'image/jpeg', 'image/png'];

DROP POLICY IF EXISTS "repair_images_public_select" ON storage.objects;
DROP POLICY IF EXISTS "repair_images_auth_insert" ON storage.objects;
DROP POLICY IF EXISTS "repair_images_auth_update" ON storage.objects;
DROP POLICY IF EXISTS "repair_images_auth_delete" ON storage.objects;
DROP POLICY IF EXISTS "repair_images_anon_insert" ON storage.objects;
DROP POLICY IF EXISTS "repair_images_anon_update" ON storage.objects;
DROP POLICY IF EXISTS "repair_images_anon_delete" ON storage.objects;

-- 1. Public Read Access (ดูรูปภาพสาธารณะได้ทุกคน)
CREATE POLICY "repair_images_public_select"
ON storage.objects FOR SELECT
TO public
USING (bucket_id = 'repair-images');

-- 2. Authenticated Upload / Update / Delete
CREATE POLICY "repair_images_auth_insert"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (bucket_id = 'repair-images');

CREATE POLICY "repair_images_auth_update"
ON storage.objects FOR UPDATE
TO authenticated
USING (bucket_id = 'repair-images')
WITH CHECK (bucket_id = 'repair-images');

CREATE POLICY "repair_images_auth_delete"
ON storage.objects FOR DELETE
TO authenticated
USING (bucket_id = 'repair-images');

-- 3. Anon Testing Upload / Update / Delete (ปลดล็อกให้ทดสอบผ่านเว็บได้ทันทีโดยไม่ติด Permission)
CREATE POLICY "repair_images_anon_insert"
ON storage.objects FOR INSERT
TO anon
WITH CHECK (bucket_id = 'repair-images');

CREATE POLICY "repair_images_anon_update"
ON storage.objects FOR UPDATE
TO anon
USING (bucket_id = 'repair-images')
WITH CHECK (bucket_id = 'repair-images');

CREATE POLICY "repair_images_anon_delete"
ON storage.objects FOR DELETE
TO anon
USING (bucket_id = 'repair-images');

-- ============================================================================
-- ข้อมูลตัวอย่างเริ่มต้น (Sample Data)
-- ============================================================================
INSERT INTO public.ticket_status (code, label_th, label_en, sort_order, color_hex, is_terminal) VALUES
  ('new', 'รับแจ้งใหม่', 'New', 1, '#0284C7', false),
  ('assigned', 'มอบหมายช่างแล้ว', 'Assigned', 2, '#6366F1', false),
  ('en_route', 'กำลังเดินทาง', 'En Route', 3, '#D97706', false),
  ('in_progress', 'กำลังดำเนินการซ่อม', 'In Progress', 4, '#EA580C', false),
  ('completed', 'ซ่อมเสร็จสิ้น', 'Completed', 5, '#16A34A', true),
  ('cancelled', 'ยกเลิกงาน', 'Cancelled', 6, '#64748B', true)
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.technicians (id, emp_code, full_name, phone, line_user_id, specialty, business_unit, status, current_lat, current_lng, avatar_url) VALUES
  ('11111111-1111-4111-8111-111111111101', 'TECH-001', 'ธนวัฒน์ สมบูรณ์', '081-452-8891', 'Utech001thanawat', 'ระบบปรับอากาศและงานอาคารชุด', 'condo', 'en_route', 13.7385, 100.5612, '/src/assets/images/tech_avatar_lead_1796099290908.jpg'),
  ('11111111-1111-4111-8111-111111111102', 'TECH-002', 'กิตติพงษ์ รัตนโชติ', '089-231-4402', 'Utech002kitti', 'ซ่อมเครื่องใช้ไฟฟ้า Inverter & บอร์ด', 'appliance', 'available', 13.7469, 100.5349, NULL),
  ('11111111-1111-4111-8111-111111111103', 'TECH-003', 'ณัฐพล อินทรวิชัย', '086-774-1920', 'Utech003nattapol', 'ปั๊มอุตสาหกรรม มอเตอร์ และตู้ MDB', 'factory', 'busy', 13.7224, 100.7458, NULL),
  ('11111111-1111-4111-8111-111111111104', 'TECH-004', 'ศราวุธ เจริญกิจ', '082-909-3315', 'Utech004sarawut', 'ระบบประปา ไฟฟ้า และลิฟต์อาคาร', 'condo', 'available', 13.7649, 100.5383, NULL)
ON CONFLICT (emp_code) DO NOTHING;

INSERT INTO public.tickets (
  id, ticket_no, title, description, business_unit, category, priority, status_code,
  customer_name, customer_phone, customer_line_id, location_address, lat, lng,
  image_url, image_size_kb, technician_id, scheduled_at, source_channel
) VALUES
  (
    '22222222-2222-4222-8222-222222222201',
    'TK-2026-101',
    'แอร์ฝังฝ้าโถงลิฟต์ชั้น 12 น้ำหยดซึมฝ้าเพดาน',
    'พบคราบน้ำและหยดน้ำบริเวณหน้ากากแอร์โถงทางเดิน อาคาร A ชั้น 12 ต้องการช่างตรวจสอบท่อน้ำทิ้งด่วน',
    'condo', 'ระบบปรับอากาศอาคารชุด', 'high', 'en_route',
    'นิติบุคคล เดอะ เมโทร อโศก', '02-664-1100', 'Ucust001metro',
    'อาคาร A ชั้น 12 สุขุมวิท 21 (อโศก) แขวงคลองเตยเหนือ เขตวัฒนา กทม.',
    13.7438, 100.5624,
    '/src/assets/images/sample_condo_ac_1796099289398.jpg', 42.5,
    '11111111-1111-4111-8111-111111111101',
    NOW() + INTERVAL '45 minutes',
    'line_liff'
  ),
  (
    '22222222-2222-4222-8222-222222222202',
    'TK-2026-102',
    'เครื่องซักผ้าฝาหน้าขึ้นโค้ด E21 ไม่ระบายน้ำ',
    'ลูกค้าแจ้งเครื่องซักผ้าฝาหน้า 10 กก. หยุดทำงานระหว่างปั่นหมาด หน้าจอขึ้น Error E21 มีน้ำขังในถัง',
    'appliance', 'เครื่องซักผ้า / อบผ้า', 'medium', 'assigned',
    'คุณพิมพ์ชนก วงศ์สุวรรณ', '084-552-9180', 'Ucust002pim',
    '118/42 ซอยลาดพร้าว 71 แขวงสะพานสอง เขตวังทองหลาง กทม.',
    13.7885, 100.6088,
    '/src/assets/images/sample_appliance_washer_1796099289875.jpg', 38.2,
    '11111111-1111-4111-8111-111111111102',
    NOW() + INTERVAL '2 hours',
    'line_liff'
  ),
  (
    '22222222-2222-4222-8222-222222222203',
    'TK-2026-103',
    'ปั๊มน้ำหอยโข่งไลน์ผลิตที่ 3 แรงดันตกและเสียงดัง',
    'เกจวัดแรงดันปั๊ม Cooling Tower ตกจาก 6.5 Bar เหลือ 3.2 Bar พร้อมเสียงลูกปืนดังผิดปกติ',
    'factory', 'ปั๊มอุตสาหกรรม & ระบบท่อ', 'urgent', 'in_progress',
    'บจก. สยามพรีซิชั่น พาร์ท', '02-326-8840', 'Ucust003siamplant',
    'นิคมอุตสาหกรรมลาดกระบัง โซน 3 ถนนฉลองกรุง เขตลาดกระบัง กทม.',
    13.7292, 100.7854,
    '/src/assets/images/sample_factory_pump_1796099291341.jpg', 46.8,
    '11111111-1111-4111-8111-111111111103',
    NOW() + INTERVAL '30 minutes',
    'web'
  ),
  (
    '22222222-2222-4222-8222-222222222204',
    'TK-2026-104',
    'ท่อน้ำดีห้อง 1408 แรงดันน้ำอ่อนผิดปกติ',
    'ลูกบ้านแจ้งน้ำประปาในห้องน้ำไหลเบากว่าปกติตั้งแต่ช่วงเช้า อาจเกิดจากวาล์วลดแรงดันอุดตัน',
    'condo', 'ระบบประปาและสุขาภิบาล', 'low', 'new',
    'คุณวรพล แสงทอง (ห้อง 1408)', '091-883-4210', 'Ucust004worapol',
    'อาคาร B ชั้น 14 คอนโดลุมพินี เพลส พระราม 9-รัชดา เขตห้วยขวาง กทม.',
    13.7568, 100.5695,
    NULL, NULL,
    NULL,
    NOW() + INTERVAL '4 hours',
    'line_liff'
  ),
  (
    '22222222-2222-4222-8222-222222222205',
    'TK-2026-105',
    'ตู้เย็น Inverter 2 ประตู ช่องฟรีซไม่เย็น',
    'ตรวจสอบคอยล์เย็นและพัดลมระบายความร้อน เปลี่ยนเทอร์มิสเตอร์และเติมน้ำยา R600a เรียบร้อย',
    'appliance', 'ตู้เย็น / ตู้แช่', 'medium', 'completed',
    'คุณศิริพร ชัยวัฒน์', '085-114-6702', 'Ucust005siriporn',
    '55/9 ถนนบางนา-ตราด กม.4 แขวงบางนา เขตบางนา กทม.',
    13.6682, 100.6251,
    NULL, NULL,
    '11111111-1111-4111-8111-111111111102',
    NOW() - INTERVAL '1 day',
    'call_center'
  )
ON CONFLICT (ticket_no) DO NOTHING;

INSERT INTO public.push_notifications (id, ticket_id, target_role, recipient_name, recipient_line_id, channel, title, body, scheduled_for, delivery_status, sent_at) VALUES
  (
    '33333333-3333-4333-8333-333333333301',
    '22222222-2222-4222-8222-222222222201',
    'customer',
    'นิติบุคคล เดอะ เมโทร อโศก',
    'Ucust001metro',
    'line_messaging_api',
    'แจ้งเตือนนัดหมายช่างเข้าซ่อม (TK-2026-101)',
    'ช่างธนวัฒน์ สมบูรณ์ กำลังเดินทางไปตรวจสอบแอร์ฝังฝ้าชั้น 12 คาดว่าจะถึงภายใน 15 นาที',
    NOW() - INTERVAL '10 minutes',
    'sent',
    NOW() - INTERVAL '10 minutes'
  ),
  (
    '33333333-3333-4333-8333-333333333302',
    '22222222-2222-4222-8222-222222222202',
    'technician',
    'กิตติพงษ์ รัตนโชติ',
    'Utech002kitti',
    'tech_app_push',
    'เตือนเวลานัดหมายงานซ่อมเครื่องซักผ้า (TK-2026-102)',
    'นัดหมายคุณพิมพ์ชนก ซอยลาดพร้าว 71 ในอีก 2 ชั่วโมง กรุณาเตรียมปั๊มเดรนน้ำทิ้งสำรอง',
    NOW() + INTERVAL '90 minutes',
    'scheduled',
    NULL
  )
ON CONFLICT (id) DO NOTHING;
