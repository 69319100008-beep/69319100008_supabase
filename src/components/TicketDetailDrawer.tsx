import { useState } from 'react';
import {
  CheckCircle2,
  Loader2,
  MapPin,
  MessageSquare,
  Phone,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import {
  BUSINESS_UNIT_LABELS,
  PRIORITY_LABELS,
  SOURCE_CHANNEL_LABELS,
  type Technician,
  type Ticket,
  type TicketLog,
  type TicketStatusCode,
  type TicketStatusDef,
} from '../types/service';
import { buildGoogleMapsDirectionUrl, formatCoord } from '../utils/geo';
import { SafeImage } from './SafeImage';

interface TicketDetailDrawerProps {
  ticket: Ticket | null;
  statuses: TicketStatusDef[];
  technicians: Technician[];
  logs: TicketLog[];
  busyTicketId: string | null;
  onClose: () => void;
  onStatusChange: (ticket: Ticket, nextStatus: TicketStatusCode) => Promise<void>;
  onAssignTechnician: (ticket: Ticket, techId: string | null) => Promise<void>;
  onDeleteTicket: (ticketId: string) => Promise<void>;
  onOpenInMap: (ticketId: string) => void;
}

export function TicketDetailDrawer({
  ticket,
  statuses,
  technicians,
  logs,
  busyTicketId,
  onClose,
  onStatusChange,
  onAssignTechnician,
  onDeleteTicket,
  onOpenInMap,
}: TicketDetailDrawerProps) {
  const [confirmDelete, setConfirmDelete] = useState(false);

  if (!ticket) return null;

  const isBusy = busyTicketId === ticket.id;
  const assignedTech = technicians.find((t) => t.id === ticket.technician_id) ?? null;
  const currentStatus = statuses.find((s) => s.code === ticket.status_code);
  const ticketLogs = logs.filter((l) => l.ticket_id === ticket.id);

  const navUrl = assignedTech
    ? buildGoogleMapsDirectionUrl(
        assignedTech.current_lat,
        assignedTech.current_lng,
        ticket.lat,
        ticket.lng
      )
    : `https://www.google.com/maps/search/?api=1&query=${ticket.lat},${ticket.lng}`;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/40">
      <div className="w-full max-w-xl bg-white h-full border-l border-slate-200 shadow-2xl flex flex-col">
        <div className="flex items-start justify-between gap-4 px-6 py-4 border-b border-slate-200">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs text-slate-500 font-mono-tabular">
              <span className="font-semibold text-slate-900">{ticket.ticket_no}</span>
              <span aria-hidden="true">·</span>
              <span>{BUSINESS_UNIT_LABELS[ticket.business_unit]}</span>
              <span aria-hidden="true">·</span>
              <span>{SOURCE_CHANNEL_LABELS[ticket.source_channel]}</span>
            </div>
            <h2 className="text-lg font-semibold text-slate-900 mt-1 leading-snug">
              {ticket.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => {
              setConfirmDelete(false);
              onClose();
            }}
            className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 shrink-0"
            aria-label="ปิดรายละเอียด"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          <div className="rounded-lg overflow-hidden border border-slate-200">
            <SafeImage
              src={ticket.image_url}
              alt={ticket.title}
              className="w-full h-52 object-cover"
              fallbackText="ไม่สามารถโหลดรูปภาพหน้างานได้"
              emptyText="ผู้แจ้งไม่ได้แนบรูปภาพประกอบ"
            />
            {ticket.image_size_kb && (
              <div className="px-3 py-2 bg-slate-50 border-t border-slate-200 text-xs text-slate-600 tabular-nums flex items-center justify-between">
                <span>ภาพถ่ายที่บีบอัดแล้วสำหรับจัดเก็บบน Cloud</span>
                <span className="font-medium text-slate-900">{ticket.image_size_kb} KB</span>
              </div>
            )}
          </div>

          <div className="space-y-2">
            <h3 className="text-sm font-semibold text-slate-900">รายละเอียดปัญหา</h3>
            <p className="text-sm text-slate-700 leading-relaxed">{ticket.description}</p>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 pt-1">
              <span>หมวดหมู่: {ticket.category}</span>
              <span aria-hidden="true">·</span>
              <span>ความเร่งด่วน: {PRIORITY_LABELS[ticket.priority]}</span>
              <span aria-hidden="true">·</span>
              <span>
                สถานะปัจจุบัน:{' '}
                <strong style={{ color: currentStatus?.color_hex ?? '#0f172a' }}>
                  {currentStatus?.label_th ?? ticket.status_code}
                </strong>
              </span>
            </div>
          </div>

          <div className="border-t border-slate-200 pt-5 space-y-3">
            <h3 className="text-sm font-semibold text-slate-900">
              อัปเดตสถานะงาน (ส่งแจ้งเตือนกลับ LINE ลูกค้าอัตโนมัติ)
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {statuses.map((st) => {
                const active = st.code === ticket.status_code;
                return (
                  <button
                    key={st.code}
                    type="button"
                    disabled={isBusy || active}
                    onClick={() => void onStatusChange(ticket, st.code)}
                    className={`flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50 disabled:opacity-60'
                    }`}
                  >
                    {isBusy && !active ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : active ? (
                      <CheckCircle2 className="w-3.5 h-3.5" />
                    ) : null}
                    <span>{st.label_th}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="border-t border-slate-200 pt-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900">ช่างผู้รับผิดชอบและพิกัดหน้างาน</h3>
              <button
                type="button"
                onClick={() => {
                  onOpenInMap(ticket.id);
                  onClose();
                }}
                className="text-xs font-medium text-sky-700 hover:text-sky-800 hover:underline whitespace-nowrap"
              >
                เปิดดูใน GPS Map View
              </button>
            </div>

            <div className="flex items-center gap-3">
              <UserCheck className="w-4 h-4 text-slate-500 shrink-0" />
              <select
                value={ticket.technician_id ?? ''}
                disabled={isBusy}
                onChange={(e) => void onAssignTechnician(ticket, e.target.value || null)}
                className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-sky-500 focus:outline-none"
              >
                <option value="">-- ยังไม่มอบหมายช่าง --</option>
                {technicians.map((tech) => (
                  <option key={tech.id} value={tech.id}>
                    {tech.full_name} ({tech.emp_code} · {tech.specialty})
                  </option>
                ))}
              </select>
            </div>

            <div className="rounded-lg border border-slate-200 p-3.5 bg-slate-50 space-y-2 text-xs text-slate-700">
              <div className="flex items-start gap-2">
                <MapPin className="w-4 h-4 text-sky-600 shrink-0 mt-0.5" />
                <div>
                  <p className="font-medium text-slate-900">{ticket.location_address}</p>
                  <p className="font-mono-tabular text-slate-500 mt-0.5">
                    GPS: {formatCoord(ticket.lat)}, {formatCoord(ticket.lng)}
                  </p>
                </div>
              </div>
              <div className="flex items-center justify-between pt-1 border-t border-slate-200">
                <div className="flex items-center gap-3">
                  <span className="inline-flex items-center gap-1">
                    <Phone className="w-3.5 h-3.5 text-slate-400" />
                    {ticket.customer_name} ({ticket.customer_phone})
                  </span>
                </div>
                <a
                  href={navUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-sky-700 font-medium hover:underline whitespace-nowrap"
                >
                  นำทาง Google Maps
                </a>
              </div>
            </div>
          </div>

          <div className="border-t border-slate-200 pt-5 space-y-3">
            <h3 className="text-sm font-semibold text-slate-900">
              บันทึกเหตุการณ์และการส่งแจ้งเตือน LINE ({ticketLogs.length})
            </h3>
            {ticketLogs.length === 0 ? (
              <p className="text-xs text-slate-500">ยังไม่มีประวัติการอัปเดตสถานะเพิ่มเติม</p>
            ) : (
              <ul className="space-y-2.5">
                {ticketLogs.map((log) => (
                  <li
                    key={log.id}
                    className="rounded-lg border border-slate-200 px-3.5 py-2.5 text-xs bg-white"
                  >
                    <div className="flex items-center justify-between gap-2 text-slate-500">
                      <span className="font-medium text-slate-800">{log.action_type}</span>
                      <span className="tabular-nums">
                        {new Date(log.created_at).toLocaleString('th-TH')}
                      </span>
                    </div>
                    <p className="text-slate-700 mt-1">{log.message}</p>
                    {log.line_notified && (
                      <div className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700">
                        <MessageSquare className="w-3 h-3" />
                        <span>ส่งอัปเดตเข้า LINE ผู้แจ้งแล้ว</span>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        <div className="px-6 py-3.5 border-t border-slate-200 bg-slate-50 flex items-center justify-between gap-3">
          {!confirmDelete ? (
            <button
              type="button"
              disabled={isBusy}
              onClick={() => setConfirmDelete(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50 rounded-lg transition-colors whitespace-nowrap"
            >
              <Trash2 className="w-4 h-4" />
              <span>ลบใบแจ้งซ่อม</span>
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <span className="text-xs text-red-700 font-medium">ยืนยันการลบข้อมูลนี้?</span>
              <button
                type="button"
                disabled={isBusy}
                onClick={async () => {
                  await onDeleteTicket(ticket.id);
                  setConfirmDelete(false);
                  onClose();
                }}
                className="px-3 py-1.5 text-xs font-medium bg-red-600 text-white rounded-md hover:bg-red-700"
              >
                {isBusy ? 'กำลังลบ...' : 'ยืนยันลบ'}
              </button>
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
                className="px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-200 rounded-md"
              >
                ยกเลิก
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => {
              setConfirmDelete(false);
              onClose();
            }}
            className="px-4 py-2 text-xs font-medium bg-white border border-slate-300 text-slate-700 rounded-lg hover:bg-slate-100 whitespace-nowrap"
          >
            ปิดหน้าต่าง
          </button>
        </div>
      </div>
    </div>
  );
}
