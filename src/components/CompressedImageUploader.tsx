import { useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import { FileCheck2, Loader2, Trash2, UploadCloud } from 'lucide-react';
import {
  compressImageToSmallest,
  type CompressedImageResult,
} from '../utils/imageCompressor';
import { SafeImage } from './SafeImage';

interface CompressedImageUploaderProps {
  value: CompressedImageResult | null;
  onChange: (result: CompressedImageResult | null) => void;
  compact?: boolean;
}

export function CompressedImageUploader({
  value,
  onChange,
  compact = false,
}: CompressedImageUploaderProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isCompressing, setIsCompressing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    setErrorMsg(null);
    setIsCompressing(true);

    try {
      const result = await compressImageToSmallest(file, 45);
      onChange(result);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'ไม่สามารถบีบอัดรูปภาพได้');
    } finally {
      setIsCompressing(false);
      if (inputRef.current) {
        inputRef.current.value = '';
      }
    }
  };

  const onInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    void handleFile(e.target.files?.[0]);
  };

  const onDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    void handleFile(e.dataTransfer.files?.[0]);
  };

  return (
    <div className="space-y-2">
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        onChange={onInputChange}
        className="hidden"
      />

      {!value ? (
        <div
          onClick={() => !isCompressing && inputRef.current?.click()}
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={onDrop}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              inputRef.current?.click();
            }
          }}
          className={`flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed transition-colors cursor-pointer ${
            compact ? 'p-4' : 'p-5'
          } ${
            isDragging
              ? 'border-sky-500 bg-sky-50/70'
              : 'border-slate-300 bg-slate-50 hover:border-slate-400 hover:bg-slate-100/70'
          }`}
        >
          {isCompressing ? (
            <>
              <Loader2 className="w-6 h-6 animate-spin text-sky-600" />
              <p className="text-sm font-medium text-slate-700">
                กำลังบีบอัดไฟล์ภาพให้ขนาดเล็กที่สุด...
              </p>
              <p className="text-xs text-slate-500">ลดความละเอียดและแปลงเป็น WebP อัตโนมัติ</p>
            </>
          ) : (
            <>
              <UploadCloud className="w-6 h-6 text-slate-500" />
              <p className="text-sm font-medium text-slate-700 text-center">
                คลิกเพื่ออัปโหลดภาพถ่ายหน้างาน หรือลากไฟล์มาวาง
              </p>
              <p className="text-xs text-slate-500 text-center">
                ระบบจะบีบอัดไฟล์ให้เหลือขนาดเล็กสุด (&lt; 48 KB) ก่อนอัปโหลดเข้า Storage
              </p>
            </>
          )}
        </div>
      ) : (
        <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
          <SafeImage
            src={value.dataUrl}
            alt={value.file.name}
            className="w-full h-40 object-cover"
          />
          <div className="p-3 flex items-center justify-between gap-3 border-t border-slate-200 bg-slate-50">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 text-xs font-medium text-emerald-700">
                <FileCheck2 className="w-4 h-4 shrink-0" />
                <span className="truncate">{value.file.name}</span>
              </div>
              <p className="text-xs text-slate-600 tabular-nums mt-0.5">
                ขนาดเดิม {value.originalSizeKb} KB → บีบอัดเหลือ{' '}
                <strong className="text-slate-900">{value.compressedSizeKb} KB</strong> (ลดลง{' '}
                {value.savingsPercent}% · {value.width}×{value.height}px)
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                onChange(null);
                setErrorMsg(null);
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50 rounded-md transition-colors shrink-0 whitespace-nowrap"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>ลบรูป</span>
            </button>
          </div>
        </div>
      )}

      {errorMsg && (
        <p className="text-xs text-red-600 font-medium" role="alert">
          {errorMsg}
        </p>
      )}
    </div>
  );
}
