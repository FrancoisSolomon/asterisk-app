import React, { createContext, useContext, useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase";

export type UserRole = "student" | "location_admin" | "admin";

export type Profile = {
	id: string;
	display_name: string;
	faculty: string | null;
	created_at: string;
	role: UserRole;
};

type AuthContextValue = {
	session: Session | null;
	profile: Profile | null;
	loading: boolean;
	refreshProfile: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue>({
	session: null,
	profile: null,
	loading: true,
	refreshProfile: async () => {},
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
	const [session, setSession] = useState<Session | null>(null);
	const [profile, setProfile] = useState<Profile | null>(null);
	const [loading, setLoading] = useState(true);

	async function loadProfile(userId: string) {
		const { data, error } = await supabase
			.from("profiles")
			.select("id, display_name, faculty, created_at, role")
			.eq("id", userId)
			.single();

		if (!error && data) {
			setProfile(data as Profile);
		} else {
			setProfile(null);
		}
	}

	async function refreshProfile() {
		if (!session?.user?.id) return;
		await loadProfile(session.user.id);
	}

	useEffect(() => {
		let mounted = true;

		supabase.auth.getSession().then(async ({ data }) => {
			if (!mounted) return;
			const nextSession = data.session ?? null;
			setSession(nextSession);

			if (nextSession?.user?.id) {
				await loadProfile(nextSession.user.id);
			} else {
				setProfile(null);
			}

			if (mounted) setLoading(false);
		});

		const { data: listener } = supabase.auth.onAuthStateChange(
			async (_event, nextSession) => {
				if (!mounted) return;
				setSession(nextSession);

				if (nextSession?.user?.id) {
					await loadProfile(nextSession.user.id);
				} else {
					setProfile(null);
				}

				setLoading(false);
			},
		);

		return () => {
			mounted = false;
			listener.subscription.unsubscribe();
		};
	}, []);

	return (
		<AuthContext.Provider value={{ session, profile, loading, refreshProfile }}>
			{children}
		</AuthContext.Provider>
	);
}

export const useAuth = () => useContext(AuthContext);
