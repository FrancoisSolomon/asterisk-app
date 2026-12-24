import type { DayKey, OpeningHours } from "@/types/study-spot";

export const RESERVATION_TIMEZONE = "Europe/Amsterdam";

const DAY_KEYS_BY_JS_DOW: DayKey[] = [
	"sun",
	"mon",
	"tue",
	"wed",
	"thu",
	"fri",
	"sat",
];

export function getDateIsoInTimezone(
	offsetDays = 0,
	timezone = RESERVATION_TIMEZONE,
): string {
	const date = new Date(Date.now() + offsetDays * 86_400_000);
	const parts = new Intl.DateTimeFormat("en-CA", {
		timeZone: timezone,
		year: "numeric",
		month: "2-digit",
		day: "2-digit",
	}).formatToParts(date);

	const year = parts.find((p) => p.type === "year")?.value ?? "2026";
	const month = parts.find((p) => p.type === "month")?.value ?? "01";
	const day = parts.find((p) => p.type === "day")?.value ?? "01";
	return `${year}-${month}-${day}`;
}

export function getDayHoursForDate(
	openingHours: OpeningHours | null | undefined,
	dateIso: string,
): { closed: boolean; open: string | null; close: string | null } {
	if (!openingHours) return { closed: true, open: null, close: null };
	const [y, m, d] = dateIso.split("-").map(Number);
	const dt = new Date(Date.UTC(y, (m ?? 1) - 1, d ?? 1));
	const key = DAY_KEYS_BY_JS_DOW[dt.getUTCDay()] ?? "mon";
	const entry = openingHours[key];
	if (!entry || entry.closed || !entry.open || !entry.close) {
		return { closed: true, open: null, close: null };
	}
	return { closed: false, open: entry.open, close: entry.close };
}

export function timeToMinutes(hhmm: string): number {
	const [h, m] = hhmm.split(":").map(Number);
	return (h ?? 0) * 60 + (m ?? 0);
}

export function minutesToHhmm(mins: number): string {
	const h = Math.floor(mins / 60);
	const m = mins % 60;
	return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

export function buildTimeOptions(
	openStr: string | null,
	closeStr: string | null,
	stepMinutes = 30,
): string[] {
	if (!openStr || !closeStr) return [];
	const start = timeToMinutes(openStr);
	const end = timeToMinutes(closeStr);
	if (end <= start) return [];

	const list: string[] = [];
	for (let m = start; m <= end; m += stepMinutes) {
		list.push(minutesToHhmm(m));
	}
	return list;
}

export function getMinBookableDateAndMinutes(
	now = new Date(),
	timezone = RESERVATION_TIMEZONE,
): { dateIso: string; minutes: number } {
	const plus30Ms = now.getTime() + 30 * 60_000;
	const slotMs = 30 * 60_000;
	const roundedMs = Math.ceil(plus30Ms / slotMs) * slotMs;
	const rounded = new Date(roundedMs);

	const parts = new Intl.DateTimeFormat("en-CA", {
		timeZone: timezone,
		year: "numeric",
		month: "2-digit",
		day: "2-digit",
		hour: "2-digit",
		minute: "2-digit",
		hour12: false,
	}).formatToParts(rounded);

	const year = parts.find((p) => p.type === "year")?.value ?? "2026";
	const month = parts.find((p) => p.type === "month")?.value ?? "01";
	const day = parts.find((p) => p.type === "day")?.value ?? "01";
	const hour = Number(parts.find((p) => p.type === "hour")?.value ?? "0");
	const minute = Number(parts.find((p) => p.type === "minute")?.value ?? "0");

	return {
		dateIso: `${year}-${month}-${day}`,
		minutes: hour * 60 + minute,
	};
}

export function formatCalendarChip(
	dateIso: string,
	offsetDays: number,
): { top: string; bottom: string } {
	const [y, m, d] = dateIso.split("-").map(Number);
	const dt = new Date(Date.UTC(y, (m ?? 1) - 1, d ?? 1));
	const weekday =
		offsetDays === 0
			? "Vandaag"
			: offsetDays === 1
				? "Morgen"
				: dt.toLocaleDateString("nl-NL", { weekday: "short", timeZone: "UTC" });
	const bottom = dt.toLocaleDateString("nl-NL", {
		day: "numeric",
		month: "short",
		timeZone: "UTC",
	});
	return { top: weekday, bottom };
}

export function formatTimeShort(
	iso: string,
	timezone = RESERVATION_TIMEZONE,
): string {
	return new Date(iso).toLocaleTimeString("nl-NL", {
		hour: "2-digit",
		minute: "2-digit",
		timeZone: timezone,
	});
}

export function formatReservationRange(
	startsAt: string,
	endsAt: string,
	timezone = RESERVATION_TIMEZONE,
): string {
	const startDate = new Date(startsAt).toLocaleDateString("nl-NL", {
		weekday: "short",
		day: "numeric",
		month: "short",
		timeZone: timezone,
	});
	return `${startDate} · ${formatTimeShort(startsAt, timezone)}–${formatTimeShort(endsAt, timezone)}`;
}
