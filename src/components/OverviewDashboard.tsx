import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  Clock,
  Factory,
  Filter,
  Loader2,
  MapPin,
  Plus,
  Search,
  Tv,
  Wrench,
} from 'lucide-react';
import {
  BUSINESS_UNIT_LABELS,
  PRIORITY_LABELS,
  SOURCE_CHANNEL_LABELS,
  type BusinessUnit,
  type Technician,
  type Ticket,
  type TicketStatusCode,
  type TicketStatusDef,
} from '../types/service';
import { SafeImage } from './SafeImage';

interface OverviewDashboardProps {
  tickets: Ticket[];
  technicians: Technician[];
  statuses: TicketStatusDef[];
  isLoading: boolean;
  onSelectTicket: (ticket: Ticket) => void;
  onOpenCreateModal: () => void;
  onOpenMapForTicket: (ticketId: string) => void;
  onSeedSampleData: () => Promise<void>;
  isSeeding: boolean;
}

export function OverviewDashboard({
  tickets,
  technicians,
  statuses,
  isLoading,
  onSelectTicket,
  onOpenCreateModal,
  onOpenMapForTicket,
  onSeedSampleData,
  isSeeding,
}: OverviewDashboardProps) {
  const [unitFilter, setUnitFilter] = useState<'all' | BusinessUnit>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | TicketStatusCode>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const filteredTickets = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return tickets.filter((t) => {
      if (unitFilter !== 'all' && t.business_unit !== unitFilter) return false;
      if (statusFilter !== 'all' && t.status_code !== statusFilter) return false;
      if (!q) return true;
      return (
        t.ticket_no.toLowerCase().includes(q) ||
        t.title.toLowerCase().includes(q) ||
        t.customer_name.toLowerCase().includes(q) ||
        t.location_address.toLowerCase().includes(q)
      );
    });
  }, [tickets, unitFilter, statusFilter, searchQuery]);

  const metrics = useMemo(() => {
    const total = tickets.length;
    const openOrUrgent = tickets.filter(
      (t) => t.status_code === 'new' || t.status_code === 'assigned'
    ).length;
    const activeField = tickets.filter(
      (t) => t.status_code === 'en_route' || t.status_code === 'in_progress'
    ).length;
    const completed = tickets.filter((t) => t.status_code === 'completed').length;
    const urgentCount = tickets.filter(
      (t) => (t.priority === 'urgent' || t.priority === 'high') && t.status_code !== 'completed'
    ).length;

    return { total, openOrUrgent, activeField, completed, urgentCount };
  }, [tickets]);

  const unitCounts = useMemo(() => {
    return {
      condo: tickets.filter((t) => t.business_unit === 'condo').length,
      appliance: tickets.filter((t) => t.business_unit === 'appliance').length,
      factory: tickets.filter((t) => t.business_unit === 'factory').length,
    };
  }, [tickets]);

  const getStatusObj = (code: TicketStatusCode) =>
    statuses.find((s) => s.code === code) ?? {
      code,
      label_th: code,
      color_hex: '#64748B',
    };

  const getTechName = (techId: string | null) => {
    if (!techId) return 'รอจัดสรรช่าง';
    return technicians.find((t) => t.id === techId)?.full_name ?? 'ไม่พบข้อมูลช่าง';
  };

  return (
    <div className="space-y-6">
      {/* KPI Metrics Row */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>งานแจ้งซ่อมทั้งหมด</span>
            <Wrench className="w-4 h-4 text-slate-400" />
          </div>
          <p className="text-3xl font-semibold text-slate-900 tabular-nums mt-2">
            {metrics.total}
          </p>
          <p className="text-xs text-slate-500 mt-1 tabular-nums">
            คอนโด {unitCounts.condo} · เครื่องใช้ไฟฟ้า {unitCounts.appliance} · โรงงาน{' '}
            {unitCounts.factory}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>รอรับงาน / รอเข้าหน้างาน</span>
            <Clock className="w-4 h-4 text-amber-600" />
          </div>
          <p className="text-3xl font-semibold text-slate-900 tabular-nums mt-2">
            {metrics.openOrUrgent}
          </p>
          <p className="text-xs text-amber-700 mt-1 tabular-nums flex items-center gap-1">
            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
            <span>งานด่วน/ฉุกเฉินค้าง {metrics.urgentCount} รายการ</span>
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>ช่างกำลังเดินทาง / กำลังซ่อม</span>
            <MapPin className="w-4 h-4 text-sky-600" />
          </div>
          <p className="text-3xl font-semibold text-slate-900 tabular-nums mt-2">
            {metrics.activeField}
          </p>
          <p className="text-xs text-slate-500 mt-1 tabular-nums">
            ทีมช่างทั้งหมด {technicians.length} คนในพื้นที่
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>ปิดงานซ่อมเรียบร้อย</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-3xl font-semibold text-slate-900 tabular-nums mt-2">
            {metrics.completed}
          </p>
          <p className="text-xs text-emerald-700 mt-1">
            อัปเดตสถานะกลับ LINE ลูกค้าอัตโนมัติ
          </p>
        </div>
      </section>

      {/* Business Vertical Overview Strip */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <button
          type="button"
          onClick={() => setUnitFilter(unitFilter === 'condo' ? 'all' : 'condo')}
          className={`text-left rounded-xl border p-4 transition-colors ${
            unitFilter === 'condo'
              ? 'border-sky-500 bg-sky-50/60'
              : 'border-slate-200 bg-white hover:border-slate-300'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-slate-900">
              ธุรกิจนิติบุคคลอาคารชุด
            </span>
            <Building2 className="w-4 h-4 text-sky-600" />
          </div>
          <p className="text-xs text-slate-500 mt-1">
            ซ่อมบำรุงส่วนกลาง ลิฟต์โดยสาร ระบบประปา และแอร์อาคาร · {unitCounts.condo} งาน
          </p>
        </button>

        <button
          type="button"
          onClick={() => setUnitFilter(unitFilter === 'appliance' ? 'all' : 'appliance')}
          className={`text-left rounded-xl border p-4 transition-colors ${
            unitFilter === 'appliance'
              ? 'border-sky-500 bg-sky-50/60'
              : 'border-slate-200 bg-white hover:border-slate-300'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-slate-900">
              ศูนย์บริการเครื่องใช้ไฟฟ้า
            </span>
            <Tv className="w-4 h-4 text-sky-600" />
          </div>
          <p className="text-xs text-slate-500 mt-1">
            บริการหลังการขายถึงบ้าน เครื่องซักผ้า ตู้เย็น เครื่องปรับอากาศ · {unitCounts.appliance} งาน
          </p>
        </button>

        <button
          type="button"
          onClick={() => setUnitFilter(unitFilter === 'factory' ? 'all' : 'factory')}
          className={`text-left rounded-xl border p-4 transition-colors ${
            unitFilter === 'factory'
              ? 'border-sky-500 bg-sky-50/60'
              : 'border-slate-200 bg-white hover:border-slate-300'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-slate-900">
              บริการซ่อมบำรุงโรงงาน
            </span>
            <Factory className="w-4 h-4 text-sky-600" />
          </div>
          <p className="text-xs text-slate-500 mt-1">
            ปั๊มน้ำอุตสาหกรรม มอเตอร์ ตู้ MDB และสายพานการผลิต · {unitCounts.factory} งาน
          </p>
        </button>
      </section>

      {/* Filter & Search Toolbar */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 lg:pb-0">
            <button
              type="button"
              onClick={() => setUnitFilter('all')}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                unitFilter === 'all'
                  ? 'bg-slate-900 text-white'
                  : 'bg-slate-100 text-slate-600 hover:text-slate-900'
              }`}
            >
              ทุกกลุ่มธุรกิจ ({tickets.length})
            </button>
            {(Object.keys(BUSINESS_UNIT_LABELS) as BusinessUnit[]).map((unit) => (
              <button
                key={unit}
                type="button"
                onClick={() => setUnitFilter(unit)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                  unitFilter === unit
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-600 hover:text-slate-900'
                }`}
              >
                {BUSINESS_UNIT_LABELS[unit]}
              </button>
            ))}
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="ค้นหาเลขที่ใบงาน อาการ ลูกค้า..."
                className="w-full sm:w-64 pl-9 pr-3 py-1.5 text-sm border border-slate-300 rounded-lg focus:border-sky-500 focus:outline-none"
              />
            </div>

            <div className="flex items-center gap-1.5">
              <Filter className="w-4 h-4 text-slate-400 shrink-0" />
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as 'all' | TicketStatusCode)}
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-700 focus:border-sky-500 focus:outline-none"
              >
                <option value="all">สถานะทั้งหมด</option>
                {statuses.map((st) => (
                  <option key={st.code} value={st.code}>
                    {st.label_th}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Loading / Empty / Data Table */}
        {isLoading ? (
          <div className="p-10 flex flex-col items-center justify-center gap-2 text-slate-500">
            <Loader2 className="w-6 h-6 animate-spin text-sky-600" />
            <p className="text-sm">กำลังโหลดข้อมูลงานแจ้งซ่อมจากฐานข้อมูล...</p>
          </div>
        ) : filteredTickets.length === 0 ? (
          <div className="p-10 text-center space-y-3">
            <p className="text-sm font-medium text-slate-700">
              ไม่พบรายการแจ้งซ่อมที่ตรงกับเงื่อนไขการค้นหา
            </p>
            <p className="text-xs text-slate-500">
              คุณสามารถเปิดใบแจ้งซ่อมใหม่ หรือกดสร้างข้อมูลตัวอย่างเพื่อทดสอบระบบได้ทันที
            </p>
            <div className="flex items-center justify-center gap-3 pt-1">
              <button
                type="button"
                onClick={onOpenCreateModal}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-sky-600 text-white rounded-lg hover:bg-sky-700"
              >
                <Plus className="w-4 h-4" />
                <span>เปิดใบแจ้งซ่อมใหม่</span>
              </button>
              <button
                type="button"
                disabled={isSeeding}
                onClick={() => void onSeedSampleData()}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-white border border-slate-300 text-slate-700 rounded-lg hover:bg-slate-50"
              >
                {isSeeding && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>สร้างข้อมูลตัวอย่าง</span>
              </button>
            </div>
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                    <th className="py-3 px-4">ภาพหน้างาน</th>
                    <th className="py-3 px-4">ใบงานและรายละเอียด</th>
                    <th className="py-3 px-4">ผู้แจ้ง / พื้นที่</th>
                    <th className="py-3 px-4">ช่างรับผิดชอบ</th>
                    <th className="py-3 px-4">ความเร่งด่วน</th>
                    <th className="py-3 px-4">สถานะงาน</th>
                    <th className="py-3 px-4 text-right">จัดการ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-sm">
                  {filteredTickets.map((ticket) => {
                    const st = getStatusObj(ticket.status_code);
                    return (
                      <tr
                        key={ticket.id}
                        onClick={() => onSelectTicket(ticket)}
                        className="hover:bg-slate-50/80 transition-colors cursor-pointer"
                      >
                        <td className="py-3 px-4 w-24">
                          <div className="w-20 h-14 rounded-md overflow-hidden border border-slate-200">
                            <SafeImage
                              src={ticket.image_url}
                              alt={ticket.title}
                              className="w-20 h-14 object-cover"
                              fallbackText="โหลดภาพไม่ได้"
                              emptyText="ไม่มีภาพ"
                            />
                          </div>
                        </td>
                        <td className="py-3 px-4 max-w-xs">
                          <div className="text-xs text-slate-500 font-mono-tabular">
                            <span className="font-semibold text-slate-800">{ticket.ticket_no}</span>
                            <span aria-hidden="true"> · </span>
                            <span>{BUSINESS_UNIT_LABELS[ticket.business_unit]}</span>
                            <span aria-hidden="true"> · </span>
                            <span>{SOURCE_CHANNEL_LABELS[ticket.source_channel]}</span>
                          </div>
                          <p className="font-medium text-slate-900 truncate mt-0.5">
                            {ticket.title}
                          </p>
                          <p className="text-xs text-slate-500 truncate">{ticket.category}</p>
                        </td>
                        <td className="py-3 px-4 max-w-[210px]">
                          <p className="text-slate-900 font-medium truncate">
                            {ticket.customer_name}
                          </p>
                          <p className="text-xs text-slate-500 truncate">
                            {ticket.location_address}
                          </p>
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap text-slate-700">
                          {getTechName(ticket.technician_id)}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap text-xs font-medium">
                          <span
                            className={
                              ticket.priority === 'urgent'
                                ? 'text-red-700'
                                : ticket.priority === 'high'
                                ? 'text-amber-700'
                                : 'text-slate-600'
                            }
                          >
                            {PRIORITY_LABELS[ticket.priority]}
                          </span>
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <span
                            className="text-xs font-semibold"
                            style={{ color: st.color_hex }}
                          >
                            {st.label_th}
                          </span>
                        </td>
                        <td
                          className="py-3 px-4 text-right whitespace-nowrap"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => onOpenMapForTicket(ticket.id)}
                              className="px-2.5 py-1 text-xs font-medium text-sky-700 hover:bg-sky-50 rounded-md transition-colors"
                            >
                              นำทาง GPS
                            </button>
                            <button
                              type="button"
                              onClick={() => onSelectTicket(ticket)}
                              className="px-2.5 py-1 text-xs font-medium text-slate-700 border border-slate-200 hover:bg-slate-100 rounded-md transition-colors"
                            >
                              รายละเอียด
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Card List */}
            <div className="md:hidden divide-y divide-slate-200">
              {filteredTickets.map((ticket) => {
                const st = getStatusObj(ticket.status_code);
                return (
                  <div
                    key={ticket.id}
                    onClick={() => onSelectTicket(ticket)}
                    className="p-4 space-y-2.5 active:bg-slate-50 cursor-pointer"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-xs font-mono-tabular text-slate-500">
                          <span className="font-semibold text-slate-900">{ticket.ticket_no}</span>
                          {' · '}
                          {BUSINESS_UNIT_LABELS[ticket.business_unit]}
                        </p>
                        <h3 className="text-sm font-semibold text-slate-900 mt-0.5">
                          {ticket.title}
                        </h3>
                      </div>
                      <span
                        className="text-xs font-semibold whitespace-nowrap shrink-0"
                        style={{ color: st.color_hex }}
                      >
                        {st.label_th}
                      </span>
                    </div>

                    <div className="rounded-lg overflow-hidden border border-slate-200">
                      <SafeImage
                        src={ticket.image_url}
                        alt={ticket.title}
                        className="w-full h-36 object-cover"
                        fallbackText="ไม่สามารถโหลดรูปภาพได้"
                        emptyText="ไม่มีรูปภาพประกอบ"
                      />
                    </div>

                    <div className="flex items-center justify-between text-xs text-slate-600 pt-1">
                      <span className="truncate">{ticket.customer_name}</span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onOpenMapForTicket(ticket.id);
                        }}
                        className="text-sky-700 font-medium shrink-0 ml-2"
                      >
                        เปิด GPS นำทาง
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </section>
    </div>
  );
}
