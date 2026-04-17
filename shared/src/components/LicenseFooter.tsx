import React, { useMemo } from "react";
import { useAuth } from "../contexts/AuthContext";
import { AlertTriangle, XCircle, Info } from "lucide-react";

interface LicenseFooterProps {
  left?: string | number;
}

export function LicenseFooter({ left = 0 }: LicenseFooterProps) {
  const { licenseExpiryDate, isSuperAdmin, user, isTrialPeriod } = useAuth();

  const licenseData = useMemo(() => {
    if (!licenseExpiryDate || isSuperAdmin || !user) return null;

    const expiry = new Date(licenseExpiryDate);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    expiry.setHours(0, 0, 0, 0);

    const diffTime = expiry.getTime() - today.getTime();
    const daysLeft = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

    const formattedDate = expiry.toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    });

    return { daysLeft, formattedDate };
  }, [licenseExpiryDate, isSuperAdmin, user]);

  if (!licenseData) return null;

  const { daysLeft, formattedDate } = licenseData;

  const isExpired = daysLeft <= 0;
  const isTrial = isTrialPeriod && !isExpired;
  const isExpiring = !isTrialPeriod && !isExpired && daysLeft <= 15;

  // Only show for trial periods or when expiring soon (within 15 days)
  if (!isTrial && !isExpiring) return null;

  let bgColor = "linear-gradient(90deg, #fbbf24, #f59e0b)"; // Amber
  let textColor = "#451a03";
  let borderColor = "#d97706";
  let Icon = AlertTriangle;
  let message = `Your license will expire in ${daysLeft} ${daysLeft === 1 ? 'day' : 'days'} on ${formattedDate}. Please renew to avoid service interruption.`;

  if (isExpired) {
    bgColor = "linear-gradient(90deg, #ef4444, #dc2626)"; // Red
    textColor = "#FFFFFF";
    borderColor = "#991b1b";
    Icon = XCircle;
    message = `Your license has expired. This system will be deactivated. Please contact support.`;
  } else if (isTrial) {
    bgColor = "linear-gradient(90deg, #3b82f6, #2563eb)"; // Blue
    textColor = "#FFFFFF";
    borderColor = "#1d4ed8";
    Icon = Info;
    message = `Trial Period: Your trial ends in ${daysLeft} ${daysLeft === 1 ? 'day' : 'days'} on ${formattedDate}. Renew now for full access.`;
  }

  return (
    <div
      id="license-expiry-footer"
      style={{
        position: "fixed",
        bottom: 0,
        left: left,
        right: 0,
        zIndex: 9999,
        height: "48px",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "0 12px",
        fontSize: "14px",
        fontWeight: "600",
        textAlign: "center",
        color: textColor,
        background: bgColor,
        boxShadow: "0 -4px 12px rgba(0,0,0,0.15)",
        borderTop: `1px solid ${borderColor}`,
      }}
    >
      <div className="flex items-center gap-2 max-w-4xl">
        <Icon className="w-5 h-5 shrink-0" />
        <span>{message}</span>
      </div>
    </div>
  );
}
