import type { StudySpot } from "@/types/study-spot";

let currentSpot: StudySpot | null = null;
const listeners = new Set<(spot: StudySpot | null) => void>();

export function setSelectedSpot(spot: StudySpot | null) {
	currentSpot = spot;
	listeners.forEach((listener) => listener(currentSpot));
}

export function getSelectedSpot() {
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
