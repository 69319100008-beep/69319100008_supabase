import { useEffect, useState } from 'react';
import { ImageOff, Loader2 } from 'lucide-react';

interface SafeImageProps {
  src: string | null | undefined;
  alt: string;
  className?: string;
  fallbackText?: string;
  emptyText?: string;
}

export function SafeImage({
  src,
  alt,
  className = 'w-full h-48 object-cover',
  fallbackText = 'ไม่สามารถโหลดรูปภาพได้',
  emptyText = 'ไม่มีรูปภาพประกอบ',
}: SafeImageProps) {
  const [hasError, setHasError] = useState(false);
  const [isLoading, setIsLoading] = useState(Boolean(src));

  useEffect(() => {
    setHasError(false);
    setIsLoading(Boolean(src));
  }, [src]);

  if (!src) {
    return (
      <div
        className={`flex flex-col items-center justify-center gap-2 bg-slate-100 border border-slate-200 text-slate-500 px-4 py-6 text-center ${className}`}
      >
        <ImageOff className="w-6 h-6 text-slate-400" />
        <span className="text-xs font-medium">{emptyText}</span>
      </div>
    );
  }

  if (hasError) {
    return (
      <div
        role="alert"
        className={`flex flex-col items-center justify-center gap-1.5 bg-red-50/70 border border-red-200 text-red-700 px-4 py-6 text-center ${className}`}
      >
        <ImageOff className="w-6 h-6 text-red-500" />
        <span className="text-xs font-medium">{fallbackText}</span>
        <span className="text-[11px] text-red-600/80 line-clamp-1 max-w-full">{alt}</span>
      </div>
    );
  }

  return (
    <div className="relative overflow-hidden bg-slate-100">
      {isLoading && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 bg-slate-100 text-slate-500 z-10">
          <Loader2 className="w-5 h-5 animate-spin text-sky-600" />
          <span className="text-[11px]">กำลังโหลดรูปภาพ...</span>
        </div>
      )}
      <img
        src={src}
        alt={alt}
        referrerPolicy="no-referrer"
        onLoad={() => setIsLoading(false)}
        onError={() => {
          setIsLoading(false);
          setHasError(true);
        }}
        className={className}
      />
    </div>
  );
}
