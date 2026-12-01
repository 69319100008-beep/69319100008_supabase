export type BusinessUnit = 'condo' | 'appliance' | 'factory';

export type TicketPriority = 'low' | 'medium' | 'high' | 'urgent';

export type TicketStatusCode =
  | 'new'
  | 'assigned'
  | 'en_route'
  | 'in_progress'
  | 'completed'
  | 'cancelled';

export type TechnicianStatus = 'available' | 'en_route' | 'busy' | 'off_duty';

export type SourceChannel = 'web' | 'line_liff' | 'call_center';

export interface TicketStatusDef {
  code: TicketStatusCode;
  label_th: string;
  label_en: string;
  sort_order: number;
  color_hex: string;
  is_terminal: boolean;
}

export interface Technician {
  id: string;
  emp_code: string;
  full_name: string;
  phone: string;
  line_user_id: string | null;
  specialty: string;
  business_unit: BusinessUnit;
  status: TechnicianStatus;
  current_lat: number;
  current_lng: number;
  avatar_url: string | null;
  created_at: string;
}

export interface Ticket {
  id: string;
  ticket_no: string;
  title: string;
  description: string;
  business_unit: BusinessUnit;
  category: string;
  priority: TicketPriority;
  status_code: TicketStatusCode;
  customer_name: string;
  customer_phone: string;
  customer_line_id: string | null;
  location_address: string;
  lat: number;
  lng: number;
  image_url: string | null;
  image_size_kb: number | null;
  technician_id: string | null;
  scheduled_at: string | null;
  source_channel: SourceChannel;
  created_at: string;
  updated_at: string;
}

export interface TicketLog {
  id: string;
  ticket_id: string;
  action_type: string;
  status_code: TicketStatusCode;
  message: string;
  line_notified: boolean;
  created_at: string;
}

export interface PushNotificationItem {
  id: string;
  ticket_id: string | null;
  target_role: 'technician' | 'customer';
  recipient_name: string;
  recipient_line_id: string | null;
  channel: 'tech_app_push' | 'line_messaging_api';
  title: string;
  body: string;
  scheduled_for: string;
  delivery_status: 'scheduled' | 'sent' | 'failed';
  sent_at: string | null;
  created_at: string;
}

export type AppSection =
  | 'overview'
  | 'field_map'
  | 'line_liff'
  | 'notifications'
  | 'database_sql';

export const BUSINESS_UNIT_LABELS: Record<BusinessUnit, string> = {
  condo: 'นิติบุคคลอาคารชุด',
  appliance: 'ศูนย์บริการเครื่องใช้ไฟฟ้า',
  factory: 'บริการซ่อมบำรุงโรงงาน',
};

export const PRIORITY_LABELS: Record<TicketPriority, string> = {
  low: 'ปกติ',
  medium: 'ปานกลาง',
  high: 'เร่งด่วน',
  urgent: 'ฉุกเฉินทันที',
};

export const TECH_STATUS_LABELS: Record<TechnicianStatus, string> = {
  available: 'พร้อมรับงาน',
  en_route: 'กำลังเดินทาง',
  busy: 'กำลังปฏิบัติงาน',
  off_duty: 'นอกเวลาปฏิบัติงาน',
};

export const SOURCE_CHANNEL_LABELS: Record<SourceChannel, string> = {
  web: 'Web Helpdesk',
  line_liff: 'LINE LIFF',
  call_center: 'Call Center',
};
