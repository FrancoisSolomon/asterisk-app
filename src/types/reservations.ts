export type FreeWindow = {
	window_start: string | null;
	window_end: string | null;
	opening_start: string | null;
	opening_end: string | null;
	min_available_seats: number;
	total_seats: number;
	is_closed: boolean;
};

export type ReservationRow = {
	id: string;
	study_spot_id: string;
	user_id: string;
	starts_at: string;
	ends_at: string;
	status: "confirmed" | "cancelled";
	created_at: string;
	cancelled_at: string | null;
};
