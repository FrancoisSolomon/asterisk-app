import { useEffect, useState } from "react";
import {
	ActivityIndicator,
	SafeAreaView,
	ScrollView,
	StyleSheet,
	Text,
	View,
} from "react-native";
import { Stack, useLocalSearchParams } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { getSelectedSpot } from "@/lib/selected-spot-store";
import { supabase } from "@/lib/supabase";
import type { StudySpot } from "@/types/study-spot";

function AmenityRow({ label, active }: { label: string; active: boolean }) {
	return (
		<View
			style={[styles.badge, active ? styles.badgeActive : styles.badgeInactive]}
		>
			<Text
				style={[
					styles.badgeText,
					active ? styles.badgeTextActive : styles.badgeTextInactive,
				]}
			>
				{active ? `✓ ${label}` : `✕ ${label}`}
			</Text>
		</View>
	);
}

export default function StudySpotDetailScreen() {
	const { id } = useLocalSearchParams<{ id: string }>();
	const insets = useSafeAreaInsets();

	const cached = getSelectedSpot();
	const [spot, setSpot] = useState<StudySpot | null>(
		cached && cached.id === id ? cached : null,
	);
	const [loading, setLoading] = useState(!spot);
	const [errorMsg, setErrorMsg] = useState<string | null>(null);

	useEffect(() => {
		if (!id) return;

		let active = true;
		(async () => {
			if (!spot) setLoading(true);
			const { data, error } = await supabase
				.from("study_spots")
				.select(
					"id, name, building, floor_or_area, city, description, has_power, has_wifi, has_coffee, is_quiet_zone, opening_hours, total_seats, latitude, longitude",
				)
				.eq("id", id)
				.single();

			if (!active) return;

			if (error) {
				if (!spot) setErrorMsg(error.message);
				setLoading(false);
				return;
			}

			setSpot(data as StudySpot);
			setErrorMsg(null);
			setLoading(false);
		})();

		return () => {
			active = false;
		};
	}, [id]);

	return (
		<>
			<Stack.Screen
				options={{
					headerShown: true,
					title: spot?.name ?? "Studieplek",
				}}
			/>

			{loading ? (
				<View style={styles.centered}>
					<ActivityIndicator />
				</View>
			) : !spot ? (
				<View style={styles.centered}>
					<Text style={styles.errorText}>
						{errorMsg ?? "Studieplek niet gevonden."}
					</Text>
				</View>
			) : (
				<SafeAreaView>
					<ScrollView
						contentContainerStyle={[
							styles.container,
							{ paddingBottom: Math.max(insets.bottom, 24) + 12 },
						]}
					>
						<View style={styles.hero}>
							<Text style={styles.title}>{spot.name}</Text>
							<Text style={styles.subtitle}>
								{spot.building} · {spot.floor_or_area} · {spot.city}
							</Text>
						</View>

						<View style={styles.card}>
							<Text style={styles.label}>Capaciteit</Text>
							<Text style={styles.value}>
								{spot.total_seats} studieplaatsen
							</Text>
						</View>

						<View style={styles.card}>
							<Text style={styles.label}>Voorzieningen</Text>
							<View style={styles.badges}>
								<AmenityRow label="Stroom" active={spot.has_power} />
								<AmenityRow label="Wifi" active={spot.has_wifi} />
								<AmenityRow label="Koffie" active={spot.has_coffee} />
								<AmenityRow label="Stiltezone" active={spot.is_quiet_zone} />
							</View>
						</View>

						{spot.opening_hours && (
							<View style={styles.card}>
								<Text style={styles.label}>Openingstijden</Text>
								<Text style={styles.value}>{spot.opening_hours}</Text>
							</View>
						)}

						{spot.description && (
							<View style={styles.card}>
								<Text style={styles.label}>Beschrijving</Text>
								<Text style={styles.value}>{spot.description}</Text>
							</View>
						)}

						<View style={styles.card}>
							<Text style={styles.label}>Coördinaten</Text>
							<Text style={styles.value}>
								{spot.latitude.toFixed(5)}, {spot.longitude.toFixed(5)}
							</Text>
						</View>
					</ScrollView>
				</SafeAreaView>
			)}
		</>
	);
}

const styles = StyleSheet.create({
	centered: {
		flex: 1,
		justifyContent: "center",
		alignItems: "center",
		padding: 24,
	},
	errorText: { fontSize: 15, color: "#4b5563", textAlign: "center" },
	container: { padding: 20, gap: 14 },
	hero: { gap: 4 },
	title: { fontSize: 26, fontWeight: "700", color: "#111827" },
	subtitle: { fontSize: 15, color: "#4b5563" },
	card: {
		backgroundColor: "#f9fafb",
		borderRadius: 16,
		padding: 16,
		gap: 8,
		borderWidth: 1,
		borderColor: "#e5e7eb",
	},
	label: {
		fontSize: 12,
		fontWeight: "700",
		color: "#6b7280",
		textTransform: "uppercase",
	},
	value: { fontSize: 15, color: "#111827", lineHeight: 22 },
	badges: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
	badge: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999 },
	badgeActive: { backgroundColor: "#dcfce7" },
	badgeInactive: { backgroundColor: "#f3f4f6" },
	badgeText: { fontSize: 13, fontWeight: "600" },
	badgeTextActive: { color: "#166534" },
	badgeTextInactive: { color: "#6b7280" },
});
