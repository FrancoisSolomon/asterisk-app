export type DayKey = "mon" | "tue" | "wed" | "thu" | "fri" | "sat" | "sun";

export type DayOpeningHours = {
	open: string | null;
	close: string | null;
	closed: boolean;
};

export type OpeningHours = Record<DayKey, DayOpeningHours>;

export type StudySpot = {
	id: string;
	name: string;
	building: string;
	floor_or_area: string;
	address: string;
	city: string;
	description: string | null;
	has_power: boolean;
	has_wifi: boolean;
	has_coffee: boolean;
	is_quiet_zone: boolean;
	opening_hours: OpeningHours | null;
	total_seats: number;
	latitude: number;
	longitude: number;
};
