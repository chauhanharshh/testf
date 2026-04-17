import * as React from "react";
import { useState, useEffect } from "react";
import { Input } from "./input";

interface NumericInputProps extends Omit<React.ComponentProps<typeof Input>, 'value' | 'onChange'> {
  value: number | string;
  onChange: (value: number) => void;
  allowEmpty?: boolean;
}

export function NumericInput({ value, onChange, className, onFocus, ...props }: NumericInputProps) {
  // Internal state to handle the raw string input (e.g. for backspace or leading zeros)
  const [displayValue, setDisplayValue] = useState<string>(value?.toString() || "");

  // Sync internal state with external prop if it changes outside
  useEffect(() => {
    const numericValue = typeof value === 'number' ? value : parseFloat(value) || 0;
    const currentNumericDisplay = parseFloat(displayValue) || 0;
    
    if (numericValue !== currentNumericDisplay && displayValue !== "") {
      setDisplayValue(value.toString());
    } else if (value === 0 && displayValue === "") {
        // Keep it empty if it was explicitly cleared
    } else if (value !== undefined && displayValue === "" && value !== 0) {
        setDisplayValue(value.toString());
    }
  }, [value]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    let val = e.target.value;

    // Allow only numeric characters and one decimal point
    if (val !== "" && !/^-?\d*\.?\d*$/.test(val)) return;

    // Handle leading zero replacement: 
    // If the value was "0" and user types a digit, replace the "0"
    if (displayValue === "0" && val.length > 1 && val.startsWith("0") && val[1] !== ".") {
      val = val.substring(1);
    }

    setDisplayValue(val);
    
    // Notify parent with numeric value
    const numericValue = val === "" || val === "-" ? 0 : parseFloat(val);
    if (!isNaN(numericValue)) {
      onChange(numericValue);
    }
  };

  const handleFocus = (e: React.FocusEvent<HTMLInputElement>) => {
    e.target.select();
    if (onFocus) onFocus(e);
  };

  return (
    <Input
      {...props}
      type="text"
      inputMode="decimal"
      value={displayValue}
      onChange={handleChange}
      onFocus={handleFocus}
      className={className}
    />
  );
}
