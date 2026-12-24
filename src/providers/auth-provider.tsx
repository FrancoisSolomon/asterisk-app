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

	async function clearInvalidAccount(mountedRef: { current: boolean }) {
		await supabase.auth.signOut().catch(() => {});
		if (!mountedRef.current) return;
		setSession(null);
		setProfile(null);
	}

	async function syncSession(
		nextSession: Session | null,
		mountedRef: { current: boolean },
	) {
		if (!mountedRef.current) return;

		if (!nextSession?.user?.id) {
			setSession(null);
			setProfile(null);
			return;
		}

		// Controleer of het auth-account nog echt bestaat op de server
		const { data: userData, error: userError } = await supabase.auth.getUser();
		if (!mountedRef.current) return;

		if (userError || !userData.user) {
			await clearInvalidAccount(mountedRef);
			return;
		}

		setSession(nextSession);
		await loadProfile(userData.user.id);
	}

	async function refreshProfile() {
		if (!session?.user?.id) return;
		await loadProfile(session.user.id);
	}

	useEffect(() => {
		const mountedRef = { current: true };

		supabase.auth.getSession().then(async ({ data }) => {
			if (!mountedRef.current) return;
			await syncSession(data.session ?? null, mountedRef);
			if (mountedRef.current) setLoading(false);
		});

		const { data: listener } = supabase.auth.onAuthStateChange(
			async (event, nextSession) => {
				if (!mountedRef.current) return;

				if (event === "SIGNED_OUT") {
					setSession(null);
					setProfile(null);
					setLoading(false);
					return;
				}

				await syncSession(nextSession, mountedRef);
				if (mountedRef.current) setLoading(false);
			},
		);

		return () => {
			mountedRef.current = false;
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
