import { useState, type FormEvent } from 'react';
import { Loader2, MapPin, X } from 'lucide-react';
import {
  BUSINESS_UNIT_LABELS,
  PRIORITY_LABELS,
  type BusinessUnit,
  type Technician,
  type TicketPriority,
} from '../types/service';
import type { CompressedImageResult } from '../utils/imageCompressor';
import { CompressedImageUploader } from './CompressedImageUploader';

export interface CreateTicketPayload {
  title: string;
  description: string;
  business_unit: BusinessUnit;
  category: string;
  priority: TicketPriority;
  customer_name: string;
  customer_phone: string;
  customer_line_id: string;
  location_address: string;
  lat: number;
  lng: number;
  technician_id: string | null;
  scheduled_at: string;
  compressedImage: CompressedImageResult | null;
  source_channel: 'web' | 'line_liff' | 'call_center';
}

interface TicketCreateModalProps {
  isOpen: boolean;
  onClose: () => void;
  technicians: Technician[];
  isSubmitting: boolean;
  onSubmit: (payload: CreateTicketPayload) => Promise<void>;
}

const LOCATION_PRESETS: Record<BusinessUnit, { label: string; address: string; lat: number; lng: number }> = {
  condo: {
    label: 'สุขุมวิท 21 (อโศก)',
    address: 'คอนโด เดอะ เมโทร อโศก อาคาร A สุขุมวิท 21 เขตวัฒนา กทม.',
    lat: 13.7438,
    lng: 100.5624,
  },
  appliance: {
    label: 'ลาดพร้าว / วังทองหลาง',
    address: 'ซอยลาดพร้าว 71 แขวงสะพานสอง เขตวังทองหลาง กทม.',
    lat: 13.7885,
    lng: 100.6088,
  },
  factory: {
    label: 'นิคมอุตสาหกรรมลาดกระบัง',
    address: 'นิคมอุตสาหกรรมลาดกระบัง โซน 3 ถนนฉลองกรุง กทม.',
    lat: 13.7292,
    lng: 100.7854,
  },
};

const CATEGORIES_BY_UNIT: Record<BusinessUnit, string[]> = {
  condo: ['ระบบปรับอากาศอาคารชุด', 'ระบบประปาและสุขาภิบาล', 'ระบบไฟฟ้าและลิฟต์โดยสาร', 'งานโครงสร้างและฝ้าเพดาน'],
  appliance: ['เครื่องซักผ้า / อบผ้า', 'ตู้เย็น / ตู้แช่', 'เครื่องปรับอากาศบ้าน', 'เครื่องทำน้ำอุ่น / ไมโครเวฟ'],
  factory: ['ปั๊มอุตสาหกรรม & ระบบท่อ', 'ตู้ควบคุมไฟฟ้า MDB / Inverter', 'ระบบลม Chiller & Compressor', 'สายพานลำเลียงและมอเตอร์'],
};

export function TicketCreateModal({
  isOpen,
  onClose,
  technicians,
  isSubmitting,
  onSubmit,
}: TicketCreateModalProps) {
  const [businessUnit, setBusinessUnit] = useState<BusinessUnit>('condo');
  const [category, setCategory] = useState(CATEGORIES_BY_UNIT.condo[0]);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState<TicketPriority>('medium');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerLineId, setCustomerLineId] = useState('');
  const [locationAddress, setLocationAddress] = useState(LOCATION_PRESETS.condo.address);
  const [lat, setLat] = useState<number>(LOCATION_PRESETS.condo.lat);
  const [lng, setLng] = useState<number>(LOCATION_PRESETS.condo.lng);
  const [technicianId, setTechnicianId] = useState<string>('');
  const [scheduledHoursLater, setScheduledHoursLater] = useState<number>(2);
  const [compressedImage, setCompressedImage] = useState<CompressedImageResult | null>(null);
  const [geoLoading, setGeoLoading] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleUnitChange = (unit: BusinessUnit) => {
    setBusinessUnit(unit);
    setCategory(CATEGORIES_BY_UNIT[unit][0]);
    const preset = LOCATION_PRESETS[unit];
    setLocationAddress(preset.address);
    setLat(preset.lat);
    setLng(preset.lng);
  };

  const resetForm = () => {
    setBusinessUnit('condo');
    setCategory(CATEGORIES_BY_UNIT.condo[0]);
    setTitle('');
    setDescription('');
    setPriority('medium');
    setCustomerName('');
    setCustomerPhone('');
    setCustomerLineId('');
    setLocationAddress(LOCATION_PRESETS.condo.address);
    setLat(LOCATION_PRESETS.condo.lat);
    setLng(LOCATION_PRESETS.condo.lng);
    setTechnicianId('');
    setScheduledHoursLater(2);
    setCompressedImage(null);
    setFormError(null);
  };

  const handleUseCurrentGps = () => {
    if (!navigator.geolocation) {
      setFormError('เบราว์เซอร์นี้ไม่รองรับการดึงพิกัด GPS');
      return;
    }
    setGeoLoading(true);
    setFormError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLat(Math.round(pos.coords.latitude * 10000) / 10000);
        setLng(Math.round(pos.coords.longitude * 10000) / 10000);
        setGeoLoading(false);
      },
      () => {
        setFormError('ไม่สามารถเข้าถึงตำแหน่งปัจจุบันได้ กรุณาใช้พิกัดแนะนำหรือกรอกพิกัดเอง');
        setGeoLoading(false);
      },
      { timeout: 6000 }
    );
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !customerName.trim() || !customerPhone.trim()) {
      setFormError('กรุณากรอกหัวข้อแจ้งซ่อม ชื่อผู้แจ้ง และเบอร์โทรศัพท์ให้ครบถ้วน');
      return;
    }

    setFormError(null);
    const scheduledAt = new Date(Date.now() + scheduledHoursLater * 3600_000).toISOString();

    await onSubmit({
      title: title.trim(),
      description: description.trim() || title.trim(),
      business_unit: businessUnit,
      category,
      priority,
      customer_name: customerName.trim(),
      customer_phone: customerPhone.trim(),
      customer_line_id: customerLineId.trim() || `Uline_${Date.now().toString().slice(-6)}`,
      location_address: locationAddress.trim(),
      lat,
      lng,
      technician_id: technicianId || null,
      scheduled_at: scheduledAt,
      compressedImage,
      source_channel: 'web',
    });

    resetForm();
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 overflow-y-auto">
      <div className="w-full max-w-2xl rounded-xl bg-white border border-slate-200 shadow-xl overflow-hidden my-auto max-h-[92vh] flex flex-col">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 bg-white">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">เปิดใบแจ้งซ่อมใหม่</h2>
            <p className="text-xs text-slate-500">
              บันทึกข้อมูลลง Supabase พร้อมบีบอัดภาพและตั้งเวลาแจ้งเตือนอัตโนมัติ
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              resetForm();
              onClose();
            }}
            className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-800 transition-colors"
            aria-label="ปิดหน้าต่าง"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5 overflow-y-auto">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                กลุ่มธุรกิจบริการ
              </label>
              <select
                value={businessUnit}
                onChange={(e) => handleUnitChange(e.target.value as BusinessUnit)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-sky-500 focus:outline-none"
              >
                {(Object.keys(BUSINESS_UNIT_LABELS) as BusinessUnit[]).map((unit) => (
                  <option key={unit} value={unit}>
                    {BUSINESS_UNIT_LABELS[unit]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                หมวดหมู่งานซ่อม
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-sky-500 focus:outline-none"
              >
                {CATEGORIES_BY_UNIT[businessUnit].map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              หัวข้อปัญหาที่แจ้งซ่อม *
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="เช่น แอร์โถงลิฟต์ชั้น 8 น้ำหยด หรือ ปั๊มน้ำไลน์ 2 แรงดันตก"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-sky-500 focus:outline-none"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              รายละเอียดอาการเพิ่มเติม
            </label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="ระบุอาการ รหัส Error หรือข้อควรระวังหน้างาน..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-sky-500 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                ชื่อผู้แจ้ง / หน่วยงาน *
              </label>
              <input
                type="text"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="เช่น คุณสมชาย / นิติฯ"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-sky-500 focus:outline-none"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                เบอร์โทรศัพท์ *
              </label>
              <input
                type="tel"
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                placeholder="08x-xxx-xxxx"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-sky-500 focus:outline-none"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                LINE User ID (รับแจ้งเตือน)
              </label>
              <input
                type="text"
                value={customerLineId}
                onChange={(e) => setCustomerLineId(e.target.value)}
                placeholder="อัตโนมัติหากเว้นว่าง"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-sky-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                ความเร่งด่วน
              </label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as TicketPriority)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-sky-500 focus:outline-none"
              >
                {(Object.keys(PRIORITY_LABELS) as TicketPriority[]).map((p) => (
                  <option key={p} value={p}>
                    {PRIORITY_LABELS[p]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                มอบหมายช่างภาคสนาม
              </label>
              <select
                value={technicianId}
                onChange={(e) => setTechnicianId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-sky-500 focus:outline-none"
              >
                <option value="">รอจัดคิวช่างอัตโนมัติ</option>
                {technicians.map((tech) => (
                  <option key={tech.id} value={tech.id}>
                    {tech.full_name} ({BUSINESS_UNIT_LABELS[tech.business_unit]})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                เวลานัดหมายเข้าซ่อม
              </label>
              <select
                value={scheduledHoursLater}
                onChange={(e) => setScheduledHoursLater(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-sky-500 focus:outline-none"
              >
                <option value={1}>ภายใน 1 ชั่วโมง</option>
                <option value={2}>ภายใน 2 ชั่วโมง</option>
                <option value={4}>ภายใน 4 ชั่วโมง</option>
                <option value={24}>วันพรุ่งนี้</option>
              </select>
            </div>
          </div>

          <div className="space-y-2 rounded-lg border border-slate-200 p-3.5 bg-slate-50/70">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span className="text-xs font-medium text-slate-700">
                สถานที่หน้างานและพิกัด GPS
              </span>
              <button
                type="button"
                onClick={handleUseCurrentGps}
                disabled={geoLoading}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-sky-700 hover:text-sky-800 px-2.5 py-1 rounded-md bg-white border border-slate-200"
              >
                {geoLoading ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <MapPin className="w-3.5 h-3.5" />
                )}
                <span>ใช้พิกัด GPS ปัจจุบัน</span>
              </button>
            </div>
            <input
              type="text"
              value={locationAddress}
              onChange={(e) => setLocationAddress(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-sky-500 focus:outline-none"
            />
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">Latitude</label>
                <input
                  type="number"
                  step="0.0001"
                  value={lat}
                  onChange={(e) => setLat(Number(e.target.value))}
                  className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-mono-tabular text-slate-800"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">Longitude</label>
                <input
                  type="number"
                  step="0.0001"
                  value={lng}
                  onChange={(e) => setLng(Number(e.target.value))}
                  className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-mono-tabular text-slate-800"
                />
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              อัปโหลดรูปภาพความเสียหาย (บีบอัดขนาดอัตโนมัติ)
            </label>
            <CompressedImageUploader
              value={compressedImage}
              onChange={setCompressedImage}
              compact
            />
          </div>

          {formError && (
            <p className="text-xs font-medium text-red-600" role="alert">
              {formError}
            </p>
          )}

          <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-200">
            <button
              type="button"
              onClick={() => {
                resetForm();
                onClose();
              }}
              className="px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100 rounded-lg transition-colors whitespace-nowrap"
            >
              ยกเลิก
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex items-center gap-2 px-5 py-2 text-sm font-medium text-white bg-sky-600 hover:bg-sky-700 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap"
            >
              {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>{isSubmitting ? 'กำลังบันทึกและแจ้งเตือน...' : 'บันทึกใบแจ้งซ่อม'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
