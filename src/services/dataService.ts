import {
  dbClient,
  buildDbClient,
  STORAGE_BUCKET_NAME,
  SUPABASE_URL,
  SUPABASE_ANON_KEY,
} from '../lib/supabaseClient';
import {
  SEED_LOGS,
  SEED_NOTIFICATIONS,
  SEED_STATUSES,
  SEED_TECHNICIANS,
  SEED_TICKETS,
} from '../data/mockSeed';
import type {
  PushNotificationItem,
  Technician,
  Ticket,
  TicketLog,
  TicketStatusDef,
} from '../types/service';

const LOCAL_STORAGE_KEY = 'fixflow_field_service_cache_v1';

export interface WorkspaceSnapshot {
  statuses: TicketStatusDef[];
  technicians: Technician[];
  tickets: Ticket[];
  logs: TicketLog[];
  notifications: PushNotificationItem[];
  sourceMode: 'supabase' | 'local_fallback';
  connectionMessage: string;
}

function readLocalCache(): Omit<WorkspaceSnapshot, 'sourceMode' | 'connectionMessage'> | null {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed.tickets) || !Array.isArray(parsed.technicians)) return null;
    return parsed;
  } catch {
    return null;
  }
}

function writeLocalCache(data: {
  statuses: TicketStatusDef[];
  technicians: Technician[];
  tickets: Ticket[];
  logs: TicketLog[];
  notifications: PushNotificationItem[];
}) {
  try {
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota errors
  }
}

function getActiveClient(overrideKey?: string) {
  if (overrideKey && overrideKey.trim() && overrideKey.trim() !== SUPABASE_ANON_KEY) {
    return buildDbClient(SUPABASE_URL, overrideKey.trim());
  }
  return dbClient;
}

export async function fetchWorkspaceData(overrideKey?: string): Promise<WorkspaceSnapshot> {
  const client = getActiveClient(overrideKey);

  try {
    const [statusRes, techRes, ticketRes, logRes, pushRes] = await Promise.all([
      client.from('ticket_status').select('*').order('sort_order', { ascending: true }),
      client.from('technicians').select('*').order('emp_code', { ascending: true }),
      client.from('tickets').select('*').order('created_at', { ascending: false }),
      client.from('ticket_logs').select('*').order('created_at', { ascending: false }).limit(80),
      client
        .from('push_notifications')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(80),
    ]);

    const firstError =
      statusRes.error || techRes.error || ticketRes.error || logRes.error || pushRes.error;

    if (firstError) {
      throw new Error(firstError.message);
    }

    const snapshot = {
      statuses: (statusRes.data?.length ? statusRes.data : SEED_STATUSES) as TicketStatusDef[],
      technicians: (techRes.data ?? []) as Technician[],
      tickets: (ticketRes.data ?? []) as Ticket[],
      logs: (logRes.data ?? []) as TicketLog[],
      notifications: (pushRes.data ?? []) as PushNotificationItem[],
    };

    writeLocalCache(snapshot);

    return {
      ...snapshot,
      sourceMode: 'supabase',
      connectionMessage: 'เชื่อมต่อ Supabase สำเร็จ (ข้อมูลสดจากฐานข้อมูล)',
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'ไม่สามารถเชื่อมต่อ Supabase ได้';
    const cached = readLocalCache();
    const fallbackData = cached ?? {
      statuses: SEED_STATUSES,
      technicians: SEED_TECHNICIANS,
      tickets: SEED_TICKETS,
      logs: SEED_LOGS,
      notifications: SEED_NOTIFICATIONS,
    };

    if (!cached) {
      writeLocalCache(fallbackData);
    }

    return {
      ...fallbackData,
      sourceMode: 'local_fallback',
      connectionMessage: `โหมดทดสอบออฟไลน์ชั่วคราว (${msg}) — สามารถทดสอบทุกฟังก์ชันได้ทันที หรือรันสคริปต์ SQL ในแท็บ "ฐานข้อมูล & SQL"`,
    };
  }
}

export async function seedSampleData(overrideKey?: string): Promise<{
  ok: boolean;
  mode: 'supabase' | 'local_fallback';
  message: string;
  snapshot: WorkspaceSnapshot;
}> {
  const client = getActiveClient(overrideKey);

  try {
    const s1 = await client
      .from('ticket_status')
      .upsert(SEED_STATUSES, { onConflict: 'code' });
    if (s1.error) throw new Error(`ticket_status: ${s1.error.message}`);

    const s2 = await client
      .from('technicians')
      .upsert(SEED_TECHNICIANS, { onConflict: 'emp_code' });
    if (s2.error) throw new Error(`technicians: ${s2.error.message}`);

    const s3 = await client
      .from('tickets')
      .upsert(SEED_TICKETS, { onConflict: 'ticket_no' });
    if (s3.error) throw new Error(`tickets: ${s3.error.message}`);

    const s4 = await client
      .from('ticket_logs')
      .upsert(SEED_LOGS, { onConflict: 'id' });
    if (s4.error) throw new Error(`ticket_logs: ${s4.error.message}`);

    const s5 = await client
      .from('push_notifications')
      .upsert(SEED_NOTIFICATIONS, { onConflict: 'id' });
    if (s5.error) throw new Error(`push_notifications: ${s5.error.message}`);

    const snapshot = await fetchWorkspaceData(overrideKey);
    return {
      ok: true,
      mode: 'supabase',
      message: 'สร้างข้อมูลตัวอย่างลงใน Supabase ครบทั้ง 5 ตารางเรียบร้อยแล้ว',
      snapshot,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'เกิดข้อผิดพลาดในการสร้างข้อมูล';
    const fallback = {
      statuses: SEED_STATUSES,
      technicians: SEED_TECHNICIANS,
      tickets: SEED_TICKETS,
      logs: SEED_LOGS,
      notifications: SEED_NOTIFICATIONS,
    };
    writeLocalCache(fallback);
    return {
      ok: false,
      mode: 'local_fallback',
      message: `ไม่สามารถเขียนลง Supabase ได้ (${msg}) — รีเซ็ตข้อมูลตัวอย่างในเบราว์เซอร์แทนเรียบร้อยแล้ว`,
      snapshot: {
        ...fallback,
        sourceMode: 'local_fallback',
        connectionMessage: `โหมดทดสอบออฟไลน์ชั่วคราว (${msg})`,
      },
    };
  }
}

export async function uploadCompressedTicketImage(
  file: File,
  fallbackDataUrl: string,
  overrideKey?: string
): Promise<{ url: string; storedIn: 'supabase_storage' | 'compressed_inline' }> {
  const client = getActiveClient(overrideKey);
  const path = `tickets/${Date.now()}_${file.name}`;

  try {
    const { error } = await client.storage
      .from(STORAGE_BUCKET_NAME)
      .upload(path, file, {
        cacheControl: '3600',
        contentType: file.type,
        upsert: false,
      });

    if (error) {
      throw new Error(error.message);
    }

    const { data: publicData } = client.storage.from(STORAGE_BUCKET_NAME).getPublicUrl(path);
    return {
      url: publicData.publicUrl,
      storedIn: 'supabase_storage',
    };
  } catch {
    // Fallback gracefully to compressed base64 dataUrl if Storage bucket/RLS/key isn't ready
    return {
      url: fallbackDataUrl,
      storedIn: 'compressed_inline',
    };
  }
}

export async function persistTicketInsert(
  ticket: Ticket,
  log: TicketLog,
  notifications: PushNotificationItem[],
  currentSnapshot: WorkspaceSnapshot,
  overrideKey?: string
): Promise<WorkspaceSnapshot> {
  const client = getActiveClient(overrideKey);
  let persistedToDb = false;

  try {
    const { error: tErr } = await client.from('tickets').insert(ticket);
    if (!tErr) {
      persistedToDb = true;
      await client.from('ticket_logs').insert(log);
      if (notifications.length > 0) {
        await client.from('push_notifications').insert(notifications);
      }
    }
  } catch {
    persistedToDb = false;
  }

  const next = {
    statuses: currentSnapshot.statuses,
    technicians: currentSnapshot.technicians,
    tickets: [ticket, ...currentSnapshot.tickets],
    logs: [log, ...currentSnapshot.logs],
    notifications: [...notifications, ...currentSnapshot.notifications],
  };
  writeLocalCache(next);

  return {
    ...next,
    sourceMode: persistedToDb ? 'supabase' : currentSnapshot.sourceMode,
    connectionMessage: persistedToDb
      ? 'บันทึกใบแจ้งซ่อมลง Supabase และส่งแจ้งเตือน LINE สำเร็จ'
      : currentSnapshot.connectionMessage,
  };
}

export async function persistTicketUpdate(
  ticketId: string,
  patch: Partial<Ticket>,
  log: TicketLog | null,
  notification: PushNotificationItem | null,
  currentSnapshot: WorkspaceSnapshot,
  overrideKey?: string
): Promise<WorkspaceSnapshot> {
  const client = getActiveClient(overrideKey);
  const updatedAt = new Date().toISOString();

  try {
    await client
      .from('tickets')
      .update({ ...patch, updated_at: updatedAt })
      .eq('id', ticketId);

    if (log) {
      await client.from('ticket_logs').insert(log);
    }
    if (notification) {
      await client.from('push_notifications').insert(notification);
    }
  } catch {
    // Local cache remains authoritative in fallback mode
  }

  const next = {
    statuses: currentSnapshot.statuses,
    technicians: currentSnapshot.technicians,
    tickets: currentSnapshot.tickets.map((t) =>
      t.id === ticketId ? { ...t, ...patch, updated_at: updatedAt } : t
    ),
    logs: log ? [log, ...currentSnapshot.logs] : currentSnapshot.logs,
    notifications: notification
      ? [notification, ...currentSnapshot.notifications]
      : currentSnapshot.notifications,
  };
  writeLocalCache(next);

  return {
    ...next,
    sourceMode: currentSnapshot.sourceMode,
    connectionMessage: currentSnapshot.connectionMessage,
  };
}

export async function persistTicketDelete(
  ticketId: string,
  currentSnapshot: WorkspaceSnapshot,
  overrideKey?: string
): Promise<WorkspaceSnapshot> {
  const client = getActiveClient(overrideKey);
  try {
    await client.from('tickets').delete().eq('id', ticketId);
  } catch {
    // Ignore in fallback mode
  }

  const next = {
    statuses: currentSnapshot.statuses,
    technicians: currentSnapshot.technicians,
    tickets: currentSnapshot.tickets.filter((t) => t.id !== ticketId),
    logs: currentSnapshot.logs.filter((l) => l.ticket_id !== ticketId),
    notifications: currentSnapshot.notifications.filter((n) => n.ticket_id !== ticketId),
  };
  writeLocalCache(next);

  return {
    ...next,
    sourceMode: currentSnapshot.sourceMode,
    connectionMessage: currentSnapshot.connectionMessage,
  };
}

export async function persistTechnicianPosition(
  techId: string,
  lat: number,
  lng: number,
  status: Technician['status'],
  currentSnapshot: WorkspaceSnapshot,
  overrideKey?: string
): Promise<WorkspaceSnapshot> {
  const client = getActiveClient(overrideKey);
  try {
    await client
      .from('technicians')
      .update({ current_lat: lat, current_lng: lng, status })
      .eq('id', techId);
  } catch {
    // Fallback
  }

  const next = {
    statuses: currentSnapshot.statuses,
    technicians: currentSnapshot.technicians.map((tech) =>
      tech.id === techId ? { ...tech, current_lat: lat, current_lng: lng, status } : tech
    ),
    tickets: currentSnapshot.tickets,
    logs: currentSnapshot.logs,
    notifications: currentSnapshot.notifications,
  };
  writeLocalCache(next);

  return {
    ...next,
    sourceMode: currentSnapshot.sourceMode,
    connectionMessage: currentSnapshot.connectionMessage,
  };
}

export async function persistNotificationCreateOrSend(
  item: PushNotificationItem,
  isUpdate: boolean,
  currentSnapshot: WorkspaceSnapshot,
  overrideKey?: string
): Promise<WorkspaceSnapshot> {
  const client = getActiveClient(overrideKey);
  try {
    if (isUpdate) {
      await client
        .from('push_notifications')
        .update({
          delivery_status: item.delivery_status,
          sent_at: item.sent_at,
        })
        .eq('id', item.id);
    } else {
      await client.from('push_notifications').insert(item);
    }
  } catch {
    // Fallback
  }

  const nextNotifications = isUpdate
    ? currentSnapshot.notifications.map((n) => (n.id === item.id ? item : n))
    : [item, ...currentSnapshot.notifications];

  const next = {
    statuses: currentSnapshot.statuses,
    technicians: currentSnapshot.technicians,
    tickets: currentSnapshot.tickets,
    logs: currentSnapshot.logs,
    notifications: nextNotifications,
  };
  writeLocalCache(next);

  return {
    ...next,
    sourceMode: currentSnapshot.sourceMode,
    connectionMessage: currentSnapshot.connectionMessage,
  };
}

export function generateUuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}
