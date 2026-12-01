import { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import {
  CheckCircle2,
  Compass,
  ExternalLink,
  Loader2,
  Map as MapIcon,
  MapPin,
  Navigation,
  Phone,
  Play,
  Radar,
  Wrench,
} from 'lucide-react';
import {
  BUSINESS_UNIT_LABELS,
  TECH_STATUS_LABELS,
  type Technician,
  type Ticket,
  type TicketStatusCode,
  type TicketStatusDef,
} from '../types/service';
import {
  buildGoogleMapsDirectionUrl,
  calculateDistanceKm,
  estimateTravelMinutes,
  formatCoord,
} from '../utils/geo';
import { SafeImage } from './SafeImage';

interface FieldServiceMapViewProps {
  tickets: Ticket[];
  technicians: Technician[];
  statuses: TicketStatusDef[];
  selectedTicketId: string | null;
  onSelectTicketId: (id: string) => void;
  onUpdateTicketStatus: (ticket: Ticket, nextStatus: TicketStatusCode) => Promise<void>;
  onSimulateMoveTech: (
    tech: Technician,
    targetTicket: Ticket
  ) => Promise<void>;
  busyTicketId: string | null;
}

export function FieldServiceMapView({
  tickets,
  technicians,
  statuses,
  selectedTicketId,
  onSelectTicketId,
  onUpdateTicketStatus,
  onSimulateMoveTech,
  busyTicketId,
}: FieldServiceMapViewProps) {
  const [selectedTechId, setSelectedTechId] = useState<string>(technicians[0]?.id ?? '');
  const [mapMode, setMapMode] = useState<'leaflet' | 'blueprint'>('leaflet');
  const [tileError, setTileError] = useState(false);
  const [isMovingTech, setIsMovingTech] = useState(false);

  const mapContainerRef = useRef<HTMLDivElement>(null);
  const leafletMapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);

  const activeTickets = useMemo(
    () => tickets.filter((t) => t.status_code !== 'cancelled'),
    [tickets]
  );

  const selectedTicket = useMemo(
    () =>
      activeTickets.find((t) => t.id === selectedTicketId) ??
      activeTickets.find((t) => t.status_code !== 'completed') ??
      activeTickets[0] ??
      null,
    [activeTickets, selectedTicketId]
  );

  const activeTech = useMemo(() => {
    if (selectedTicket?.technician_id) {
      const assigned = technicians.find((t) => t.id === selectedTicket.technician_id);
      if (assigned) return assigned;
    }
    return technicians.find((t) => t.id === selectedTechId) ?? technicians[0] ?? null;
  }, [technicians, selectedTechId, selectedTicket]);

  // Keep selectedTechId synced if initial list loads asynchronously
  useEffect(() => {
    if (!selectedTechId && technicians.length > 0) {
      setSelectedTechId(technicians[0].id);
    }
  }, [technicians, selectedTechId]);

  const sortedJobs = useMemo(() => {
    return activeTickets
      .map((t) => {
        const dist = activeTech
          ? calculateDistanceKm(activeTech.current_lat, activeTech.current_lng, t.lat, t.lng)
          : 0;
        const eta = estimateTravelMinutes(dist);
        return { ticket: t, distKm: dist, etaMin: eta };
      })
      .sort((a, b) => {
        if (a.ticket.status_code === 'completed' && b.ticket.status_code !== 'completed') return 1;
        if (a.ticket.status_code !== 'completed' && b.ticket.status_code === 'completed') return -1;
        return a.distKm - b.distKm;
      });
  }, [activeTickets, activeTech]);

  // Initialize Leaflet Map when in leaflet mode
  useEffect(() => {
    if (mapMode !== 'leaflet' || !mapContainerRef.current) return;

    if (!leafletMapRef.current) {
      const map = L.map(mapContainerRef.current, {
        center: [13.746, 100.58],
        zoom: 12,
        zoomControl: true,
      });

      const tileLayer = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap',
        maxZoom: 19,
      });

      tileLayer.on('tileerror', () => {
        setTileError(true);
      });

      tileLayer.addTo(map);
      const group = L.layerGroup().addTo(map);
      leafletMapRef.current = map;
      layerGroupRef.current = group;
    }

    const map = leafletMapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();

    const boundsPoints: [number, number][] = [];

    // Plot all technicians
    technicians.forEach((tech) => {
      const isSelected = activeTech?.id === tech.id;
      const icon = L.divIcon({
        className: 'custom-div-icon',
        html: `<div style="display:flex;align-items:center;justify-content:center;width:${
          isSelected ? 36 : 30
        }px;height:${
          isSelected ? 36 : 30
        }px;border-radius:9999px;background:${
          isSelected ? '#0284C7' : '#0F172A'
        };color:#fff;border:3px solid #fff;box-shadow:0 2px 8px rgba(15,23,42,0.35);font-family:Kanit,sans-serif;font-size:11px;font-weight:600;">ช่าง</div>`,
        iconSize: [isSelected ? 36 : 30, isSelected ? 36 : 30],
        iconAnchor: [isSelected ? 18 : 15, isSelected ? 18 : 15],
      });

      const marker = L.marker([tech.current_lat, tech.current_lng], { icon });
      marker.bindPopup(
        `<div style="font-family:Kanit,sans-serif;font-size:12px;"><strong>${tech.full_name}</strong><br/>${tech.emp_code} · ${TECH_STATUS_LABELS[tech.status]}<br/>${tech.specialty}</div>`
      );
      marker.on('click', () => setSelectedTechId(tech.id));
      marker.addTo(group);
      boundsPoints.push([tech.current_lat, tech.current_lng]);
    });

    // Plot all tickets
    activeTickets.forEach((ticket) => {
      const isTarget = selectedTicket?.id === ticket.id;
      const statusColor =
        statuses.find((s) => s.code === ticket.status_code)?.color_hex ?? '#EA580C';

      const icon = L.divIcon({
        className: 'custom-div-icon',
        html: `<div style="display:flex;align-items:center;justify-content:center;padding:2px 7px;border-radius:6px;background:${
          isTarget ? '#DC2626' : statusColor
        };color:#fff;border:2px solid #fff;box-shadow:0 2px 8px rgba(0,0,0,0.28);font-family:Kanit,sans-serif;font-size:11px;font-weight:600;white-space:nowrap;">${
          ticket.ticket_no
        }</div>`,
        iconSize: [82, 24],
        iconAnchor: [41, 12],
      });

      const marker = L.marker([ticket.lat, ticket.lng], { icon });
      marker.bindPopup(
        `<div style="font-family:Kanit,sans-serif;font-size:12px;"><strong>${ticket.ticket_no}: ${ticket.title}</strong><br/>${ticket.customer_name}<br/>${ticket.location_address}</div>`
      );
      marker.on('click', () => onSelectTicketId(ticket.id));
      marker.addTo(group);
      boundsPoints.push([ticket.lat, ticket.lng]);
    });

    // Draw GPS navigation line between activeTech and selectedTicket
    if (activeTech && selectedTicket) {
      L.polyline(
        [
          [activeTech.current_lat, activeTech.current_lng],
          [selectedTicket.lat, selectedTicket.lng],
        ],
        {
          color: '#0284C7',
          weight: 4,
          dashArray: '8, 8',
          opacity: 0.9,
        }
      ).addTo(group);

      map.fitBounds(
        L.latLngBounds(
          [activeTech.current_lat, activeTech.current_lng],
          [selectedTicket.lat, selectedTicket.lng]
        ),
        { padding: [60, 60], maxZoom: 14 }
      );
    } else if (boundsPoints.length > 0) {
      map.fitBounds(L.latLngBounds(boundsPoints), { padding: [45, 45], maxZoom: 13 });
    }
  }, [
    mapMode,
    technicians,
    activeTickets,
    activeTech,
    selectedTicket,
    statuses,
    onSelectTicketId,
  ]);

  // Cleanup Leaflet instance on unmount or mode switch
  useEffect(() => {
    if (mapMode !== 'leaflet' && leafletMapRef.current) {
      leafletMapRef.current.remove();
      leafletMapRef.current = null;
      layerGroupRef.current = null;
    }
  }, [mapMode]);

  useEffect(() => {
    return () => {
      if (leafletMapRef.current) {
        leafletMapRef.current.remove();
        leafletMapRef.current = null;
      }
    };
  }, []);

  // Compute Blueprint SVG projections for offline/vector GPS view
  const blueprintProjection = useMemo(() => {
    const allLat = [
      ...technicians.map((t) => t.current_lat),
      ...activeTickets.map((t) => t.lat),
    ];
    const allLng = [
      ...technicians.map((t) => t.current_lng),
      ...activeTickets.map((t) => t.lng),
    ];
    const minLat = Math.min(...allLat, 13.66) - 0.02;
    const maxLat = Math.max(...allLat, 13.81) + 0.02;
    const minLng = Math.min(...allLng, 100.48) - 0.02;
    const maxLng = Math.max(...allLng, 100.81) + 0.02;

    const project = (lat: number, lng: number) => {
      const x = ((lng - minLng) / (maxLng - minLng || 1)) * 720 + 40;
      const y = (1 - (lat - minLat) / (maxLat - minLat || 1)) * 340 + 40;
      return { x, y };
    };

    return { project };
  }, [technicians, activeTickets]);

  const currentDistanceKm =
    activeTech && selectedTicket
      ? calculateDistanceKm(
          activeTech.current_lat,
          activeTech.current_lng,
          selectedTicket.lat,
          selectedTicket.lng
        )
      : 0;
  const currentEtaMin = estimateTravelMinutes(currentDistanceKm);

  const googleMapsUrl =
    activeTech && selectedTicket
      ? buildGoogleMapsDirectionUrl(
          activeTech.current_lat,
          activeTech.current_lng,
          selectedTicket.lat,
          selectedTicket.lng
        )
      : '#';

  const handleSimulateMove = async () => {
    if (!activeTech || !selectedTicket) return;
    setIsMovingTech(true);
    try {
      await onSimulateMoveTech(activeTech, selectedTicket);
    } finally {
      setIsMovingTech(false);
    }
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
      {/* Left Column: Technician Profile & Job Dispatch Queue */}
      <div className="xl:col-span-4 space-y-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">เลือกช่างภาคสนาม</h2>
            <span className="text-xs text-slate-500 tabular-nums">
              {technicians.length} คนในระบบ
            </span>
          </div>

          <div className="space-y-2">
            {technicians.map((tech) => {
              const isSelected = activeTech?.id === tech.id;
              return (
                <button
                  key={tech.id}
                  type="button"
                  onClick={() => setSelectedTechId(tech.id)}
                  className={`w-full flex items-center gap-3 p-2.5 rounded-lg border text-left transition-colors ${
                    isSelected
                      ? 'border-sky-500 bg-sky-50/70'
                      : 'border-slate-200 bg-white hover:bg-slate-50'
                  }`}
                >
                  <div className="w-10 h-10 rounded-full overflow-hidden border border-slate-200 shrink-0 bg-slate-100">
                    {tech.avatar_url ? (
                      <SafeImage
                        src={tech.avatar_url}
                        alt={tech.full_name}
                        className="w-10 h-10 object-cover"
                        fallbackText="ไม่มีภาพ"
                        emptyText="ไม่มีภาพ"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-xs font-semibold text-slate-700 bg-slate-200">
                        {tech.full_name.slice(0, 2)}
                      </div>
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-semibold text-slate-900 truncate">
                        {tech.full_name}
                      </p>
                      <span className="text-[11px] font-medium text-sky-700 shrink-0">
                        {TECH_STATUS_LABELS[tech.status]}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 truncate">
                      {tech.emp_code} · {tech.specialty}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Job Queue Sorted by GPS Distance */}
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900">
              คิวงานเรียงตามระยะทาง GPS
            </h3>
            <span className="text-xs text-slate-500 tabular-nums">
              {sortedJobs.length} งาน
            </span>
          </div>
          <div className="divide-y divide-slate-200 max-h-[420px] overflow-y-auto">
            {sortedJobs.map(({ ticket, distKm, etaMin }) => {
              const isSelected = selectedTicket?.id === ticket.id;
              const st = statuses.find((s) => s.code === ticket.status_code);
              return (
                <button
                  key={ticket.id}
                  type="button"
                  onClick={() => onSelectTicketId(ticket.id)}
                  className={`w-full text-left p-3.5 transition-colors ${
                    isSelected ? 'bg-sky-50/70' : 'bg-white hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-mono-tabular font-semibold text-slate-900">
                      {ticket.ticket_no} · {BUSINESS_UNIT_LABELS[ticket.business_unit]}
                    </span>
                    <span
                      className="font-semibold shrink-0"
                      style={{ color: st?.color_hex ?? '#475569' }}
                    >
                      {st?.label_th ?? ticket.status_code}
                    </span>
                  </div>
                  <p className="text-sm font-medium text-slate-900 mt-1 line-clamp-1">
                    {ticket.title}
                  </p>
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-500 mt-1.5 tabular-nums">
                    <span className="truncate">{ticket.customer_name}</span>
                    <span className="font-medium text-sky-700 shrink-0">
                      {distKm} กม. (~{etaMin} นาที)
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Right Column: Interactive GPS Map View + Field Action Console */}
      <div className="xl:col-span-8 space-y-4">
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Compass className="w-5 h-5 text-sky-600" />
              <div>
                <h2 className="text-sm font-semibold text-slate-900">
                  ระบบนำทาง GPS Map View สำหรับช่างภาคสนาม
                </h2>
                {activeTech && selectedTicket && (
                  <p className="text-xs text-slate-500 tabular-nums">
                    จากพิกัดช่าง ({formatCoord(activeTech.current_lat)},{' '}
                    {formatCoord(activeTech.current_lng)}) → จุดซ่อม (
                    {formatCoord(selectedTicket.lat)}, {formatCoord(selectedTicket.lng)})
                  </p>
                )}
              </div>
            </div>

            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              <button
                type="button"
                onClick={() => {
                  setTileError(false);
                  setMapMode('leaflet');
                }}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  mapMode === 'leaflet'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <MapIcon className="w-3.5 h-3.5" />
                <span>แผนที่ถนน (Leaflet)</span>
              </button>
              <button
                type="button"
                onClick={() => setMapMode('blueprint')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  mapMode === 'blueprint'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Radar className="w-3.5 h-3.5" />
                <span>เรดาร์พิกัด GPS</span>
              </button>
            </div>
          </div>

          {tileError && mapMode === 'leaflet' && (
            <div className="px-4 py-2 bg-amber-50 border-b border-amber-200 flex items-center justify-between gap-2 text-xs text-amber-800">
              <span>
                ไม่สามารถโหลดภาพแผนที่ถนนภายนอกได้ชั่วคราว — สามารถสลับเป็นโหมด "เรดาร์พิกัด GPS" เพื่อดูเส้นทางได้ทันที
              </span>
              <button
                type="button"
                onClick={() => setMapMode('blueprint')}
                className="font-semibold underline shrink-0"
              >
                สลับเป็นเรดาร์ GPS
              </button>
            </div>
          )}

          {/* Map Viewport */}
          {mapMode === 'leaflet' ? (
            <div ref={mapContainerRef} className="w-full h-[380px] sm:h-[420px] bg-slate-100" />
          ) : (
            <div className="w-full h-[380px] sm:h-[420px] bg-slate-900 relative overflow-hidden">
              <svg viewBox="0 0 800 420" className="w-full h-full">
                {/* Coordinate Grid */}
                <defs>
                  <pattern id="gpsGrid" width="40" height="40" patternUnits="userSpaceOnUse">
                    <path
                      d="M 40 0 L 0 0 0 40"
                      fill="none"
                      stroke="rgba(148,163,184,0.16)"
                      strokeWidth="1"
                    />
                  </pattern>
                </defs>
                <rect width="800" height="420" fill="url(#gpsGrid)" />

                {/* Route Line */}
                {activeTech && selectedTicket && (() => {
                  const p1 = blueprintProjection.project(
                    activeTech.current_lat,
                    activeTech.current_lng
                  );
                  const p2 = blueprintProjection.project(selectedTicket.lat, selectedTicket.lng);
                  return (
                    <g>
                      <line
                        x1={p1.x}
                        y1={p1.y}
                        x2={p2.x}
                        y2={p2.y}
                        stroke="#38BDF8"
                        strokeWidth="3"
                        strokeDasharray="8 6"
                      />
                      <text
                        x={(p1.x + p2.x) / 2}
                        y={(p1.y + p2.y) / 2 - 8}
                        fill="#BAE6FD"
                        fontSize="12"
                        textAnchor="middle"
                        fontFamily="JetBrains Mono, monospace"
                      >
                        {currentDistanceKm} km · {currentEtaMin} min
                      </text>
                    </g>
                  );
                })()}

                {/* Ticket Nodes */}
                {activeTickets.map((ticket) => {
                  const pt = blueprintProjection.project(ticket.lat, ticket.lng);
                  const isTarget = selectedTicket?.id === ticket.id;
                  return (
                    <g
                      key={ticket.id}
                      onClick={() => onSelectTicketId(ticket.id)}
                      className="cursor-pointer"
                    >
                      <circle
                        cx={pt.x}
                        cy={pt.y}
                        r={isTarget ? 10 : 7}
                        fill={isTarget ? '#EF4444' : '#F59E0B'}
                        stroke="#FFFFFF"
                        strokeWidth="2"
                      />
                      <text
                        x={pt.x}
                        y={pt.y - 14}
                        fill="#F8FAFC"
                        fontSize="11"
                        fontWeight="600"
                        textAnchor="middle"
                        fontFamily="Kanit, sans-serif"
                      >
                        {ticket.ticket_no}
                      </text>
                    </g>
                  );
                })}

                {/* Technician Nodes */}
                {technicians.map((tech) => {
                  const pt = blueprintProjection.project(tech.current_lat, tech.current_lng);
                  const isCurrent = activeTech?.id === tech.id;
                  return (
                    <g
                      key={tech.id}
                      onClick={() => setSelectedTechId(tech.id)}
                      className="cursor-pointer"
                    >
                      <rect
                        x={pt.x - 14}
                        y={pt.y - 10}
                        width="28"
                        height="20"
                        rx="5"
                        fill={isCurrent ? '#0284C7' : '#334155'}
                        stroke="#FFFFFF"
                        strokeWidth="2"
                      />
                      <text
                        x={pt.x}
                        y={pt.y + 4}
                        fill="#FFFFFF"
                        fontSize="10"
                        fontWeight="600"
                        textAnchor="middle"
                        fontFamily="Kanit, sans-serif"
                      >
                        ช่าง
                      </text>
                      <text
                        x={pt.x}
                        y={pt.y + 24}
                        fill="#94A3B8"
                        fontSize="10"
                        textAnchor="middle"
                        fontFamily="Kanit, sans-serif"
                      >
                        {tech.full_name.split(' ')[0]}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>
          )}

          {/* Selected Job Field Action Bar */}
          {selectedTicket ? (
            <div className="p-4 sm:p-5 border-t border-slate-200 bg-slate-50/70 space-y-4">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2 text-xs text-slate-500 font-mono-tabular">
                    <span className="font-semibold text-slate-900">
                      {selectedTicket.ticket_no}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{BUSINESS_UNIT_LABELS[selectedTicket.business_unit]}</span>
                    <span aria-hidden="true">·</span>
                    <span>ระยะทาง {currentDistanceKm} กม. (~{currentEtaMin} นาที)</span>
                  </div>
                  <h3 className="text-base font-semibold text-slate-900">
                    {selectedTicket.title}
                  </h3>
                  <p className="text-xs text-slate-600 flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-sky-600 shrink-0" />
                    <span>{selectedTicket.location_address}</span>
                  </p>
                  <p className="text-xs text-slate-600 flex items-center gap-1.5">
                    <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span>
                      {selectedTicket.customer_name} ({selectedTicket.customer_phone})
                    </span>
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={isMovingTech}
                    onClick={() => void handleSimulateMove()}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium bg-white border border-slate-300 text-slate-700 hover:bg-slate-100 whitespace-nowrap"
                  >
                    {isMovingTech ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Navigation className="w-3.5 h-3.5 text-sky-600" />
                    )}
                    <span>จำลองเคลื่อนที่เข้าหน้างาน</span>
                  </button>

                  <a
                    href={googleMapsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium bg-sky-600 text-white hover:bg-sky-700 whitespace-nowrap"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>นำทาง Google Maps</span>
                  </a>
                </div>
              </div>

              {/* Field Technician Check-in Buttons (Auto LINE Sync) */}
              <div className="pt-3 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
                <span className="text-xs font-medium text-slate-600">
                  อัปเดตสถานะภาคสนาม (ส่ง LINE แจ้งลูกค้าอัตโนมัติ):
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={
                      busyTicketId === selectedTicket.id ||
                      selectedTicket.status_code === 'en_route'
                    }
                    onClick={() => void onUpdateTicketStatus(selectedTicket, 'en_route')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100 disabled:opacity-50 whitespace-nowrap"
                  >
                    {busyTicketId === selectedTicket.id ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Play className="w-3.5 h-3.5" />
                    )}
                    <span>เริ่มออกเดินทาง</span>
                  </button>

                  <button
                    type="button"
                    disabled={
                      busyTicketId === selectedTicket.id ||
                      selectedTicket.status_code === 'in_progress'
                    }
                    onClick={() => void onUpdateTicketStatus(selectedTicket, 'in_progress')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-orange-300 bg-orange-50 text-orange-800 hover:bg-orange-100 disabled:opacity-50 whitespace-nowrap"
                  >
                    <Wrench className="w-3.5 h-3.5" />
                    <span>ถึงหน้างาน / กำลังซ่อม</span>
                  </button>

                  <button
                    type="button"
                    disabled={
                      busyTicketId === selectedTicket.id ||
                      selectedTicket.status_code === 'completed'
                    }
                    onClick={() => void onUpdateTicketStatus(selectedTicket, 'completed')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 disabled:opacity-50 whitespace-nowrap"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>ปิดงานซ่อมเสร็จสิ้น</span>
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="p-6 text-center text-sm text-slate-500">
              ไม่มีใบแจ้งซ่อมสำหรับแสดงเส้นทางบนแผนที่
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
