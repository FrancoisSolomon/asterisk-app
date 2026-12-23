import { useCallback, useEffect, useMemo, useState } from "react";
import {
	ActivityIndicator,
	FlatList,
	Pressable,
	RefreshControl,
	StyleSheet,
	Text,
	TextInput,
	View,
} from "react-native";
import { useRouter } from "expo-router";
import {
	SafeAreaView,
	useSafeAreaInsets,
} from "react-native-safe-area-context";

import { setSelectedSpot } from "@/lib/selected-spot-store";
import { supabase } from "@/lib/supabase";
import type { StudySpot } from "@/types/study-spot";

const SELECT_FIELDS =
	"id, name, building, floor_or_area, city, description, has_power, has_wifi, has_coffee, is_quiet_zone, opening_hours, total_seats, latitude, longitude";

function AmenityChip({ label, active }: { label: string; active: boolean }) {
	if (!active) return null;

	return (
		<View style={styles.chip}>
			<Text style={styles.chipText}>{label}</Text>
		</View>
	);
}

export default function StudySpotsSearchScreen() {
	const router = useRouter();
	const insets = useSafeAreaInsets();

	const [spots, setSpots] = useState<StudySpot[]>([]);
	const [query, setQuery] = useState("");
	const [loading, setLoading] = useState(true);
	const [refreshing, setRefreshing] = useState(false);
	const [errorMsg, setErrorMsg] = useState<string | null>(null);

	const fetchSpots = useCallback(async (isRefresh = false) => {
		if (isRefresh) {
			setRefreshing(true);
		} else {
			setLoading(true);
		}

		const { data, error } = await supabase
			.from("study_spots")
			.select(SELECT_FIELDS)
			.order("name", { ascending: true });

		if (error) {
			setErrorMsg(error.message);
		} else {
			setSpots((data as StudySpot[]) ?? []);
			setErrorMsg(null);
		}

		setLoading(false);
		setRefreshing(false);
	}, []);

	useEffect(() => {
		fetchSpots(false);
	}, [fetchSpots]);

	const filteredSpots = useMemo(() => {
		const normalized = query.trim().toLowerCase();
		if (!normalized) return spots;

		return spots.filter((spot) =>
			[
				spot.name,
				spot.building,
				spot.floor_or_area,
				spot.city,
				spot.description ?? "",
			]
				.join(" ")
				.toLowerCase()
				.includes(normalized),
		);
	}, [query, spots]);

	const handleOpenSpot = useCallback(
		(spot: StudySpot) => {
			setSelectedSpot(spot);
			router.push(`/study-spot/${spot.id}`);
		},
		[router],
	);

	const renderItem = useCallback(
		({ item }: { item: StudySpot }) => (
			<Pressable
				onPress={() => handleOpenSpot(item)}
				style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}
			>
				<View style={styles.cardHeader}>
					<Text style={styles.cardTitle} numberOfLines={1}>
						{item.name}
					</Text>
					<Text style={styles.seatsBadge}>{item.total_seats} pl.</Text>
				</View>

				<Text style={styles.cardSubtitle} numberOfLines={1}>
					{item.building} · {item.floor_or_area} · {item.city}
				</Text>

				{item.description ? (
					<Text style={styles.cardDescription} numberOfLines={2}>
						{item.description}
					</Text>
				) : null}

				<View style={styles.chips}>
					<AmenityChip label="Stroom" active={item.has_power} />
					<AmenityChip label="Wifi" active={item.has_wifi} />
					<AmenityChip label="Koffie" active={item.has_coffee} />
					<AmenityChip label="Stiltezone" active={item.is_quiet_zone} />
				</View>
			</Pressable>
		),
		[handleOpenSpot],
	);

	return (
		<SafeAreaView style={styles.safeArea} edges={["top"]}>
			<View style={styles.header}>
				<Text style={styles.heading}>Studieplekken</Text>
				<TextInput
					value={query}
					onChangeText={setQuery}
					placeholder="Zoek op naam, gebouw of stad..."
					placeholderTextColor="#6b7280"
					autoCapitalize="none"
					autoCorrect={false}
					clearButtonMode="while-editing"
					style={styles.searchInput}
				/>
			</View>

			{loading ? (
				<View style={styles.centered}>
					<ActivityIndicator />
				</View>
			) : errorMsg ? (
				<View style={styles.centered}>
					<Text style={styles.emptyText}>{errorMsg}</Text>
				</View>
			) : (
				<FlatList
					data={filteredSpots}
					keyExtractor={(item) => item.id}
					renderItem={renderItem}
					contentContainerStyle={[
						styles.listContent,
						{ paddingBottom: Math.max(insets.bottom, 20) + 12 },
					]}
					keyboardShouldPersistTaps="handled"
					refreshControl={
						<RefreshControl
							refreshing={refreshing}
							onRefresh={() => fetchSpots(true)}
						/>
					}
					ListEmptyComponent={
						<View style={styles.centered}>
							<Text style={styles.emptyText}>Geen studieplekken gevonden.</Text>
						</View>
					}
				/>
			)}
		</SafeAreaView>
	);
}

const styles = StyleSheet.create({
	safeArea: {
		flex: 1,
		backgroundColor: "#ffffff",
	},
	header: {
		paddingHorizontal: 20,
		paddingTop: 12,
		paddingBottom: 12,
		gap: 10,
		borderBottomWidth: 1,
		borderBottomColor: "#f3f4f6",
	},
	heading: {
		fontSize: 28,
		fontWeight: "700",
		color: "#111827",
	},
	searchInput: {
		backgroundColor: "#f3f4f6",
		borderRadius: 12,
		paddingHorizontal: 14,
		paddingVertical: 11,
		fontSize: 15,
		color: "#111827",
	},
	listContent: {
		padding: 20,
		gap: 12,
	},
	card: {
		backgroundColor: "#f9fafb",
		borderRadius: 16,
		padding: 16,
		gap: 8,
		borderWidth: 1,
		borderColor: "#e5e7eb",
	},
	cardPressed: {
		opacity: 0.85,
	},
	cardHeader: {
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "space-between",
		gap: 12,
	},
	cardTitle: {
		flex: 1,
		fontSize: 18,
		fontWeight: "700",
		color: "#111827",
	},
	seatsBadge: {
		fontSize: 12,
		fontWeight: "600",
		color: "#166534",
		backgroundColor: "#dcfce7",
		paddingHorizontal: 10,
		paddingVertical: 4,
		borderRadius: 999,
	},
	cardSubtitle: {
		fontSize: 14,
		color: "#4b5563",
	},
	cardDescription: {
		fontSize: 14,
		color: "#374151",
		lineHeight: 20,
	},
	chips: {
		flexDirection: "row",
		flexWrap: "wrap",
		gap: 6,
		marginTop: 2,
	},
	chip: {
		backgroundColor: "#e5e7eb",
		paddingHorizontal: 9,
		paddingVertical: 4,
		borderRadius: 999,
	},
	chipText: {
		fontSize: 12,
		fontWeight: "600",
		color: "#374151",
	},
	centered: {
		flex: 1,
		justifyContent: "center",
		alignItems: "center",
		padding: 24,
	},
	emptyText: {
		fontSize: 15,
		color: "#4b5563",
		textAlign: "center",
	},
});
