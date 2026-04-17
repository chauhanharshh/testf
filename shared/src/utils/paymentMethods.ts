export const PAYMENT_METHODS = [
  "CASH",
  "UPI",
  "GPAY",
  "PHONEPE",
  "PAYTM",
  "BANK",
  "CARD",
  "ONLINE",
  "TRANSFER",
  "CHEQUE",
  "NEFT",
  "RTGS",
  "IMPS",
  "CREDIT",
  "COMPANY",
] as const;

export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const PAYMENT_CATEGORY_MAP: Record<string, "CASH" | "BANK" | "CREDIT"> = {
  CASH: "CASH",
  UPI: "BANK",
  GPAY: "BANK",
  PHONEPE: "BANK",
  PAYTM: "BANK",
  BANK: "BANK",
  CARD: "BANK",
  ONLINE: "BANK",
  TRANSFER: "BANK",
  CHEQUE: "BANK",
  NEFT: "BANK",
  RTGS: "BANK",
  IMPS: "BANK",
  CREDIT: "CREDIT",
  COMPANY: "CREDIT",
};

export const getPaymentCategory = (method: string) => {
  if (!method) return "CASH";
  return PAYMENT_CATEGORY_MAP[method.toUpperCase()] || "CASH";
};
