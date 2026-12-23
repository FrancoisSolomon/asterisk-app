import type { OpeningHours, StudySpot } from "@/types/study-spot";

export type {
	DayKey,
	DayOpeningHours,
	OpeningHours,
	StudySpot,
} from "@/types/study-spot";

let currentSpot: StudySpot | null = null;
const listeners = new Set<(spot: StudySpot | null) => void>();

function normalizeOpeningHours(
	hours: StudySpot["opening_hours"] | string | null | undefined,
): OpeningHours | null {
	if (!hours || typeof hours === "string") return null;
	return hours;
}

export function setSelectedSpot(spot: StudySpot | null) {
	currentSpot = spot
		? {
				...spot,
				address: spot.address ?? "",
				opening_hours: normalizeOpeningHours(spot.opening_hours),
			}
		: null;
	listeners.forEach((listener) => listener(currentSpot));
}

export function getSelectedSpot(): StudySpot | null {
	return currentSpot;
}

export function subscribeSelectedSpot(
	listener: (spot: StudySpot | null) => void,
) {
	listeners.add(listener);
	return () => {
		listeners.delete(listener);
	};
}
