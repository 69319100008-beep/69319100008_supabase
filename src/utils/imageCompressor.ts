export interface CompressedImageResult {
  file: File;
  dataUrl: string;
  originalSizeKb: number;
  compressedSizeKb: number;
  savingsPercent: number;
  width: number;
  height: number;
  mimeType: string;
}

/**
 * บีบอัดไฟล์รูปภาพให้มีขนาดเล็กที่สุดเพื่อประหยัดพื้นที่ Supabase Storage
 * โดยปรับขนาดความกว้าง/สูงไม่เกิน 900px และลด quality แบบวนซ้ำจนได้ขนาดเล็กสุดที่ยังคมชัด
 */
export async function compressImageToSmallest(
  inputFile: File,
  targetMaxKb = 48
): Promise<CompressedImageResult> {
  if (!inputFile.type.startsWith('image/')) {
    throw new Error('กรุณาเลือกไฟล์รูปภาพเท่านั้น (JPG, PNG, WebP)');
  }

  const originalSizeKb = Math.max(0.1, Math.round((inputFile.size / 1024) * 10) / 10);

  const img = await loadImageFromFile(inputFile);
  let maxDim = 900;
  let width = img.naturalWidth || img.width;
  let height = img.naturalHeight || img.height;

  if (width > maxDim || height > maxDim) {
    if (width >= height) {
      height = Math.round((height * maxDim) / width);
      width = maxDim;
    } else {
      width = Math.round((width * maxDim) / height);
      height = maxDim;
    }
  }

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('เบราว์เซอร์ไม่รองรับการบีบอัดรูปภาพด้วย Canvas');
  }

  // ตรวจสอบว่าเบราว์เซอร์รองรับ WebP encode หรือไม่
  const supportsWebp = canvas.toDataURL('image/webp').startsWith('data:image/webp');
  const mimeType = supportsWebp ? 'image/webp' : 'image/jpeg';
  const ext = supportsWebp ? 'webp' : 'jpg';

  let bestBlob: Blob | null = null;
  let currentWidth = width;
  let currentHeight = height;

  // ลองลด quality และ scale ลงทีละขั้นจนได้ไฟล์ขนาดเล็กที่สุด (เป้าหมาย <= targetMaxKb)
  const scaleSteps = [1, 0.78, 0.6];
  const qualitySteps = [0.68, 0.52, 0.38, 0.28];

  outer: for (const scale of scaleSteps) {
    currentWidth = Math.max(320, Math.round(width * scale));
    currentHeight = Math.max(240, Math.round(height * scale));
    canvas.width = currentWidth;
    canvas.height = currentHeight;

    ctx.clearRect(0, 0, currentWidth, currentHeight);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, currentWidth, currentHeight);
    ctx.drawImage(img, 0, 0, currentWidth, currentHeight);

    for (const quality of qualitySteps) {
      const blob = await canvasToBlob(canvas, mimeType, quality);
      if (!bestBlob || blob.size < bestBlob.size) {
        bestBlob = blob;
      }
      if (blob.size / 1024 <= targetMaxKb) {
        bestBlob = blob;
        break outer;
      }
    }
  }

  if (!bestBlob) {
    throw new Error('ไม่สามารถประมวลผลการบีบอัดไฟล์รูปภาพได้');
  }

  const compressedSizeKb = Math.max(0.1, Math.round((bestBlob.size / 1024) * 10) / 10);
  const savingsPercent = Math.max(
    0,
    Math.round(((originalSizeKb - compressedSizeKb) / originalSizeKb) * 100)
  );

  const safeBaseName = inputFile.name.replace(/\.[^/.]+$/, '').replace(/[^a-zA-Z0-9_-]/g, '_');
  const compressedFile = new File([bestBlob], `${safeBaseName}_min.${ext}`, {
    type: mimeType,
    lastModified: Date.now(),
  });

  const dataUrl = await blobToDataUrl(bestBlob);

  return {
    file: compressedFile,
    dataUrl,
    originalSizeKb,
    compressedSizeKb,
    savingsPercent,
    width: currentWidth,
    height: currentHeight,
    mimeType,
  };
}

function loadImageFromFile(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('ไฟล์รูปภาพเสียหายหรือไม่สามารถอ่านได้'));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error('ไม่สามารถอ่านไฟล์จากอุปกรณ์ได้'));
    reader.readAsDataURL(file);
  });
}

function canvasToBlob(canvas: HTMLCanvasElement, mimeType: string, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error('ไม่สามารถแปลงภาพเป็น Blob ได้'));
      },
      mimeType,
      quality
    );
  });
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('ไม่สามารถสร้างตัวอย่างรูปภาพได้'));
    reader.readAsDataURL(blob);
  });
}
