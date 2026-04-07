export function formatCurrency(amount: number | string): string {
    const num = typeof amount === 'string' ? parseFloat(amount) : amount;
    return new Intl.NumberFormat('en-IN', {
        style: 'currency',
        currency: 'INR',
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    }).format(num || 0);
}

export function formatDate(date: string | Date): string {
    if (!date) return 'N/A';
    const d = new Date(date);
    return d.toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
    });
}

export function formatDateTime(date: string | Date | null | undefined): string {
    if (!date) return '-';
    let d: Date;
    if (typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(date)) {
        // Force local noon for consistency if only date provided
        d = new Date(`${date}T12:00:00`);
    } else {
        d = new Date(date);
    }
    if (Number.isNaN(d.getTime())) return '-';
    return d.toLocaleString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        hour12: true,
    });
}

type MaybeRecord = Record<string, any> | null | undefined;

const DAY_MS = 1000 * 60 * 60 * 24;

function firstNonEmpty(...values: any[]): string {
    for (const value of values) {
        if (value === null || value === undefined) continue;
        const str = String(value).trim();
        if (str) return str;
    }
    return '';
}

function parseCheckInDateTime(rawValue: string, fallbackDate?: string): Date | null {
    if (!rawValue) return null;

    const normalized = rawValue.trim();
    const timeOnlyPattern = /^\d{1,2}:\d{2}(:\d{2})?$/;
    const hasAmPm = /\b(am|pm)\b/i.test(normalized);

    if (timeOnlyPattern.test(normalized) && fallbackDate) {
        const isoCandidate = new Date(`${fallbackDate}T${normalized}`);
        return Number.isNaN(isoCandidate.getTime()) ? null : isoCandidate;
    }

    if (hasAmPm && fallbackDate) {
        const candidate = new Date(`${fallbackDate} ${normalized}`);
        return Number.isNaN(candidate.getTime()) ? null : candidate;
    }

    const direct = new Date(normalized);
    return Number.isNaN(direct.getTime()) ? null : direct;
}

export function getActualCheckInValue(checkin?: MaybeRecord, reservation?: MaybeRecord): string {
    return firstNonEmpty(
        checkin?.checkInTime,
        checkin?.actualCheckIn,
        checkin?.arrivalTime,
        reservation?.checkInTime,
        reservation?.arrivalTime,
    );
}

export function formatActualCheckInDateTime(
    checkin?: MaybeRecord,
    reservation?: MaybeRecord,
    fallbackDate?: string,
    fallbackTime?: string,
): string {
    const resolvedTime =
        getActualCheckInValue(checkin, reservation) || fallbackTime;
    const referenceDate =
        fallbackDate ||
        firstNonEmpty(checkin?.checkInDate, reservation?.checkInDate);

    const parsed = parseCheckInDateTime(resolvedTime, referenceDate || undefined);
    if (parsed) {
        return formatDateTime(parsed);
    }

    if (referenceDate) {
        const date = new Date(referenceDate);
        if (!Number.isNaN(date.getTime())) {
            return date.toLocaleDateString('en-IN');
        }
    }

    return '-';
}

export function formatCheckOutDateTime(
    booking?: MaybeRecord,
    reservation?: MaybeRecord,
    fallbackDate?: string,
    fallbackTime?: string,
): string {
    const resolvedCheckOutTime = firstNonEmpty(
        booking?.checkOutTime,
        reservation?.checkOutTime,
        fallbackTime,
        "12:00"
    );
    
    const referenceDate =
        fallbackDate ||
        firstNonEmpty(booking?.checkOutDate, reservation?.checkOutDate);

    if (referenceDate) {
        const datePart = typeof referenceDate === 'string' ? referenceDate.split('T')[0] : new Date(referenceDate).toISOString().split('T')[0];
        const parsed = parseCheckInDateTime(resolvedCheckOutTime, datePart);
        if (parsed) {
            return formatDateTime(parsed);
        }
        
        // Fallback to just the date if time parsing fails
        const date = new Date(referenceDate);
        if (!Number.isNaN(date.getTime())) {
            return formatDateTime(datePart); // This will trigger the noon default in formatDateTime
        }
    }

    return '-';
}

export function toDateWithNoonDefault(input: string | Date): Date {
    if (input instanceof Date) return new Date(input);

    const raw = String(input || '').trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
        return new Date(`${raw}T12:00:00`);
    }

    return new Date(raw);
}

function isAfterNoon(value: Date): boolean {
    const hours = value.getHours();
    const minutes = value.getMinutes();
    const seconds = value.getSeconds();
    const millis = value.getMilliseconds();
    return hours > 12 || (hours === 12 && (minutes > 0 || seconds > 0 || millis > 0));
}

export function calculateRoomDays(
    checkInTime: string | Date,
    checkOutTime: string | Date,
    standardCheckOut: string = "12:00"
): number {
    const ci = toDateWithNoonDefault(checkInTime);
    const co = toDateWithNoonDefault(checkOutTime);

    if (Number.isNaN(ci.getTime()) || Number.isNaN(co.getTime())) {
        return 1;
    }

    // 1. Calculate Base Nights (Date difference)
    const ciDate = new Date(ci);
    ciDate.setHours(0, 0, 0, 0);
    const coDate = new Date(co);
    coDate.setHours(0, 0, 0, 0);

    let days = Math.floor((coDate.getTime() - ciDate.getTime()) / DAY_MS);

    // 2. Early Check-In Rule: Before 9:00 AM
    const ciHours = ci.getHours();
    if (ciHours < 9) {
        days += 1;
    }

    // 3. Late Check-Out Rule: After standard time (default 12:00 PM)
    const [stdH, stdM] = standardCheckOut.split(':').map(Number);
    const coHours = co.getHours();
    const coMinutes = co.getMinutes();

    if (coHours > stdH || (coHours === stdH && coMinutes > (stdM || 0))) {
        days += 1;
    }

    // 4. Minimum 1 Day
    return Math.max(days, 1);
}

export function daysBetween(a: string | Date, b: string | Date): number {
    return calculateRoomDays(a, b);
}

export function generateId(): string {
    return Math.random().toString(36).substr(2, 9);
}
