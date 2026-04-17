export const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

export function todayIST(): string {
  return new Date(Date.now() + IST_OFFSET_MS)
    .toISOString()
    .slice(0, 10);
}

export function parseISTDate(dateStr: string): Date {
  if (!dateStr) return new Date();
  if (dateStr.includes('T')) {
    if (!dateStr.includes('+') && !dateStr.includes('Z')) {
      const parts = dateStr.split(':');
      const normalized = parts.length === 2 ? `${dateStr}:00` : dateStr;
      return new Date(`${normalized}+05:30`);
    }
    return new Date(dateStr);
  }
  return new Date(`${dateStr}T00:00:00+05:30`);
}

export function nightsBetween(checkIn: string, checkOut: string): number {
  if (!checkIn || !checkOut) {
    console.warn("[nightsBetween] Missing date input:", { checkIn, checkOut });
    return 1;
  }

  // Extract date part only for base calendar calculation
  const checkInDate = checkIn.slice(0, 10);
  const checkOutDate = checkOut.slice(0, 10);

  const start = parseISTDate(checkInDate);
  const end = parseISTDate(checkOutDate);
  const ms = end.getTime() - start.getTime();
  const baseNights = Math.round(ms / 86_400_000);

  // Late check-out logic: if check-out is after 11:00 AM, add 1 night
  let isLate = false;
  if (checkOut.includes('T')) {
    const timePart = checkOut.split('T')[1].slice(0, 5); // "HH:mm"
    const [h, m] = timePart.split(':').map(Number);
    if (h > 11 || (h === 11 && m > 0)) {
      isLate = true;
    }
  }

  const result = Math.max(1, baseNights + (isLate ? 1 : 0));
  
  return result;
}



export function nowIST(): Date {
  return new Date(Date.now() + IST_OFFSET_MS);
}

export function getStayBreakdown(
  checkInDate: any,
  checkInTime: string,
  checkOutDate: any,
  checkOutTime: string
) {
  if (!checkInDate || !checkOutDate) return { baseNights: 1, earlyNights: 0, lateNights: 0, totalNights: 1 };

  const ciStr = typeof checkInDate === 'string' ? checkInDate : checkInDate.toISOString();
  const coStr = typeof checkOutDate === 'string' ? checkOutDate : checkOutDate.toISOString();
  
  const start = parseISTDate(ciStr);
  const end = parseISTDate(coStr);
  
  const msPerDay = 1000 * 60 * 60 * 24;
  const calendarNights = Math.max(0, Math.round((end.getTime() - start.getTime()) / msPerDay));

  const [ciH] = (checkInTime || "11:00").split(":").map(Number);
  const isEarly = ciH < 9;

  const [coH, coM] = (checkOutTime || "11:00").split(":").map(Number);
  const isLate = coH > 13 || (coH === 13 && (coM || 0) > 0);

  const baseNights = calendarNights === 0 && !isEarly && !isLate ? 1 : calendarNights;

  return {
    baseNights,
    earlyNights: isEarly ? 1 : 0,
    lateNights: isLate ? 1 : 0,
    totalNights: Math.max(1, baseNights + (isEarly ? 1 : 0) + (isLate ? 1 : 0))
  };
}

/**
 * Judge if a room is in "Must Check" state.
 * Returns true if check-out date is today or in the past.
 */
export function isMustCheck(checkOutDate: string, businessDay?: string): boolean {
  if (!checkOutDate) return false;
  const today = businessDay ? businessDay.split("T")[0] : todayIST();
  return checkOutDate <= today;
}
