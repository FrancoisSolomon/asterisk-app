export type StudySpot = {
	id: string;
	name: string;
	building: string;
	floor_or_area: string;
	city: string;
	description: string | null;
	has_power: boolean;
	has_wifi: boolean;
	has_coffee: boolean;
	is_quiet_zone: boolean;
	opening_hours: string | null;
	total_seats: number;
	latitude: number;
	longitude: number;
};
