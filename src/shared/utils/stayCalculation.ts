export const isEarlyCheckin = (checkInTime: string): boolean => {
  if (!checkInTime) return false;
  const [h] = String(checkInTime).split(":").map(Number);
  const hours = Number.isFinite(h) ? h : 14;
  return hours < 9;
};

export const isLateCheckout = (checkOutTime: string): boolean => {
  if (!checkOutTime) return false;
  const [h, m] = String(checkOutTime).split(":").map(Number);
  const hours = Number.isFinite(h) ? h : 11;
  const minutes = Number.isFinite(m) ? m : 0;
  return hours > 11 || (hours === 11 && minutes > 0);
};
