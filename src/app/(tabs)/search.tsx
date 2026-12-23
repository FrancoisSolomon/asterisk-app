import { useCallback, useEffect, useMemo, useState } from "react";
import {
	ActivityIndicator,
	FlatList,
	Pressable,
	RefreshControl,
	ScrollView,
	StyleSheet,
	Text,
	TextInput,
	View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import {
	SafeAreaView,
	useSafeAreaInsets,
} from "react-native-safe-area-context";

import { useTheme } from "@/components/settings-ui";
import { MaxContentWidth, Radius, Spacing } from "@/constants/theme";
import { setSelectedSpot } from "@/lib/selected-spot-store";
import { supabase } from "@/lib/supabase";
import type { StudySpot } from "@/types/study-spot";

const SELECT_FIELDS =
	"id, name, building, floor_or_area, address, city, description, has_power, has_wifi, has_coffee, is_quiet_zone, opening_hours, total_seats, latitude, longitude";

type FilterKey =
	| "open_now"
	| "has_power"
	| "has_wifi"
	| "has_coffee"
	| "is_quiet_zone";

const FILTER_OPTIONS: { key: FilterKey; label: string }[] = [
	{ key: "open_now", label: "Nu open" },
	{ key: "has_power", label: "Stroom" },
	{ key: "has_wifi", label: "Wifi" },
	{ key: "has_coffee", label: "Koffie" },
	{ key: "is_quiet_zone", label: "Stiltezone" },
];

const DAY_KEYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"] as const;

function isSpotOpenNow(spot: StudySpot): boolean {
	const hours = spot.opening_hours as
		| Record<
				string,
				{ open?: string | null; close?: string | null; closed?: boolean }
		  >
		| null
		| undefined;
	if (!hours) return false;

	const now = new Date();
	const day = hours[DAY_KEYS[now.getDay()]];
	if (!day || day.closed || !day.open || !day.close) return false;

	const currentMinutes = now.getHours() * 60 + now.getMinutes();
	const [openH, openM] = day.open.split(":").map(Number);
	const [closeH, closeM] = day.close.split(":").map(Number);
	if (
		Number.isNaN(openH) ||
		Number.isNaN(openM) ||
		Number.isNaN(closeH) ||
		Number.isNaN(closeM)
	) {
		return false;
	}

	return (
		currentMinutes >= openH * 60 + openM &&
		currentMinutes <= closeH * 60 + closeM
	);
}

export default function StudySpotsSearchScreen() {
	const router = useRouter();
	const insets = useSafeAreaInsets();
	const theme = useTheme();

	const [spots, setSpots] = useState<StudySpot[]>([]);
	const [query, setQuery] = useState("");
	const [activeFilters, setActiveFilters] = useState<FilterKey[]>([]);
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

	const toggleFilter = useCallback((key: FilterKey) => {
		setActiveFilters((prev) =>
			prev.includes(key) ? prev.filter((item) => item !== key) : [...prev, key],
		);
	}, []);

	const clearFilters = useCallback(() => {
		setActiveFilters([]);
		setQuery("");
	}, []);

	const filteredSpots = useMemo(() => {
		const normalized = query.trim().toLowerCase();

		return spots.filter((spot) => {
			if (normalized) {
				const haystack = [
					spot.name,
					spot.building,
					spot.floor_or_area,
					spot.address,
					spot.city,
					spot.description ?? "",
					spot.has_power ? "stroom power" : "",
					spot.has_wifi ? "wifi" : "",
					spot.has_coffee ? "koffie coffee" : "",
					spot.is_quiet_zone ? "stiltezone stilte quiet" : "",
				]
					.join(" ")
					.toLowerCase();

				if (!haystack.includes(normalized)) return false;
			}

			for (const filter of activeFilters) {
				if (filter === "open_now" && !isSpotOpenNow(spot)) return false;
				if (filter === "has_power" && !spot.has_power) return false;
				if (filter === "has_wifi" && !spot.has_wifi) return false;
				if (filter === "has_coffee" && !spot.has_coffee) return false;
				if (filter === "is_quiet_zone" && !spot.is_quiet_zone) return false;
			}

			return true;
		});
	}, [activeFilters, query, spots]);

	const handleOpenSpot = useCallback(
		(spot: StudySpot) => {
			setSelectedSpot(spot);
			router.push(`/study-spot/${spot.id}`);
		},
		[router],
	);

	const renderItem = useCallback(
		({ item }: { item: StudySpot }) => {
			const openNow = isSpotOpenNow(item);
			const summary = [
				`${item.building} · ${item.city}`,
				`${item.total_seats} plaatsen`,
				openNow ? "Open" : null,
			]
				.filter(Boolean)
				.join(" · ");

			return (
				<Pressable
					onPress={() => handleOpenSpot(item)}
					accessibilityRole="button"
					style={({ pressed }) => [
						styles.row,
						pressed && { backgroundColor: theme.backgroundElement },
					]}
				>
					<Ionicons
						name="book-outline"
						size={20}
						color={theme.primary}
						style={styles.icon}
					/>
					<View style={styles.rowText}>
						<Text
							style={[styles.title, { color: theme.text }]}
							numberOfLines={1}
						>
							{item.name}
						</Text>
						<Text
							style={[styles.meta, { color: theme.textSecondary }]}
							numberOfLines={1}
						>
							{summary}
						</Text>
					</View>
					<Ionicons
						name="chevron-forward"
						size={18}
						color={theme.mutedForeground}
					/>
				</Pressable>
			);
		},
		[handleOpenSpot, theme],
	);

	const message = (text: string) => (
		<View style={styles.centered}>
			<Text style={[styles.empty, { color: theme.textSecondary }]}>{text}</Text>
		</View>
	);

	const hasActiveCriteria = activeFilters.length > 0 || query.trim().length > 0;

	return (
		<SafeAreaView
			style={[styles.safeArea, { backgroundColor: theme.background }]}
			edges={["top"]}
		>
			<View style={styles.header}>
				<Text style={[styles.heading, { color: theme.text }]}>
					Studieplekken
				</Text>
				<View
					style={[styles.search, { backgroundColor: theme.backgroundElement }]}
				>
					<Ionicons
						name="search-outline"
						size={20}
						color={theme.mutedForeground}
					/>
					<TextInput
						value={query}
						onChangeText={setQuery}
						placeholder="Zoek op naam, adres, gebouw of stad"
						placeholderTextColor={theme.mutedForeground}
						selectionColor={theme.primary}
						autoCapitalize="none"
						autoCorrect={false}
						clearButtonMode="while-editing"
						style={[styles.input, { color: theme.text }]}
					/>
				</View>

				<ScrollView
					horizontal
					showsHorizontalScrollIndicator={false}
					contentContainerStyle={styles.filters}
					keyboardShouldPersistTaps="handled"
				>
					{FILTER_OPTIONS.map(({ key, label }) => {
						const active = activeFilters.includes(key);
						return (
							<Pressable
								key={key}
								onPress={() => toggleFilter(key)}
								accessibilityRole="button"
								accessibilityState={{ selected: active }}
								style={[
									styles.chip,
									{
										backgroundColor: active
											? theme.primary
											: theme.backgroundElement,
									},
								]}
							>
								<Text
									style={[
										styles.chipText,
										{
											color: active ? theme.card : theme.textSecondary,
										},
									]}
								>
									{label}
								</Text>
							</Pressable>
						);
					})}

					{hasActiveCriteria ? (
						<Pressable
							onPress={clearFilters}
							accessibilityRole="button"
							style={styles.clearBtn}
						>
							<Text style={[styles.chipText, { color: theme.textSecondary }]}>
								Wis
							</Text>
						</Pressable>
					) : null}
				</ScrollView>
			</View>

			{loading ? (
				<View style={styles.centered}>
					<ActivityIndicator color={theme.primary} />
				</View>
			) : errorMsg ? (
				message(errorMsg)
			) : (
				<FlatList
					data={filteredSpots}
					keyExtractor={(item) => item.id}
					renderItem={renderItem}
					contentContainerStyle={[
						styles.list,
						{ paddingBottom: Math.max(insets.bottom, 20) + 12 },
					]}
					keyboardShouldPersistTaps="handled"
					refreshControl={
						<RefreshControl
							refreshing={refreshing}
							onRefresh={() => fetchSpots(true)}
							tintColor={theme.primary}
							colors={[theme.primary]}
							progressBackgroundColor={theme.card}
						/>
					}
					ListEmptyComponent={message("Geen studieplekken gevonden.")}
				/>
			)}
		</SafeAreaView>
	);
}

const column = {
	width: "100%",
	maxWidth: MaxContentWidth,
	alignSelf: "center",
} as const;

const styles = StyleSheet.create({
	safeArea: { flex: 1 },
	header: { ...column, paddingHorizontal: 20, paddingBottom: Spacing.two },
	heading: {
		fontSize: 17,
		fontWeight: "600",
		textAlign: "center",
		paddingVertical: Spacing.three,
	},
	search: {
		flexDirection: "row",
		alignItems: "center",
		gap: 10,
		paddingHorizontal: 14,
		borderRadius: Radius.base + 4,
	},
	input: { flex: 1, fontSize: 16, paddingVertical: 12 },
	filters: {
		flexDirection: "row",
		alignItems: "center",
		gap: 8,
		paddingTop: Spacing.two,
		paddingBottom: Spacing.half,
	},
	chip: {
		paddingHorizontal: 12,
		paddingVertical: 7,
		borderRadius: 999,
	},
	chipText: { fontSize: 13, fontWeight: "500" },
	clearBtn: { paddingHorizontal: 8, paddingVertical: 7 },
	list: { ...column, paddingHorizontal: Spacing.two },
	row: {
		flexDirection: "row",
		alignItems: "center",
		paddingVertical: 10,
		paddingHorizontal: 12,
		borderRadius: Radius.base,
	},
	icon: { width: 20, marginRight: 12, opacity: 0.6 },
	rowText: { flex: 1, gap: 2, marginRight: Spacing.two },
	title: { fontSize: 16, fontWeight: "500" },
	meta: { fontSize: 13, lineHeight: 18 },
	centered: {
		flex: 1,
		justifyContent: "center",
		alignItems: "center",
		padding: Spacing.four,
	},
	empty: { fontSize: 15, textAlign: "center" },
});
