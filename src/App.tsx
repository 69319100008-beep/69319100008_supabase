import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BellRing,
  CheckCircle2,
  Database,
  LayoutDashboard,
  Loader2,
  MapPin,
  Menu,
  MessageSquareCode,
  Plus,
  Wrench,
  X,
} from 'lucide-react';
import { DatabaseSqlPanel } from './components/DatabaseSqlPanel';
import { FieldServiceMapView } from './components/FieldServiceMapView';
import { LineLiffWebhookHub } from './components/LineLiffWebhookHub';
import { OverviewDashboard } from './components/OverviewDashboard';
import { PushNotificationCenter } from './components/PushNotificationCenter';
import { TicketCreateModal, type CreateTicketPayload } from './components/TicketCreateModal';
import { TicketDetailDrawer } from './components/TicketDetailDrawer';
import {
  fetchWorkspaceData,
  generateUuid,
  persistNotificationCreateOrSend,
  persistTechnicianPosition,
  persistTicketDelete,
  persistTicketInsert,
  persistTicketUpdate,
  seedSampleData,
  uploadCompressedTicketImage,
  type WorkspaceSnapshot,
} from './services/dataService';
import type {
  AppSection,
  PushNotificationItem,
  Technician,
  Ticket,
  TicketLog,
  TicketStatusCode,
} from './types/service';

interface ToastBanner {
  id: number;
  type: 'success' | 'info' | 'error';
  text: string;
}

const NAV_ITEMS: {
  id: AppSection;
  label: string;
  subtitle: string;
  icon: typeof LayoutDashboard;
}[] = [
  {
    id: 'overview',
    label: 'แดชบอร์ดภาพรวม',
    subtitle: 'ติดตามสถานะใบแจ้งซ่อมทุกสายงาน',
    icon: LayoutDashboard,
  },
  {
    id: 'field_map',
    label: 'ช่างภาคสนาม & GPS',
    subtitle: 'แผนที่นำทางและอัปเดตงานหน้างาน',
    icon: MapPin,
  },
  {
    id: 'line_liff',
    label: 'LINE LIFF & Webhook',
    subtitle: 'รับแจ้งซ่อมและซิงค์สถานะ LINE OA',
    icon: MessageSquareCode,
  },
  {
    id: 'notifications',
    label: 'Push Notification',
    subtitle: 'เตือนเวลานัดหมายช่างและลูกค้า',
    icon: BellRing,
  },
  {
    id: 'database_sql',
    label: 'ฐานข้อมูล & SQL',
    subtitle: 'สคริปต์ Supabase, RLS และ Seed Data',
    icon: Database,
  },
];

export default function App() {
  const [activeSection, setActiveSection] = useState<AppSection>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [snapshot, setSnapshot] = useState<WorkspaceSnapshot>({
    statuses: [],
    technicians: [],
    tickets: [],
    logs: [],
    notifications: [],
    sourceMode: 'local_fallback',
    connectionMessage: 'กำลังเชื่อมต่อฐานข้อมูล...',
  });

  const [isLoading, setIsLoading] = useState(true);
  const [isSeeding, setIsSeeding] = useState(false);
  const [isSubmittingTicket, setIsSubmittingTicket] = useState(false);
  const [busyTicketId, setBusyTicketId] = useState<string | null>(null);
  const [busyNotificationId, setBusyNotificationId] = useState<string | null>(null);

  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [inspectedTicketId, setInspectedTicketId] = useState<string | null>(null);
  const [mapFocusTicketId, setMapFocusTicketId] = useState<string | null>(null);
  const [customAnonKey, setCustomAnonKey] = useState('');
  const [toast, setToast] = useState<ToastBanner | null>(null);

  const notify = useCallback((type: ToastBanner['type'], text: string) => {
    const id = Date.now();
    setToast({ id, type, text });
    setTimeout(() => {
      setToast((prev) => (prev?.id === id ? null : prev));
    }, 4500);
  }, []);

  const loadData = useCallback(
    async (keyOverride?: string) => {
      setIsLoading(true);
      try {
        const data = await fetchWorkspaceData(keyOverride ?? customAnonKey);
        setSnapshot(data);
      } finally {
        setIsLoading(false);
      }
    },
    [customAnonKey]
  );

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const inspectedTicket = useMemo(
    () => snapshot.tickets.find((t) => t.id === inspectedTicketId) ?? null,
    [snapshot.tickets, inspectedTicketId]
  );

  const handleSeedSampleData = async () => {
    setIsSeeding(true);
    try {
      const res = await seedSampleData(customAnonKey);
      setSnapshot(res.snapshot);
      notify(res.ok ? 'success' : 'info', res.message);
    } finally {
      setIsSeeding(false);
    }
  };

  const handleCreateTicket = async (payload: CreateTicketPayload): Promise<Ticket> => {
    setIsSubmittingTicket(true);
    try {
      let finalImageUrl: string | null = null;
      let finalImageSizeKb: number | null = null;

      if (payload.compressedImage) {
        const uploaded = await uploadCompressedTicketImage(
          payload.compressedImage.file,
          payload.compressedImage.dataUrl,
          customAnonKey
        );
        finalImageUrl = uploaded.url;
        finalImageSizeKb = payload.compressedImage.compressedSizeKb;
      }

      const nowIso = new Date().toISOString();
      const ticketNo = `TK-2026-${Math.floor(200 + Math.random() * 799)}`;
      const initialStatus: TicketStatusCode = payload.technician_id ? 'assigned' : 'new';
      const ticketId = generateUuid();

      const newTicket: Ticket = {
        id: ticketId,
        ticket_no: ticketNo,
        title: payload.title,
        description: payload.description,
        business_unit: payload.business_unit,
        category: payload.category,
        priority: payload.priority,
        status_code: initialStatus,
        customer_name: payload.customer_name,
        customer_phone: payload.customer_phone,
        customer_line_id: payload.customer_line_id,
        location_address: payload.location_address,
        lat: payload.lat,
        lng: payload.lng,
        image_url: finalImageUrl,
        image_size_kb: finalImageSizeKb,
        technician_id: payload.technician_id,
        scheduled_at: payload.scheduled_at,
        source_channel: payload.source_channel,
        created_at: nowIso,
        updated_at: nowIso,
      };

      const assignedTech = payload.technician_id
        ? snapshot.technicians.find((t) => t.id === payload.technician_id)
        : null;

      const logEntry: TicketLog = {
        id: generateUuid(),
        ticket_id: ticketId,
        action_type: payload.source_channel === 'line_liff' ? 'LINE_LIFF_INTAKE' : 'WEB_TICKET_CREATE',
        status_code: initialStatus,
        message: `${
          payload.source_channel === 'line_liff' ? 'รับแจ้งซ่อมผ่าน LINE LIFF' : 'เปิดใบแจ้งซ่อมใหม่'
        }${assignedTech ? ` → มอบหมายช่าง ${assignedTech.full_name} อัตโนมัติ` : ''}`,
        line_notified: true,
        created_at: nowIso,
      };

      const createdNotifications: PushNotificationItem[] = [
        {
          id: generateUuid(),
          ticket_id: ticketId,
          target_role: 'customer',
          recipient_name: payload.customer_name,
          recipient_line_id: payload.customer_line_id,
          channel: 'line_messaging_api',
          title: `ยืนยันรับแจ้งซ่อม ${ticketNo}`,
          body: `ระบบได้รับเรื่อง "${payload.title}" แล้ว${
            assignedTech ? ` ช่าง ${assignedTech.full_name} จะเข้าดำเนินการตามเวลานัดหมาย` : ''
          }`,
          scheduled_for: nowIso,
          delivery_status: 'sent',
          sent_at: nowIso,
          created_at: nowIso,
        },
      ];

      if (assignedTech) {
        createdNotifications.push({
          id: generateUuid(),
          ticket_id: ticketId,
          target_role: 'technician',
          recipient_name: assignedTech.full_name,
          recipient_line_id: assignedTech.line_user_id,
          channel: 'tech_app_push',
          title: `งานซ่อมใหม่ ${ticketNo} (${payload.title})`,
          body: `สถานที่: ${payload.location_address}`,
          scheduled_for: payload.scheduled_at,
          delivery_status: 'scheduled',
          sent_at: null,
          created_at: nowIso,
        });
      }

      const nextSnapshot = await persistTicketInsert(
        newTicket,
        logEntry,
        createdNotifications,
        snapshot,
        customAnonKey
      );
      setSnapshot(nextSnapshot);
      notify('success', `บันทึกใบงาน ${ticketNo} และส่งแจ้งเตือน LINE เรียบร้อยแล้ว`);
      return newTicket;
    } finally {
      setIsSubmittingTicket(false);
    }
  };

  const handleStatusChange = async (ticket: Ticket, nextStatus: TicketStatusCode) => {
    setBusyTicketId(ticket.id);
    try {
      const statusLabel =
        snapshot.statuses.find((s) => s.code === nextStatus)?.label_th ?? nextStatus;
      const tech = ticket.technician_id
        ? snapshot.technicians.find((t) => t.id === ticket.technician_id)
        : null;
      const nowIso = new Date().toISOString();

      const log: TicketLog = {
        id: generateUuid(),
        ticket_id: ticket.id,
        action_type: 'STATUS_SYNC',
        status_code: nextStatus,
        message: `อัปเดตสถานะเป็น "${statusLabel}"${
          tech ? ` โดยช่าง ${tech.full_name}` : ''
        } — ส่ง LINE Flex แจ้งลูกค้าอัตโนมัติ`,
        line_notified: true,
        created_at: nowIso,
      };

      const lineNotification: PushNotificationItem = {
        id: generateUuid(),
        ticket_id: ticket.id,
        target_role: 'customer',
        recipient_name: ticket.customer_name,
        recipient_line_id: ticket.customer_line_id,
        channel: 'line_messaging_api',
        title: `อัปเดตสถานะงาน ${ticket.ticket_no}: ${statusLabel}`,
        body: `รายการ "${ticket.title}" เปลี่ยนสถานะเป็น ${statusLabel}${
          tech ? ` (ผู้ดูแล: ${tech.full_name})` : ''
        }`,
        scheduled_for: nowIso,
        delivery_status: 'sent',
        sent_at: nowIso,
        created_at: nowIso,
      };

      const nextSnapshot = await persistTicketUpdate(
        ticket.id,
        { status_code: nextStatus },
        log,
        lineNotification,
        snapshot,
        customAnonKey
      );
      setSnapshot(nextSnapshot);
      notify('success', `อัปเดตสถานะ ${ticket.ticket_no} เป็น "${statusLabel}" และแจ้ง LINE ลูกค้าแล้ว`);
    } finally {
      setBusyTicketId(null);
    }
  };

  const handleAssignTechnician = async (ticket: Ticket, techId: string | null) => {
    setBusyTicketId(ticket.id);
    try {
      const tech = techId ? snapshot.technicians.find((t) => t.id === techId) : null;
      const nextStatus: TicketStatusCode =
        techId && ticket.status_code === 'new' ? 'assigned' : ticket.status_code;
      const nowIso = new Date().toISOString();

      const log: TicketLog = {
        id: generateUuid(),
        ticket_id: ticket.id,
        action_type: 'DISPATCH_TECH',
        status_code: nextStatus,
        message: tech
          ? `มอบหมายช่าง ${tech.full_name} รับผิดชอบงาน ${ticket.ticket_no}`
          : `ยกเลิกการมอบหมายช่างสำหรับ ${ticket.ticket_no}`,
        line_notified: Boolean(tech),
        created_at: nowIso,
      };

      const techPush: PushNotificationItem | null = tech
        ? {
            id: generateUuid(),
            ticket_id: ticket.id,
            target_role: 'technician',
            recipient_name: tech.full_name,
            recipient_line_id: tech.line_user_id,
            channel: 'tech_app_push',
            title: `ได้รับมอบหมายงานใหม่ ${ticket.ticket_no}`,
            body: `${ticket.title} · ${ticket.location_address}`,
            scheduled_for: nowIso,
            delivery_status: 'sent',
            sent_at: nowIso,
            created_at: nowIso,
          }
        : null;

      const nextSnapshot = await persistTicketUpdate(
        ticket.id,
        { technician_id: techId, status_code: nextStatus },
        log,
        techPush,
        snapshot,
        customAnonKey
      );
      setSnapshot(nextSnapshot);
      notify(
        'success',
        tech
          ? `มอบหมายงานให้ ${tech.full_name} พร้อมส่ง Push Notification แล้ว`
          : 'ถอดชื่อช่างออกจากใบงานแล้ว'
      );
    } finally {
      setBusyTicketId(null);
    }
  };

  const handleDeleteTicket = async (ticketId: string) => {
    setBusyTicketId(ticketId);
    try {
      const nextSnapshot = await persistTicketDelete(ticketId, snapshot, customAnonKey);
      setSnapshot(nextSnapshot);
      notify('info', 'ลบใบแจ้งซ่อมเรียบร้อยแล้ว');
    } finally {
      setBusyTicketId(null);
    }
  };

  const handleSimulateMoveTech = async (tech: Technician, targetTicket: Ticket) => {
    const nextLat = Math.round((tech.current_lat + (targetTicket.lat - tech.current_lat) * 0.35) * 10000) / 10000;
    const nextLng = Math.round((tech.current_lng + (targetTicket.lng - tech.current_lng) * 0.35) * 10000) / 10000;
    const nextSnapshot = await persistTechnicianPosition(
      tech.id,
      nextLat,
      nextLng,
      'en_route',
      snapshot,
      customAnonKey
    );
    setSnapshot(nextSnapshot);
    notify('info', `อัปเดตพิกัด GPS ล่าสุดของช่าง ${tech.full_name} เรียบร้อย`);
  };

  const handleCreateNotification = async (params: {
    ticketId: string | null;
    targetRole: 'technician' | 'customer';
    sendBoth: boolean;
    title: string;
    body: string;
    minutesAhead: number;
    sendImmediately: boolean;
  }) => {
    const ticket = params.ticketId
      ? snapshot.tickets.find((t) => t.id === params.ticketId) ?? null
      : null;
    const tech = ticket?.technician_id
      ? snapshot.technicians.find((t) => t.id === ticket.technician_id) ?? null
      : snapshot.technicians[0] ?? null;

    const nowIso = new Date().toISOString();
    const scheduledFor = params.sendImmediately
      ? nowIso
      : new Date(Date.now() + params.minutesAhead * 60_000).toISOString();
    const deliveryStatus = params.sendImmediately ? 'sent' : 'scheduled';

    let workingSnapshot = snapshot;
    const roles: ('technician' | 'customer')[] = params.sendBoth
      ? ['technician', 'customer']
      : [params.targetRole];

    for (const role of roles) {
      const item: PushNotificationItem = {
        id: generateUuid(),
        ticket_id: params.ticketId,
        target_role: role,
        recipient_name:
          role === 'technician'
            ? tech?.full_name ?? 'ทีมช่างภาคสนาม'
            : ticket?.customer_name ?? 'ลูกค้าผู้แจ้งซ่อม',
        recipient_line_id:
          role === 'technician'
            ? tech?.line_user_id ?? null
            : ticket?.customer_line_id ?? null,
        channel: role === 'technician' ? 'tech_app_push' : 'line_messaging_api',
        title: params.title,
        body: params.body,
        scheduled_for: scheduledFor,
        delivery_status: deliveryStatus,
        sent_at: params.sendImmediately ? nowIso : null,
        created_at: nowIso,
      };
      workingSnapshot = await persistNotificationCreateOrSend(
        item,
        false,
        workingSnapshot,
        customAnonKey
      );
    }

    setSnapshot(workingSnapshot);
    notify(
      'success',
      params.sendImmediately
        ? 'ส่ง Push Notification เรียบร้อยแล้ว'
        : `ตั้งเวลาแจ้งเตือนล่วงหน้า ${params.minutesAhead} นาทีแล้ว`
    );
  };

  const handleDispatchScheduledNotification = async (item: PushNotificationItem) => {
    setBusyNotificationId(item.id);
    try {
      const updated: PushNotificationItem = {
        ...item,
        delivery_status: 'sent',
        sent_at: new Date().toISOString(),
      };
      const nextSnapshot = await persistNotificationCreateOrSend(
        updated,
        true,
        snapshot,
        customAnonKey
      );
      setSnapshot(nextSnapshot);
      notify('success', `ส่งแจ้งเตือนถึง ${item.recipient_name} สำเร็จแล้ว`);
    } finally {
      setBusyNotificationId(null);
    }
  };

  const currentNavMeta = NAV_ITEMS.find((n) => n.id === activeSection) ?? NAV_ITEMS[0];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col lg:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-white border-r border-slate-200 z-30">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-sky-600 text-white flex items-center justify-center shrink-0">
            <Wrench className="w-4 h-4" />
          </div>
          <span className="text-base font-bold tracking-tight text-slate-900 whitespace-nowrap">
            FixFlow Service
          </span>
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveSection(item.id)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-left transition-colors ${
                  active
                    ? 'bg-sky-50 text-sky-800 font-semibold'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 font-medium'
                }`}
              >
                <Icon
                  className={`w-4 h-4 shrink-0 ${active ? 'text-sky-600' : 'text-slate-400'}`}
                />
                <span className="text-sm whitespace-nowrap truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-200 text-xs text-slate-500 space-y-1">
          <p className="font-medium text-slate-700">
            {snapshot.sourceMode === 'supabase' ? 'Supabase Connected' : 'Local Preview Mode'}
          </p>
          <p className="tabular-nums">
            ใบงาน {snapshot.tickets.length} · ช่าง {snapshot.technicians.length}
          </p>
        </div>
      </aside>

      {/* Mobile Slide-Over Menu */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative w-72 max-w-[82vw] bg-white h-full border-r border-slate-200 flex flex-col z-10">
            <div className="px-4 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-md bg-sky-600 text-white flex items-center justify-center">
                  <Wrench className="w-4 h-4" />
                </div>
                <span className="text-base font-bold text-slate-900">FixFlow Service</span>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
                aria-label="ปิดเมนู"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 p-3 space-y-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = activeSection === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveSection(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-left text-sm ${
                      active
                        ? 'bg-sky-50 text-sky-800 font-semibold'
                        : 'text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Top Header */}
        <header className="sticky top-0 z-20 bg-white/95 backdrop-blur border-b border-slate-200 px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 -ml-2 rounded-lg text-slate-600 hover:bg-slate-100"
              aria-label="เปิดเมนู"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h1 className="text-sm sm:text-base font-semibold text-slate-900 truncate">
                {currentNavMeta.label}
              </h1>
              <p className="hidden sm:block text-xs text-slate-500 truncate">
                {currentNavMeta.subtitle}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {isLoading && <Loader2 className="w-4 h-4 animate-spin text-sky-600" />}
            <button
              type="button"
              onClick={() => setCreateModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-medium bg-sky-600 hover:bg-sky-700 text-white transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>เปิดใบแจ้งซ่อม</span>
            </button>
          </div>
        </header>

        {/* Inline Feedback Toast */}
        {toast && (
          <div className="px-4 sm:px-6 pt-4">
            <div
              role="status"
              className={`rounded-lg border px-4 py-2.5 text-xs sm:text-sm flex items-center justify-between gap-3 ${
                toast.type === 'success'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : toast.type === 'error'
                  ? 'bg-red-50 border-red-200 text-red-800'
                  : 'bg-sky-50 border-sky-200 text-sky-800'
              }`}
            >
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{toast.text}</span>
              </div>
              <button
                type="button"
                onClick={() => setToast(null)}
                className="text-xs underline shrink-0"
              >
                ปิด
              </button>
            </div>
          </div>
        )}

        {/* Active Workspace */}
        <main className="flex-1 p-4 sm:p-6 max-w-[1440px] w-full mx-auto">
          {activeSection === 'overview' && (
            <OverviewDashboard
              tickets={snapshot.tickets}
              technicians={snapshot.technicians}
              statuses={snapshot.statuses}
              isLoading={isLoading}
              onSelectTicket={(t) => setInspectedTicketId(t.id)}
              onOpenCreateModal={() => setCreateModalOpen(true)}
              onOpenMapForTicket={(ticketId) => {
                setMapFocusTicketId(ticketId);
                setActiveSection('field_map');
              }}
              onSeedSampleData={handleSeedSampleData}
              isSeeding={isSeeding}
            />
          )}

          {activeSection === 'field_map' && (
            <FieldServiceMapView
              tickets={snapshot.tickets}
              technicians={snapshot.technicians}
              statuses={snapshot.statuses}
              selectedTicketId={mapFocusTicketId}
              onSelectTicketId={(id) => setMapFocusTicketId(id)}
              onUpdateTicketStatus={handleStatusChange}
              onSimulateMoveTech={handleSimulateMoveTech}
              busyTicketId={busyTicketId}
            />
          )}

          {activeSection === 'line_liff' && (
            <LineLiffWebhookHub
              technicians={snapshot.technicians}
              tickets={snapshot.tickets}
              logs={snapshot.logs}
              notifications={snapshot.notifications}
              isSubmitting={isSubmittingTicket}
              onSubmitLiffTicket={handleCreateTicket}
            />
          )}

          {activeSection === 'notifications' && (
            <PushNotificationCenter
              tickets={snapshot.tickets}
              technicians={snapshot.technicians}
              notifications={snapshot.notifications}
              onCreateNotification={handleCreateNotification}
              onDispatchScheduled={handleDispatchScheduledNotification}
              busyNotificationId={busyNotificationId}
            />
          )}

          {activeSection === 'database_sql' && (
            <DatabaseSqlPanel
              sourceMode={snapshot.sourceMode}
              connectionMessage={snapshot.connectionMessage}
              customAnonKey={customAnonKey}
              onChangeCustomAnonKey={setCustomAnonKey}
              onTestConnection={() => loadData(customAnonKey)}
              onSeedSampleData={handleSeedSampleData}
              isLoading={isLoading}
              isSeeding={isSeeding}
            />
          )}
        </main>
      </div>

      {/* Create Ticket Modal */}
      <TicketCreateModal
        isOpen={createModalOpen}
        onClose={() => setCreateModalOpen(false)}
        technicians={snapshot.technicians}
        isSubmitting={isSubmittingTicket}
        onSubmit={async (payload) => {
          await handleCreateTicket(payload);
        }}
      />

      {/* Ticket Detail Drawer */}
      <TicketDetailDrawer
        ticket={inspectedTicket}
        statuses={snapshot.statuses}
        technicians={snapshot.technicians}
        logs={snapshot.logs}
        busyTicketId={busyTicketId}
        onClose={() => setInspectedTicketId(null)}
        onStatusChange={handleStatusChange}
        onAssignTechnician={handleAssignTechnician}
        onDeleteTicket={handleDeleteTicket}
        onOpenInMap={(ticketId) => {
          setMapFocusTicketId(ticketId);
          setActiveSection('field_map');
        }}
      />
    </div>
  );
}
