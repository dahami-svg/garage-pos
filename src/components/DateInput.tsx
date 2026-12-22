import { useEffect, useState, type CSSProperties, type FocusEvent } from "react";
import { formatDisplayDate, formatDisplayDateTime } from "../lib/dateFormat";

function pad(value: number): string {
  return String(value).padStart(2, "0");
}

function toDisplay(value: string, withTime: boolean): string {
  if (!value) return "";
  return withTime ? formatDisplayDateTime(value) : formatDisplayDate(value);
}

/**
 * Parses DD/MM/YYYY (or DD/MM/YYYY HH:mm) into the ISO value used by forms.
 * Returns null when the text is incomplete/invalid.
 */
function parseInput(text: string, withTime: boolean): string | null {
  const trimmed = text.trim();
  if (!trimmed) return "";

  const match = trimmed.match(
    /^(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{4})(?:[ ,T]+(\d{1,2}):(\d{2})(?::\d{2})?\s*(AM|PM)?)?$/i,
  );
  if (!match) return null;

  const day = Number(match[1]);
  const month = Number(match[2]);
  const year = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }

  const isoDate = `${year}-${pad(month)}-${pad(day)}`;
  if (!withTime) return isoDate;

  let hour = match[4] ? Number(match[4]) : 0;
  const minute = match[5] ? Number(match[5]) : 0;
  const meridiem = match[6]?.toUpperCase();
  if (meridiem === "PM" && hour < 12) hour += 12;
  if (meridiem === "AM" && hour === 12) hour = 0;
  if (hour > 23 || minute > 59) return null;

  return `${isoDate}T${pad(hour)}:${pad(minute)}`;
}

type DateInputProps = {
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  withTime?: boolean;
  required?: boolean;
  disabled?: boolean;
  name?: string;
  placeholder?: string;
  className?: string;
  style?: CSSProperties;
};

/**
 * Date field that always displays DD/MM/YYYY (or DD/MM/YYYY, HH:mm)
 * regardless of the browser locale, while keeping the form value in ISO format.
 */
export function DateInput({
  value,
  defaultValue,
  onChange,
  withTime = false,
  required,
  disabled,
  name,
  placeholder,
  className,
  style,
}: DateInputProps) {
  const controlled = value !== undefined;
  const [internalValue, setInternalValue] = useState(defaultValue ?? "");
  const isoValue = controlled ? value : internalValue;
  const [text, setText] = useState(() => toDisplay(isoValue, withTime));
  const [focused, setFocused] = useState(false);

  useEffect(() => {
    if (!focused) setText(toDisplay(isoValue, withTime));
  }, [isoValue, withTime, focused]);

  const commit = (next: string) => {
    if (!controlled) setInternalValue(next);
    onChange?.(next);
  };

  const handleChange = (next: string) => {
    setText(next);
    const parsed = parseInput(next, withTime);
    if (parsed !== null) commit(parsed);
  };

  const handleBlur = (event: FocusEvent<HTMLInputElement>) => {
    setFocused(false);
    const parsed = parseInput(event.target.value, withTime);
    if (parsed !== null) commit(parsed);
  };

  return (
    <input
      type="text"
      name={name}
      value={text}
      placeholder={placeholder ?? (withTime ? "DD/MM/YYYY HH:mm" : "DD/MM/YYYY")}
      onChange={(event) => handleChange(event.target.value)}
      onFocus={() => setFocused(true)}
      onBlur={handleBlur}
      required={required}
      disabled={disabled}
      className={className}
      style={style}
      autoComplete="off"
    />
  );
}
