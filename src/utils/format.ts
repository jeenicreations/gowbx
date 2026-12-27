import { OfficeBranch, LiveLocationPing, LiveGpsStatus } from '../types';

export const BUSINESS_TZ = 'Asia/Kolkata';

/** Format WBxxx sequence number (continues smoothly past WB999 -> WB1000). */
export function formatStaffId(seq: number): string {
  return `WB${String(seq).padStart(3, '0')}`;
}

/** Current local date (YYYY-MM-DD) in Asia/Kolkata. */
export function getTodayIST(now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: BUSINESS_TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  const y = parts.find((p) => p.type === 'year')?.value ?? '2026';
  const m = parts.find((p) => p.type === 'month')?.value ?? '01';
  const d = parts.find((p) => p.type === 'day')?.value ?? '01';
  return `${y}-${m}-${d}`;
}

/** Shift a YYYY-MM-DD calendar date by `deltaDays`. */
export function addDaysToDateKey(dateKey: string, deltaDays: number): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(
    dt.getUTCDate()
  ).padStart(2, '0')}`;
}

export function getMonthPrefix(dateKey: string): string {
  return dateKey.slice(0, 7); // YYYY-MM
}

export function getYearPrefix(dateKey: string): string {
  return dateKey.slice(0, 4); // YYYY
}

/** Format integer paise as Indian rupee string with Indian digit grouping. */
export function formatINR(paise: number, showDecimals = false): string {
  const isNeg = paise < 0;
  const absPaise = Math.abs(Math.round(paise));
  const rupees = absPaise / 100;
  const formatted = new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: showDecimals || absPaise % 100 !== 0 ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(rupees);
  return isNeg ? `-${formatted}` : formatted;
}

/** Parse rupee input string safely to integer paise. Returns null if invalid or <= 0. */
export function parseRupeesToPaise(raw: string): number | null {
  const cleaned = raw.replace(/[₹,\s]/g, '');
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return null;
  const [whole, frac = ''] = cleaned.split('.');
  const paise = Number(whole) * 100 + Number(frac.padEnd(2, '0'));
  if (!Number.isSafeInteger(paise) || paise <= 0) return null;
  return paise;
}

/** Format UTC timestamp in Asia/Kolkata short time (e.g., 09:42 AM). */
export function formatTimeIST(utcIso?: string): string {
  if (!utcIso) return '—';
  const dt = new Date(utcIso);
  if (Number.isNaN(dt.getTime())) return '—';
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: BUSINESS_TZ,
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(dt);
}

/** Format UTC timestamp in Asia/Kolkata date + time. */
export function formatDateTimeIST(utcIso?: string): string {
  if (!utcIso) return '—';
  const dt = new Date(utcIso);
  if (Number.isNaN(dt.getTime())) return '—';
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: BUSINESS_TZ,
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(dt);
}

export function formatDateDisplay(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'UTC',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(dt);
}

export function formatDuration(minutes?: number): string {
  if (minutes === undefined || minutes === null || minutes < 0) return '—';
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${h}h ${String(m).padStart(2, '0')}m`;
}

/** Haversine distance in metres between two WGS84 coordinates. */
export function haversineMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

/** Find nearest office branch and whether coordinates are within radius. */
export function checkGeofence(
  lat: number,
  lng: number,
  branches: OfficeBranch[]
): { nearest: OfficeBranch; distanceMeters: number; inside: boolean } | null {
  if (!branches.length) return null;
  let nearest = branches[0];
  let minDist = haversineMeters(lat, lng, branches[0].lat, branches[0].lng);
  for (let i = 1; i < branches.length; i++) {
    const d = haversineMeters(lat, lng, branches[i].lat, branches[i].lng);
    if (d < minDist) {
      minDist = d;
      nearest = branches[i];
    }
  }
  return {
    nearest,
    distanceMeters: Math.round(minDist),
    inside: minDist <= nearest.radiusMeters,
  };
}

/** Classify Live GPS ping: stale > 90s or weak accuracy > 80m is NOT evidence of leaving. */
export function classifyLiveStatus(
  ping: LiveLocationPing | undefined,
  branches: OfficeBranch[],
  nowMs: number = Date.now()
): { status: LiveGpsStatus; branchName?: string; distanceMeters?: number; ageSeconds?: number } {
  if (!ping || !ping.sharingEnabled) return { status: 'Offline' };
  const ageSeconds = Math.max(0, Math.round((nowMs - new Date(ping.updatedAtUtc).getTime()) / 1000));
  if (ageSeconds > 90) {
    return { status: 'Offline', ageSeconds };
  }
  if (ping.accuracyMeters > 80) {
    return { status: 'Uncertain', ageSeconds };
  }
  const geo = checkGeofence(ping.lat, ping.lng, branches);
  if (!geo) return { status: 'Uncertain', ageSeconds };
  if (geo.inside) {
    return {
      status: 'Inside',
      branchName: geo.nearest.name,
      distanceMeters: geo.distanceMeters,
      ageSeconds,
    };
  }
  return {
    status: 'Outside',
    branchName: geo.nearest.name,
    distanceMeters: geo.distanceMeters,
    ageSeconds,
  };
}

/** Generate high-entropy revocable token for personal attendance links. */
export function generateSecureToken(): string {
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export function generateId(prefix: string): string {
  const rand = crypto.getRandomValues(new Uint32Array(2));
  return `${prefix}_${Date.now().toString(36)}_${rand[0].toString(36)}${rand[1].toString(36)}`;
}

/** Protect CSV/spreadsheet exports against formula injection. */
export function csvSafeCell(value: string): string {
  const s = String(value ?? '');
  const trimmed = s.replace(/\r?\n/g, ' ');
  const neutralized = /^[=+\-@\t\r]/.test(trimmed) ? `'${trimmed}` : trimmed;
  return `"${neutralized.replace(/"/g, '""')}"`;
}

/** Normalize Indian phone numbers for deduplication without false merges. */
export function normalizeIndianPhone(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) return digits.slice(2);
  if (digits.length === 11 && digits.startsWith('0')) return digits.slice(1);
  if (digits.length === 10) return digits;
  return digits;
}

/** Build WhatsApp link from phone number. */
export function toWhatsAppUrl(phone: string, text?: string): string {
  const norm = normalizeIndianPhone(phone);
  const num = norm.length === 10 ? `91${norm}` : norm;
  return `https://wa.me/${num}${text ? `?text=${encodeURIComponent(text)}` : ''}`;
}

export function isValidHttpsUrl(url: string): boolean {
  try {
    const parsed = new URL(url.trim());
    return parsed.protocol === 'https:' && parsed.hostname.includes('.');
  } catch {
    return false;
  }
}

/** Parse unstructured pasted Google business listings into structured rows. */
export interface ParsedListingDraft {
  businessName: string;
  category: string;
  address: string;
  city: string;
  website: string;
  phone: string;
  whatsapp: string;
  email: string;
  rawSource: string;
}

export function parseBusinessListingsText(
  rawText: string,
  defaultCity = '',
  defaultCategory = ''
): ParsedListingDraft[] {
  const blocks = rawText
    .split(/\n{2,}|(?=^-{3,}$)/gm)
    .map((b) => b.replace(/^-+$/gm, '').trim())
    .filter((b) => b.length > 0);

  return blocks.map((block) => {
    const lines = block
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);

    const emailMatch = block.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i);
    const urlMatch = block.match(/https?:\/\/[^\s,]+|www\.[^\s,]+/i);
    const phoneMatches = block.match(/(?:\+91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}|(?:\+91[\s-]?)?[6-9]\d{9}/g) || [];
    const waMatch = block.match(/(?:wa|whatsapp)[:\s]*((?:\+91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}|[6-9]\d{9})/i);

    let businessName = lines[0] || '';
    let category = defaultCategory;
    let address = '';
    let city = defaultCity;

    // Extract labeled lines if structured
    for (const line of lines) {
      if (/^(name|business)[:\s]/i.test(line)) {
        businessName = line.replace(/^(name|business)[:\s]*/i, '').trim();
      } else if (/^category[:\s]/i.test(line)) {
        category = line.replace(/^category[:\s]*/i, '').trim();
      } else if (/^city[:\s]/i.test(line)) {
        city = line.replace(/^city[:\s]*/i, '').trim();
      } else if (/^address[:\s]/i.test(line)) {
        address = line.replace(/^address[:\s]*/i, '').trim();
      }
    }

    if (!address) {
      const addrLine = lines.find(
        (l) =>
          l !== businessName &&
          !/^category[:\s]/i.test(l) &&
          !/^(?:\+91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}$/.test(l) &&
          !l.includes('@') &&
          !l.startsWith('http')
      );
      if (addrLine) address = addrLine.replace(/^address[:\s]*/i, '').trim();
    }

    // Guess city from known Andhra/Telangana cities if missing
    if (!city) {
      const cityHit = block.match(
        /\b(Vijayawada|Ongole|Guntur|Hyderabad|Visakhapatnam|Vizag|Tirupati|Nellore|Kurnool|Warangal|Rajahmundry|Kakinada)\b/i
      );
      if (cityHit) city = cityHit[1];
    }

    const cleanWebsite = urlMatch
      ? urlMatch[0].startsWith('http')
        ? urlMatch[0]
        : `https://${urlMatch[0]}`
      : '';

    const primaryPhone = phoneMatches[0] ? normalizeIndianPhone(phoneMatches[0]) : '';
    const whatsapp = waMatch ? normalizeIndianPhone(waMatch[1]) : primaryPhone;

    return {
      businessName: businessName.replace(/^(name|business)[:\s]*/i, '').trim(),
      category: category.trim(),
      address: address.trim(),
      city: city.trim(),
      website: cleanWebsite,
      phone: primaryPhone,
      whatsapp,
      email: emailMatch ? emailMatch[0] : '',
      rawSource: block,
    };
  });
}
