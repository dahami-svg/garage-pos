const MONTHS: Record<string, number> = {
  jan: 1,
  feb: 2,
  mar: 3,
  apr: 4,
  may: 5,
  jun: 6,
  jul: 7,
  aug: 8,
  sep: 9,
  oct: 10,
  nov: 11,
  dec: 12,
};

const DISPLAY_TIME_ZONE = "Asia/Colombo";

function two(value: number | string): string {
  return String(value).padStart(2, "0");
}

function formatDateParts(date: Date): string {
  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    timeZone: DISPLAY_TIME_ZONE,
  }).format(date);
}

function formatTimeParts(date: Date): string {
  return new Intl.DateTimeFormat("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: DISPLAY_TIME_ZONE,
  }).format(date);
}

/**
 * Returns the project-wide display date in DD/MM/YYYY format.
 * Accepts Date objects, ISO date strings, ISO timestamps and legacy
 * display strings such as "24 May 2026" or "24 May 2026, 10:18 AM".
 */
export function formatDisplayDate(value: Date | string | null | undefined): string {
  if (value === null || value === undefined) return "";
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? "" : formatDateParts(value);
  }

  const text = String(value).trim();
  if (!text) return "";

  const isoDate = text.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (isoDate) return `${isoDate[3]}/${isoDate[2]}/${isoDate[1]}`;

  const textDate = text.match(/^(\d{1,2})\s+([A-Za-z]{3,})\s+(\d{4})/);
  if (textDate) {
    const month = MONTHS[textDate[2].slice(0, 3).toLowerCase()];
    if (month) return `${two(textDate[1])}/${two(month)}/${textDate[3]}`;
  }

  const parsed = new Date(text);
  if (!Number.isNaN(parsed.getTime())) return formatDateParts(parsed);
  return text;
}

/**
 * Returns the project-wide display date and time in DD/MM/YYYY, HH:mm format.
 */
export function formatDisplayDateTime(value: Date | string | null | undefined): string {
  if (value === null || value === undefined) return "";
  if (value instanceof Date) {
    return Number.isNaN(value.getTime())
      ? ""
      : `${formatDateParts(value)}, ${formatTimeParts(value)}`;
  }

  const text = String(value).trim();
  if (!text) return "";

  const isoDateOnly = text.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (isoDateOnly) return `${isoDateOnly[3]}/${isoDateOnly[2]}/${isoDateOnly[1]}`;

  const isoLocal = text.match(
    /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::\d{2}(?:\.\d+)?)?$/,
  );
  if (isoLocal) {
    return `${isoLocal[3]}/${isoLocal[2]}/${isoLocal[1]}, ${isoLocal[4]}:${isoLocal[5]}`;
  }

  if (/^\d{4}-\d{2}-\d{2}[T ].*(?:Z|[+-]\d{2}:?\d{2})$/.test(text)) {
    const parsedIso = new Date(text);
    if (!Number.isNaN(parsedIso.getTime())) {
      return `${formatDateParts(parsedIso)}, ${formatTimeParts(parsedIso)}`;
    }
  }

  const textMatch = text.match(
    /^(\d{1,2})\s+([A-Za-z]{3,})\s+(\d{4})(?:,?\s+(\d{1,2}):(\d{2})\s*(AM|PM)?)?/i,
  );
  if (textMatch) {
    const month = MONTHS[textMatch[2].slice(0, 3).toLowerCase()];
    if (month) {
      const datePart = `${two(textMatch[1])}/${two(month)}/${textMatch[3]}`;
      if (!textMatch[4]) return datePart;
      let hour = Number(textMatch[4]);
      const meridiem = textMatch[6]?.toUpperCase();
      if (meridiem === "PM" && hour < 12) hour += 12;
      if (meridiem === "AM" && hour === 12) hour = 0;
      return `${datePart}, ${two(hour)}:${textMatch[5]}`;
    }
  }

  const parsed = new Date(text);
  if (!Number.isNaN(parsed.getTime())) {
    return `${formatDateParts(parsed)}, ${formatTimeParts(parsed)}`;
  }
  return text;
}
