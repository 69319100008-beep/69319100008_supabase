import { useMemo, useState, type FormEvent } from 'react';
import { BellRing, CheckCircle2, Clock, Loader2, Send, Smartphone, Users } from 'lucide-react';
import type { PushNotificationItem, Technician, Ticket } from '../types/service';

interface PushNotificationCenterProps {
  tickets: Ticket[];
  technicians: Technician[];
  notifications: PushNotificationItem[];
  onCreateNotification: (params: {
    ticketId: string | null;
    targetRole: 'technician' | 'customer';
    sendBoth: boolean;
    title: string;
    body: string;
    minutesAhead: number;
    sendImmediately: boolean;
  }) => Promise<void>;
  onDispatchScheduled: (item: PushNotificationItem) => Promise<void>;
  busyNotificationId: string | null;
}

export function PushNotificationCenter({
  tickets,
  technicians,
  notifications,
  onCreateNotification,
  onDispatchScheduled,
  busyNotificationId,
}: PushNotificationCenterProps) {
  const [selectedTicketId, setSelectedTicketId] = useState<string>(tickets[0]?.id ?? '');
  const [targetMode, setTargetMode] = useState<'both' | 'technician' | 'customer'>('both');
  const [title, setTitle] = useState('แจ้งเตือนนัดหมายเข้าซ่อมหน้างาน');
  const [body, setBody] = useState('');
  const [minutesAhead, setMinutesAhead] = useState(30);
  const [sendImmediately, setSendImmediately] = useState(true);
  const [isCreating, setIsCreating] = useState(false);
  const [filterStatus, setFilterStatus] = useState<'all' | 'scheduled' | 'sent'>('all');

  const filteredList = useMemo(() => {
    if (filterStatus === 'all') return notifications;
    return notifications.filter((n) => n.delivery_status === filterStatus);
  }, [notifications, filterStatus]);

  const scheduledCount = notifications.filter((n) => n.delivery_status === 'scheduled').length;
  const sentCount = notifications.filter((n) => n.delivery_status === 'sent').length;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const ticket = tickets.find((t) => t.id === selectedTicketId);
    const tech = ticket?.technician_id
      ? technicians.find((tc) => tc.id === ticket.technician_id)
      : null;

    const autoBody =
      body.trim() ||
      (ticket
        ? `นัดหมายงาน ${ticket.ticket_no} (${ticket.title}) ณ ${ticket.location_address}${
            tech ? ` · ช่างผู้ดูแล: ${tech.full_name}` : ''
          }`
        : 'แจ้งเตือนกำหนดการนัดหมายเข้าตรวจสอบหน้างาน');

    setIsCreating(true);
    try {
      await onCreateNotification({
        ticketId: selectedTicketId || null,
        targetRole: targetMode === 'customer' ? 'customer' : 'technician',
        sendBoth: targetMode === 'both',
        title: title.trim() || 'แจ้งเตือนนัดหมายงานซ่อม',
        body: autoBody,
        minutesAhead,
        sendImmediately,
      });
      // ล้างค่าแทนการรีโหลดหน้าเว็บ
      setBody('');
    } finally {
      setIsCreating(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left: Appointment Reminder & Push Composer */}
      <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center gap-2.5">
          <BellRing className="w-5 h-5 text-sky-600" />
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              จัดการ Push Notification & เตือนเวลานัดหมาย
            </h2>
            <p className="text-xs text-slate-500">
              ส่งเข้าแอปช่างภาคสนาม และส่งแจ้งเตือนเข้า LINE ลูกค้าพร้อมกัน
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              อ้างอิงใบแจ้งซ่อม
            </label>
            <select
              value={selectedTicketId}
              onChange={(e) => setSelectedTicketId(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
            >
              <option value="">-- แจ้งเตือนทั่วไป (ไม่อ้างอิงใบงาน) --</option>
              {tickets.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.ticket_no} · {t.title}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              ช่องทางปลายทาง
            </label>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => setTargetMode('both')}
                className={`px-2.5 py-2 rounded-lg text-xs font-medium border transition-colors ${
                  targetMode === 'both'
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                }`}
              >
                แอปช่าง + LINE
              </button>
              <button
                type="button"
                onClick={() => setTargetMode('technician')}
                className={`px-2.5 py-2 rounded-lg text-xs font-medium border transition-colors ${
                  targetMode === 'technician'
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                }`}
              >
                เฉพาะแอปช่าง
              </button>
              <button
                type="button"
                onClick={() => setTargetMode('customer')}
                className={`px-2.5 py-2 rounded-lg text-xs font-medium border transition-colors ${
                  targetMode === 'customer'
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                }`}
              >
                เฉพาะ LINE ลูกค้า
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              หัวข้อแจ้งเตือน
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              ข้อความแจ้งเตือน (เว้นว่างเพื่อให้ระบบสร้างจากใบงานอัตโนมัติ)
            </label>
            <textarea
              rows={3}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="ระบุข้อความเตือนนัดหมาย หรือรายละเอียดเพิ่มเติม..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                รูปแบบการส่ง
              </label>
              <select
                value={sendImmediately ? 'now' : 'schedule'}
                onChange={(e) => setSendImmediately(e.target.value === 'now')}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="now">ส่งแจ้งเตือนทันที</option>
                <option value="schedule">ตั้งเวลาล่วงหน้า</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                เวลานัดหมายอีก (นาที)
              </label>
              <select
                value={minutesAhead}
                disabled={sendImmediately}
                onChange={(e) => setMinutesAhead(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm disabled:opacity-50"
              >
                <option value={15}>อีก 15 นาที</option>
                <option value={30}>อีก 30 นาที</option>
                <option value={60}>อีก 1 ชั่วโมง</option>
                <option value={120}>อีก 2 ชั่วโมง</option>
              </select>
            </div>
          </div>

          <button
            type="submit"
            disabled={isCreating}
            className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-sm font-medium disabled:opacity-60 transition-colors"
          >
            {isCreating ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Send className="w-4 h-4" />
            )}
            <span>
              {isCreating
                ? 'กำลังส่ง Push Notification...'
                : sendImmediately
                ? 'ส่ง Push Notification ทันที'
                : 'บันทึกตารางเตือนนัดหมาย'}
            </span>
          </button>
        </form>
      </div>

      {/* Right: Notification Queue & Delivery Log */}
      <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              รายการแจ้งเตือนนัดหมาย (แอปช่าง & LINE ลูกค้า)
            </h3>
            <p className="text-xs text-slate-500 tabular-nums">
              ส่งสำเร็จ {sentCount} · รอส่งตามกำหนด {scheduledCount}
            </p>
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => setFilterStatus('all')}
              className={`px-3 py-1 text-xs font-medium rounded-md transition-colors ${
                filterStatus === 'all' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
              }`}
            >
              ทั้งหมด ({notifications.length})
            </button>
            <button
              type="button"
              onClick={() => setFilterStatus('scheduled')}
              className={`px-3 py-1 text-xs font-medium rounded-md transition-colors ${
                filterStatus === 'scheduled'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600'
              }`}
            >
              รอส่ง ({scheduledCount})
            </button>
            <button
              type="button"
              onClick={() => setFilterStatus('sent')}
              className={`px-3 py-1 text-xs font-medium rounded-md transition-colors ${
                filterStatus === 'sent' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
              }`}
            >
              ส่งแล้ว ({sentCount})
            </button>
          </div>
        </div>

        <div className="divide-y divide-slate-200 max-h-[560px] overflow-y-auto">
          {filteredList.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              ไม่มีรายการแจ้งเตือนในหมวดนี้
            </div>
          ) : (
            filteredList.map((item) => {
              const isBusy = busyNotificationId === item.id;
              return (
                <div key={item.id} className="p-4 flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2 text-xs text-slate-500">
                      {item.channel === 'tech_app_push' ? (
                        <span className="inline-flex items-center gap-1 font-medium text-sky-700">
                          <Smartphone className="w-3.5 h-3.5" />
                          แอปช่างภาคสนาม
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 font-medium text-[#06C755]">
                          <Users className="w-3.5 h-3.5" />
                          LINE ลูกค้า
                        </span>
                      )}
                      <span aria-hidden="true">·</span>
                      <span className="font-medium text-slate-800">{item.recipient_name}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">
                        {new Date(item.scheduled_for).toLocaleString('th-TH')}
                      </span>
                    </div>

                    <p className="text-sm font-semibold text-slate-900">{item.title}</p>
                    <p className="text-xs text-slate-600 leading-relaxed">{item.body}</p>
                  </div>

                  <div className="shrink-0 flex items-center gap-2">
                    {item.delivery_status === 'sent' ? (
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
                        <CheckCircle2 className="w-4 h-4" />
                        <span>ส่งสำเร็จ</span>
                      </span>
                    ) : (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void onDispatchScheduled(item)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-amber-50 border border-amber-300 text-amber-800 hover:bg-amber-100 whitespace-nowrap"
                      >
                        {isBusy ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Clock className="w-3.5 h-3.5" />
                        )}
                        <span>ส่งทันที</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
