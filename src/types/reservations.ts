export type FreeWindow = {
	window_start: string | null;
	window_end: string | null;
	opening_start: string | null;
	opening_end: string | null;
	min_available_seats?: number;
	total_seats?: number;
	is_closed: boolean;
};

export type FreeTableWindow = {
	table_id: string;
	floor: number;
	table_number: number;
	has_power: boolean;
	has_wifi: boolean;
	has_coffee: boolean;
	is_quiet_zone: boolean;
	window_start: string;
	window_end: string;
	opening_start: string | null;
	opening_end: string | null;
	is_closed: boolean;
};

export type ReservationRow = {
	id: string;
	study_spot_id: string;
	study_table_id: string | null;
	user_id: string;
	starts_at: string;
	ends_at: string;
	status: "confirmed" | "cancelled";
	created_at: string;
	cancelled_at: string | null;
	table_floor?: number | null;
	table_number?: number | null;
};
