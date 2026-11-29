export interface IcsSessionItem {
  id: string;
  title: string;
  description: string;
  speakerName: string;
  roomName: string;
  roomLocation: string;
  meetingUrl?: string;
  dayNumber: number;
  startTime: string;
  endTime: string;
}

function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/\r\n|\r|\n/g, "\\n")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,");
}

function parseBaseDate(eventDate: string): Date {
  const trimmed = eventDate.trim();
  const ymdMatch = /^(\d{4})-(\d{2})-(\d{2})/.exec(trimmed);
  if (ymdMatch) {
    const year = Number(ymdMatch[1]);
    const month = Number(ymdMatch[2]) - 1;
    const day = Number(ymdMatch[3]);
    return new Date(Date.UTC(year, month, day));
  }

  if (trimmed) {
    const parsed = new Date(trimmed);
    if (!Number.isNaN(parsed.getTime())) {
      return new Date(
        Date.UTC(
          parsed.getUTCFullYear(),
          parsed.getUTCMonth(),
          parsed.getUTCDate()
        )
      );
    }
  }

  const now = new Date();
  return new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())
  );
}

function parseTimeParts(timeStr: string, fallbackHour: number): [number, number] {
  const match = /^(\d{1,2}):(\d{2})/.exec(timeStr.trim());
  if (!match) return [fallbackHour, 0];
  const hours = Math.min(23, Math.max(0, Number(match[1])));
  const minutes = Math.min(59, Math.max(0, Number(match[2])));
  return [hours, minutes];
}

function pad2(n: number): string {
  return n.toString().padStart(2, "0");
}

function formatLocalDateTime(baseDate: Date, dayOffset: number, timeStr: string, fallbackHour: number): string {
  const date = new Date(baseDate.getTime());
  date.setUTCDate(date.getUTCDate() + Math.max(0, dayOffset));
  const [hours, minutes] = parseTimeParts(timeStr, fallbackHour);
  return `${date.getUTCFullYear()}${pad2(date.getUTCMonth() + 1)}${pad2(
    date.getUTCDate()
  )}T${pad2(hours)}${pad2(minutes)}00`;
}

function formatUtcTimestamp(date: Date): string {
  return `${date.getUTCFullYear()}${pad2(date.getUTCMonth() + 1)}${pad2(
    date.getUTCDate()
  )}T${pad2(date.getUTCHours())}${pad2(date.getUTCMinutes())}${pad2(
    date.getUTCSeconds()
  )}Z`;
}

export function generateIcsCalendar(params: {
  eventTitle: string;
  eventDate: string;
  location: string;
  slug: string;
  items: IcsSessionItem[];
}): string {
  const baseDate = parseBaseDate(params.eventDate);
  const dtstamp = formatUtcTimestamp(new Date());
  const safeSlug = params.slug.replace(/[^a-zA-Z0-9-]/g, "") || "campi";

  const lines: string[] = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Campi//Barcamp Scheduler//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    `X-WR-CALNAME:${escapeIcsText(params.eventTitle)}`,
  ];

  for (const item of params.items) {
    const dayOffset = Math.max(0, (item.dayNumber || 1) - 1);
    const dtStart = formatLocalDateTime(baseDate, dayOffset, item.startTime, 9);
    const dtEnd = formatLocalDateTime(baseDate, dayOffset, item.endTime, 10);

    const descParts: string[] = [];
    if (item.speakerName.trim()) {
      descParts.push(`Speaker: ${item.speakerName.trim()}`);
    }
    if (item.meetingUrl?.trim()) {
      descParts.push(`Join room: ${item.meetingUrl.trim()}`);
    }
    if (item.description.trim()) {
      descParts.push(item.description.trim());
    }
    const fullDescription = descParts.join("\n\n");

    const locParts = [
      item.roomName.trim(),
      item.roomLocation.trim(),
      params.location.trim(),
    ].filter(Boolean);
    const fullLocation =
      item.meetingUrl?.trim() && !item.roomLocation.trim()
        ? `${item.roomName.trim()} (${item.meetingUrl.trim()})`
        : locParts.join(" - ");

    lines.push("BEGIN:VEVENT");
    lines.push(`UID:${item.id}@${safeSlug}.campi`);
    lines.push(`DTSTAMP:${dtstamp}`);
    lines.push(`DTSTART:${dtStart}`);
    lines.push(`DTEND:${dtEnd}`);
    lines.push(`SUMMARY:${escapeIcsText(item.title)}`);
    if (fullDescription) {
      lines.push(`DESCRIPTION:${escapeIcsText(fullDescription)}`);
    }
    if (fullLocation) {
      lines.push(`LOCATION:${escapeIcsText(fullLocation)}`);
    }
    lines.push("END:VEVENT");
  }

  lines.push("END:VCALENDAR");
  return lines.join("\r\n") + "\r\n";
}
