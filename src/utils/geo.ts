/**
 * คำนวณระยะทางระหว่างพิกัด GPS 2 จุด (Haversine formula) เป็นกิโลเมตร
 */
export function calculateDistanceKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 100) / 100;
}

function toRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

/**
 * ประมาณเวลาเดินทางในเขตเมือง (เฉลี่ย ~26 กม./ชม. รวมรถติดและจอดรถ)
 */
export function estimateTravelMinutes(distanceKm: number): number {
  if (distanceKm <= 0.2) return 2;
  const minutes = Math.round((distanceKm / 26) * 60) + 3;
  return Math.max(3, minutes);
}

/**
 * สร้างลิงก์นำทาง Google Maps แบบเปิดแท็บใหม่ (หลีกเลี่ยง window.open)
 */
export function buildGoogleMapsDirectionUrl(
  originLat: number,
  originLng: number,
  destLat: number,
  destLng: number
): string {
  return `https://www.google.com/maps/dir/?api=1&origin=${originLat},${originLng}&destination=${destLat},${destLng}&travelmode=driving`;
}

export function formatCoord(val: number): string {
  return val.toFixed(4);
}
