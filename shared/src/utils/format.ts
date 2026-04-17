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
    if (typeof date === 'string') {
        const raw = date.trim();
        if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
            d = new Date(`${raw}T11:00:00`);
        } else if (/^\d{4}-\d{2}-\d{2}(T00:00:00| 00:00:00)/.test(raw)) {
            // Normalize zeroed timestamps to prevent UTC -> IST drift (05:30 AM bug)
            d = new Date(`${raw.substring(0, 10)}T11:00:00`);
        } else {
            d = new Date(date);
        }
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
    const datePart = fallbackDate ? String(fallbackDate).substring(0, 10) : null;
    const timeOnlyPattern = /^\d{1,2}:\d{2}(:\d{2})?$/;
    const hasAmPm = /\b(am|pm)\b/i.test(normalized);

    if (timeOnlyPattern.test(normalized) && datePart) {
        const isoCandidate = new Date(`${datePart}T${normalized}`);
        return Number.isNaN(isoCandidate.getTime()) ? null : isoCandidate;
    }

    if (hasAmPm && datePart) {
        const candidate = new Date(`${datePart} ${normalized}`);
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
        (getActualCheckInValue(checkin, reservation) || fallbackTime) || "";
    const referenceDate =
        fallbackDate ||
        firstNonEmpty(checkin?.checkInDate, reservation?.checkInDate);

    const parsed = parseCheckInDateTime(resolvedTime, referenceDate || undefined);
    if (parsed) {
        return formatDateTime(parsed);
    }

    if (referenceDate) {
        return formatDateTime(referenceDate);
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
        "11:00"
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
            return formatDateTime(datePart); // This will trigger the 11:00 default in formatDateTime
        }
    }

    return '-';
}

export function toDateWithNoonDefault(input: string | Date): Date {
    if (input instanceof Date) return new Date(input);

    const raw = String(input || '').trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
        return new Date(`${raw}T11:00:00`);
    }

    return new Date(raw);
}


export function generateId(): string {
    return Math.random().toString(36).substr(2, 9);
}
