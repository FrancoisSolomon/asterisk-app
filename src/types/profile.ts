export type UserRole = "student" | "location_admin" | "admin";

export type Profile = {
	id: string;
	display_name: string;
	school: string | null;
	created_at: string;
	role: UserRole;
};
