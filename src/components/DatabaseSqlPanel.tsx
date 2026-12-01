import { useState } from 'react';
import { Check, Copy, Database, KeyRound, Loader2, RefreshCw, ShieldCheck } from 'lucide-react';
import schemaSql from '../../supabase_schema.sql?raw';
import { STORAGE_BUCKET_NAME, SUPABASE_ANON_KEY, SUPABASE_URL } from '../lib/supabaseClient';

interface DatabaseSqlPanelProps {
  sourceMode: 'supabase' | 'local_fallback';
  connectionMessage: string;
  customAnonKey: string;
  onChangeCustomAnonKey: (key: string) => void;
  onTestConnection: () => Promise<void>;
  onSeedSampleData: () => Promise<void>;
  isLoading: boolean;
  isSeeding: boolean;
}

export function DatabaseSqlPanel({
  sourceMode,
  connectionMessage,
  customAnonKey,
  onChangeCustomAnonKey,
  onTestConnection,
  onSeedSampleData,
  isLoading,
  isSeeding,
}: DatabaseSqlPanelProps) {
  const [copied, setCopied] = useState(false);

  const handleCopySql = async () => {
    try {
      await navigator.clipboard.writeText(schemaSql);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // Fallback selection copy if clipboard API blocked
      const el = document.getElementById('sql-script-textarea') as HTMLTextAreaElement | null;
      if (el) {
        el.select();
        document.execCommand('copy');
        setCopied(true);
        setTimeout(() => setCopied(false), 2500);
      }
    }
  };

  return (
    <div className="space-y-6">
      {/* Connection Status & Seed Action */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Database className="w-5 h-5 text-sky-600" />
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  การเชื่อมต่อ Supabase & Config.js
                </h2>
                <p className="text-xs text-slate-500">
                  ดึงค่าจากไฟล์ <code className="font-mono-tabular">/config.js</code> โดยตั้งชื่อ Instance ว่า{' '}
                  <code className="font-mono-tabular font-semibold text-slate-800">dbClient</code>{' '}
                  (ไม่ใช้ชื่อ supabase)
                </p>
              </div>
            </div>
            <span
              className={`text-xs font-semibold whitespace-nowrap ${
                sourceMode === 'supabase' ? 'text-emerald-700' : 'text-amber-700'
              }`}
            >
              {sourceMode === 'supabase' ? 'เชื่อมต่อ Supabase แล้ว' : 'โหมดทดสอบออฟไลน์'}
            </span>
          </div>

          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-xs space-y-1.5 font-mono-tabular">
            <p className="text-slate-600">
              <span className="font-semibold text-slate-800">SUPABASE_URL:</span> {SUPABASE_URL}
            </p>
            <p className="text-slate-600 break-all">
              <span className="font-semibold text-slate-800">SUPABASE_ANON_KEY (config.js):</span>{' '}
              {SUPABASE_ANON_KEY}
            </p>
            <p className="text-slate-600">
              <span className="font-semibold text-slate-800">STORAGE_BUCKET:</span>{' '}
              {STORAGE_BUCKET_NAME}
            </p>
          </div>

          <p className="text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-lg px-3.5 py-2.5">
            {connectionMessage}
          </p>

          <div className="space-y-2 pt-1">
            <label className="flex items-center gap-1.5 text-xs font-medium text-slate-700">
              <KeyRound className="w-3.5 h-3.5 text-slate-500" />
              <span>ทดสอบด้วย Key เต็มชั่วคราว (หาก Key ใน config.js เป็นแบบย่อ)</span>
            </label>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={customAnonKey}
                onChange={(e) => onChangeCustomAnonKey(e.target.value)}
                placeholder="วาง Supabase Anon/Publishable Key เต็มเพื่อทดสอบการเชื่อมต่อสด..."
                className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-xs font-mono-tabular"
              />
              <button
                type="button"
                disabled={isLoading}
                onClick={() => void onTestConnection()}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg text-xs font-medium bg-slate-900 text-white hover:bg-slate-800 whitespace-nowrap"
              >
                {isLoading ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <RefreshCw className="w-3.5 h-3.5" />
                )}
                <span>ทดสอบเชื่อมต่อ & โหลดข้อมูล</span>
              </button>
            </div>
          </div>
        </div>

        {/* Seed Function & RLS Summary Card */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between space-y-4">
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-emerald-600" />
              <h3 className="text-base font-semibold text-slate-900">
                ฟังก์ชันสร้างข้อมูลตัวอย่าง & ปลดล็อก RLS
              </h3>
            </div>
            <ul className="text-xs text-slate-600 space-y-1.5 list-disc pl-4">
              <li>
                สร้างตาราง <code className="font-mono-tabular">ticket_status</code>,{' '}
                <code className="font-mono-tabular">technicians</code>,{' '}
                <code className="font-mono-tabular">tickets</code>,{' '}
                <code className="font-mono-tabular">ticket_logs</code>,{' '}
                <code className="font-mono-tabular">push_notifications</code>
              </li>
              <li>
                เปิด Enable RLS ทุกตาราง พร้อมสร้าง Policy แยก 4 ตัว (SELECT, INSERT, UPDATE, DELETE) ด้วย{' '}
                <code className="font-mono-tabular">USING (true)</code> และ{' '}
                <code className="font-mono-tabular">WITH CHECK (true)</code>
              </li>
              <li>
                สร้าง Storage Bucket ชื่อ{' '}
                <code className="font-mono-tabular">repair-images</code> เปิด Public Access และ Policy ให้ Authenticated & Anon อัปโหลดได้ทันที
              </li>
            </ul>
          </div>

          <button
            type="button"
            disabled={isSeeding}
            onClick={() => void onSeedSampleData()}
            className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-sm font-medium disabled:opacity-60 transition-colors"
          >
            {isSeeding ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Database className="w-4 h-4" />
            )}
            <span>
              {isSeeding
                ? 'กำลังสร้างข้อมูลตัวอย่าง...'
                : 'สร้างข้อมูลตัวอย่าง (Seed Sample Data)'}
            </span>
          </button>
        </div>
      </div>

      {/* One-Shot SQL Script Viewer */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              โค้ด SQL สำหรับรันใน Supabase SQL Editor ทีเดียวจบ (supabase_schema.sql)
            </h3>
            <p className="text-xs text-slate-500">
              คัดลอกทั้งหมดแล้ววางใน Supabase Dashboard → SQL Editor → Run ได้ทันที
            </p>
          </div>

          <button
            type="button"
            onClick={() => void handleCopySql()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium bg-slate-900 text-white hover:bg-slate-800 whitespace-nowrap"
          >
            {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
            <span>{copied ? 'คัดลอกโค้ด SQL แล้ว' : 'คัดลอกโค้ด SQL ทั้งหมด'}</span>
          </button>
        </div>

        <textarea
          id="sql-script-textarea"
          readOnly
          value={schemaSql}
          rows={18}
          className="w-full p-4 bg-slate-950 text-slate-100 font-mono-tabular text-xs leading-relaxed focus:outline-none resize-y"
        />
      </div>
    </div>
  );
}
