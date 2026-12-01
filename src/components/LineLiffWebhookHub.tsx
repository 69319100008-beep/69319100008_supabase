import { useState, type FormEvent } from 'react';
import {
  CheckCheck,
  Loader2,
  MapPin,
  MessageSquare,
  Send,
  Smartphone,
  Webhook,
} from 'lucide-react';
import {
  BUSINESS_UNIT_LABELS,
  type BusinessUnit,
  type PushNotificationItem,
  type Technician,
  type Ticket,
  type TicketLog,
  type TicketPriority,
} from '../types/service';
import type { CompressedImageResult } from '../utils/imageCompressor';
import { CompressedImageUploader } from './CompressedImageUploader';
import type { CreateTicketPayload } from './TicketCreateModal';

interface LineLiffWebhookHubProps {
  technicians: Technician[];
  tickets: Ticket[];
  logs: TicketLog[];
  notifications: PushNotificationItem[];
  isSubmitting: boolean;
  onSubmitLiffTicket: (payload: CreateTicketPayload) => Promise<Ticket>;
}

export function LineLiffWebhookHub({
  technicians,
  tickets,
  logs,
  notifications,
  isSubmitting,
  onSubmitLiffTicket,
}: LineLiffWebhookHubProps) {
  const [lineDisplayName, setLineDisplayName] = useState('คุณธนัท (ลูกบ้านอาคาร C)');
  const [lineUserId, setLineUserId] = useState('Uline_liff_88412');
  const [phone, setPhone] = useState('089-441-7720');
  const [businessUnit, setBusinessUnit] = useState<BusinessUnit>('condo');
  const [title, setTitle] = useState('');
  const [address, setAddress] = useState('คอนโดพาร์ค วิว อาคาร C ชั้น 9 ถนนพระราม 4');
  const [lat, setLat] = useState(13.7246);
  const [lng, setLng] = useState(100.5582);
  const [priority, setPriority] = useState<TicketPriority>('high');
  const [compressedImage, setCompressedImage] = useState<CompressedImageResult | null>(null);
  const [lastCreatedTicket, setLastCreatedTicket] = useState<Ticket | null>(null);
  const [gpsLoading, setGpsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleGetGps = () => {
    if (!navigator.geolocation) {
      setErrorMsg('อุปกรณ์นี้ไม่รองรับการดึงพิกัด GPS');
      return;
    }
    setGpsLoading(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLat(Math.round(pos.coords.latitude * 10000) / 10000);
        setLng(Math.round(pos.coords.longitude * 10000) / 10000);
        setGpsLoading(false);
      },
      () => {
        setErrorMsg('ไม่สามารถอ่าน GPS ปัจจุบันได้ ใช้พิกัดเริ่มต้นแทน');
        setGpsLoading(false);
      },
      { timeout: 6000 }
    );
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !lineDisplayName.trim() || !phone.trim()) {
      setErrorMsg('กรุณากรอกอาการแจ้งซ่อม ชื่อ และเบอร์โทรติดต่อ');
      return;
    }

    setErrorMsg(null);
    // เลือกช่างที่ตรงสายธุรกิจอัตโนมัติ
    const matchedTech =
      technicians.find((t) => t.business_unit === businessUnit && t.status === 'available') ??
      technicians.find((t) => t.business_unit === businessUnit) ??
      technicians[0] ??
      null;

    const created = await onSubmitLiffTicket({
      title: title.trim(),
      description: `แจ้งซ่อมผ่าน LINE LIFF โดย ${lineDisplayName} (${lineUserId})`,
      business_unit: businessUnit,
      category:
        businessUnit === 'condo'
          ? 'งานซ่อมอาคารชุด (LINE LIFF)'
          : businessUnit === 'appliance'
          ? 'ซ่อมเครื่องใช้ไฟฟ้า (LINE LIFF)'
          : 'ซ่อมบำรุงโรงงาน (LINE LIFF)',
      priority,
      customer_name: lineDisplayName.trim(),
      customer_phone: phone.trim(),
      customer_line_id: lineUserId.trim(),
      location_address: address.trim(),
      lat,
      lng,
      technician_id: matchedTech?.id ?? null,
      scheduled_at: new Date(Date.now() + 90 * 60_000).toISOString(),
      compressedImage,
      source_channel: 'line_liff',
    });

    setLastCreatedTicket(created);
    // ล้างค่าฟอร์มแทนการรีโหลดหน้าเว็บ
    setTitle('');
    setCompressedImage(null);
  };

  const lineEvents = logs.filter((l) => l.line_notified).slice(0, 8);
  const lineNotifications = notifications
    .filter((n) => n.channel === 'line_messaging_api')
    .slice(0, 6);

  const previewTicket = lastCreatedTicket ?? tickets[0] ?? null;
  const previewTech = previewTicket?.technician_id
    ? technicians.find((t) => t.id === previewTicket.technician_id)
    : null;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left: LINE LIFF Mobile Intake Simulator */}
      <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-4 py-3.5 bg-[#06C755] text-white flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Smartphone className="w-5 h-5" />
            <div>
              <h2 className="text-sm font-semibold">LINE LIFF ฟอร์มแจ้งซ่อมลูกค้า</h2>
              <p className="text-[11px] text-white/90">
                ส่งข้อมูลเข้า Webhook → จ่ายงานช่างอัตโนมัติ
              </p>
            </div>
          </div>
          <span className="text-[11px] font-mono-tabular bg-black/15 px-2 py-0.5 rounded">
            LIFF 2.0
          </span>
        </div>

        <form onSubmit={handleSubmit} className="p-4 space-y-3.5">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                ชื่อโปรไฟล์ LINE
              </label>
              <input
                type="text"
                value={lineDisplayName}
                onChange={(e) => setLineDisplayName(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                LINE User ID
              </label>
              <input
                type="text"
                value={lineUserId}
                onChange={(e) => setLineUserId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-mono-tabular"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                ประเภทบริการ
              </label>
              <select
                value={businessUnit}
                onChange={(e) => setBusinessUnit(e.target.value as BusinessUnit)}
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm"
              >
                {(Object.keys(BUSINESS_UNIT_LABELS) as BusinessUnit[]).map((u) => (
                  <option key={u} value={u}>
                    {BUSINESS_UNIT_LABELS[u]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                เบอร์โทรติดต่อกลับ
              </label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm"
                required
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              อาการเสีย / ปัญหาที่พบ *
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="เช่น แอร์ไม่เย็นมีน้ำหยด / เครื่องซักผ้าไม่หมุน"
              className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm"
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                ความเร่งด่วน
              </label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as TicketPriority)}
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm"
              >
                <option value="low">ปกติ</option>
                <option value="medium">ปานกลาง</option>
                <option value="high">เร่งด่วน</option>
                <option value="urgent">ฉุกเฉินทันที</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                พิกัด GPS หน้างาน
              </label>
              <button
                type="button"
                onClick={handleGetGps}
                disabled={gpsLoading}
                className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-slate-50 hover:bg-slate-100 px-2.5 py-1.5 text-xs font-medium text-slate-700"
              >
                {gpsLoading ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <MapPin className="w-3.5 h-3.5 text-sky-600" />
                )}
                <span>
                  {lat.toFixed(3)}, {lng.toFixed(3)}
                </span>
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              สถานที่ / ห้อง / อาคาร
            </label>
            <input
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              ถ่ายภาพ/อัปโหลดภาพ (บีบอัดเล็กสุดอัตโนมัติ)
            </label>
            <CompressedImageUploader
              value={compressedImage}
              onChange={setCompressedImage}
              compact
            />
          </div>

          {errorMsg && (
            <p className="text-xs text-red-600 font-medium" role="alert">
              {errorMsg}
            </p>
          )}

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-[#06C755] hover:bg-[#05b34c] text-white text-sm font-semibold disabled:opacity-60 transition-colors"
          >
            {isSubmitting ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Send className="w-4 h-4" />
            )}
            <span>
              {isSubmitting
                ? 'กำลังส่งผ่าน Webhook & จ่ายงานช่าง...'
                : 'ส่งแจ้งซ่อมผ่าน LINE LIFF'}
            </span>
          </button>
        </form>
      </div>

      {/* Right: LINE Flex Message Preview & Live Webhook Logs */}
      <div className="lg:col-span-7 space-y-5">
        {/* LINE Chat Flex Message Preview */}
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <MessageSquare className="w-4 h-4 text-[#06C755]" />
              <h3 className="text-sm font-semibold text-slate-900">
                ตัวอย่างข้อความ LINE OA ที่ส่งกลับหาลูกค้าอัตโนมัติ
              </h3>
            </div>
            <span className="text-xs text-slate-500">LINE Messaging API Flex</span>
          </div>

          <div className="p-5 bg-[#849EBA]/25">
            {previewTicket ? (
              <div className="max-w-sm rounded-xl bg-white border border-slate-200 shadow-sm overflow-hidden">
                <div className="px-4 py-2.5 bg-slate-900 text-white flex items-center justify-between">
                  <span className="text-xs font-semibold">FixFlow Service Update</span>
                  <span className="text-[11px] font-mono-tabular text-sky-300">
                    {previewTicket.ticket_no}
                  </span>
                </div>
                <div className="p-4 space-y-2 text-xs">
                  <p className="text-sm font-semibold text-slate-900">
                    {previewTicket.title}
                  </p>
                  <div className="space-y-1 text-slate-600 pt-1 border-t border-slate-100">
                    <p>
                      ผู้รับบริการ: <strong className="text-slate-900">{previewTicket.customer_name}</strong>
                    </p>
                    <p>
                      กลุ่มงาน: <strong className="text-slate-900">{BUSINESS_UNIT_LABELS[previewTicket.business_unit]}</strong>
                    </p>
                    <p>
                      ช่างผู้ดูแล:{' '}
                      <strong className="text-slate-900">
                        {previewTech ? `${previewTech.full_name} (${previewTech.phone})` : 'กำลังจัดสรรช่าง'}
                      </strong>
                    </p>
                    <p>
                      สถานะล่าสุด:{' '}
                      <strong className="text-emerald-700">{previewTicket.status_code}</strong>
                    </p>
                  </div>
                </div>
                <div className="px-4 py-2 bg-slate-50 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
                  <span>ส่งถึง: {previewTicket.customer_line_id ?? 'LINE User'}</span>
                  <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
                    <CheckCheck className="w-3.5 h-3.5" />
                    Read
                  </span>
                </div>
              </div>
            ) : (
              <p className="text-xs text-slate-600">ยังไม่มีรายการแจ้งซ่อมสำหรับแสดงตัวอย่าง</p>
            )}
          </div>
        </div>

        {/* Webhook Event Stream */}
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Webhook className="w-4 h-4 text-sky-600" />
              <h3 className="text-sm font-semibold text-slate-900">
                บันทึกการทำงาน Webhook & LINE Auto-Sync ล่าสุด
              </h3>
            </div>
            <span className="text-xs text-slate-500 tabular-nums">
              {lineEvents.length + lineNotifications.length} รายการ
            </span>
          </div>

          <div className="divide-y divide-slate-200 max-h-[340px] overflow-y-auto">
            {lineEvents.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500">
                ยังไม่มีประวัติ Webhook — ทดลองส่งแจ้งซ่อมผ่านฟอร์ม LINE LIFF ด้านซ้ายได้เลย
              </div>
            ) : (
              lineEvents.map((ev) => (
                <div key={ev.id} className="p-3.5 text-xs space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono-tabular font-semibold text-slate-900">
                      {ev.action_type} · status: {ev.status_code}
                    </span>
                    <span className="text-slate-500 tabular-nums">
                      {new Date(ev.created_at).toLocaleString('th-TH')}
                    </span>
                  </div>
                  <p className="text-slate-700">{ev.message}</p>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
