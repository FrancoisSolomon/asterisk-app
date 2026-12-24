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
	has_wifi: boolean;
	has_coffee: boolean;
	has_water: boolean;
	has_relax_room: boolean;
	opening_hours: OpeningHours | null;
	total_seats: number;
	latitude: number | null;
	longitude: number | null;
};

export type StudyTable = {
	id: string;
	study_spot_id: string;
	floor: number;
	table_number: number;
	has_power: boolean;
	is_quiet_zone: boolean;
	is_active: boolean;
};
