import { useCallback, useEffect, useMemo, useState } from "react";
import {
	ActivityIndicator,
	FlatList,
	Platform,
	Pressable,
	RefreshControl,
	ScrollView,
	StyleSheet,
	Text,
	TextInput,
	View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { Stack, useRouter } from "expo-router";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";

import { useTheme } from "@/components/settings-ui";
import { MaxContentWidth, Radius, Spacing } from "@/constants/theme";
import { setSelectedSpot } from "@/lib/selected-spot-store";
import { supabase } from "@/lib/supabase";
import type { StudySpot } from "@/types/study-spot";

const SELECT_FIELDS =
	"id, name, building, floor_or_area, address, city, description, has_wifi, has_coffee, has_water, has_relax_room, opening_hours, total_seats, latitude, longitude";

type TableFacilityRow = {
	study_spot_id: string;
	has_power: boolean;
	is_quiet_zone: boolean;
};

type EnrichedStudySpot = StudySpot & {
	has_power: boolean;
	is_quiet_zone: boolean;
};

type FilterKey =
	| "open_now"
	| "has_wifi"
	| "has_coffee"
	| "has_water"
	| "has_relax_room"
	| "has_power"
	| "is_quiet_zone";

type DayHours = {
	open?: string | null;
	close?: string | null;
	closed?: boolean;
};

type DayKey = "mon" | "tue" | "wed" | "thu" | "fri" | "sat" | "sun";
type OpeningHours = Partial<Record<DayKey, DayHours>>;

const FILTER_OPTIONS: {
	key: FilterKey;
	label: string;
	icon: keyof typeof Ionicons.glyphMap;
}[] = [
	{ key: "open_now", label: "Nu open", icon: "time-outline" },
	{ key: "has_wifi", label: "Wifi", icon: "wifi-outline" },
	{ key: "has_coffee", label: "Koffie", icon: "cafe-outline" },
	{ key: "has_water", label: "Water", icon: "water-outline" },
	{ key: "has_relax_room", label: "Ontspanning", icon: "leaf-outline" },
	{ key: "has_power", label: "Stroom", icon: "flash-outline" },
	{ key: "is_quiet_zone", label: "Stiltezone", icon: "volume-mute-outline" },
];

const DAY_KEYS_BY_GET_DAY: readonly DayKey[] = [
	"sun",
	"mon",
	"tue",
	"wed",
	"thu",
	"fri",
	"sat",
];

const DAY_LABELS: Record<DayKey, string> = {
	mon: "Ma",
	tue: "Di",
	wed: "Wo",
	thu: "Do",
	fri: "Vr",
	sat: "Za",
	sun: "Zo",
};

function isSpotOpenNow(spot: EnrichedStudySpot): boolean {
	const hours = spot.opening_hours as OpeningHours | null | undefined;
	if (!hours) return false;

	const now = new Date();
	const day = hours[DAY_KEYS_BY_GET_DAY[now.getDay()]];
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

function formatOpeningHours(
	openingHours: StudySpot["opening_hours"] | OpeningHours | null | undefined,
	openNow: boolean,
): string {
	if (!openingHours) return "Openingsuren onbekend";
	if (typeof openingHours === "string") return openingHours;

	const todayKey = DAY_KEYS_BY_GET_DAY[new Date().getDay()];
	const today = openingHours[todayKey];

	if (!today) return "Openingsuren onbekend";
	if (today.closed) return `Vandaag (${DAY_LABELS[todayKey]}) gesloten`;
	if (today.open && today.close) {
		return openNow
			? `Open · ${today.open}–${today.close}`
			: `Vandaag ${today.open}–${today.close}`;
	}
	return "Openingsuren onbekend";
}

function StudySpotCard({
	spot,
	theme,
	onOpen,
}: {
	spot: EnrichedStudySpot;
	theme: ReturnType<typeof useTheme>;
	onOpen: (spot: EnrichedStudySpot) => void;
}) {
	const openNow = isSpotOpenNow(spot);
	const openingLabel = formatOpeningHours(spot.opening_hours, openNow);

	const activeAmenities = [
		spot.has_wifi ? "Wifi" : null,
		spot.has_coffee ? "Koffie" : null,
		spot.has_water ? "Water" : null,
		spot.has_relax_room ? "Ontspanningsruimte" : null,
		spot.has_power ? "Stroom" : null,
		spot.is_quiet_zone ? "Stiltezone" : null,
	].filter(Boolean) as string[];

	return (
		<Pressable
			onPress={() => onOpen(spot)}
			accessibilityRole="button"
			accessibilityLabel={`Open ${spot.name}`}
			style={({ pressed }) => [
				styles.card,
				{
					backgroundColor: theme.backgroundElement,
					borderColor: theme.border ?? "transparent",
				},
				pressed && { opacity: 0.85 },
			]}
		>
			<View style={styles.cardTop}>
				<View
					style={[
						styles.iconBadge,
						{ backgroundColor: theme.backgroundSelected },
					]}
				>
					<Ionicons name="library-outline" size={20} color={theme.primary} />
				</View>

				<View style={styles.cardMeta}>
					<Text
						style={[styles.cardTitle, { color: theme.text }]}
						numberOfLines={1}
					>
						{spot.name}
					</Text>
					<Text
						style={[styles.cardSubtitle, { color: theme.textSecondary }]}
						numberOfLines={1}
					>
						{spot.building} · {spot.floor_or_area} · {spot.city}
					</Text>
				</View>

				{openNow ? (
					<View
						style={[
							styles.statusPill,
							{ backgroundColor: `${theme.primary}18` },
						]}
					>
						<Text style={[styles.statusPillText, { color: theme.primary }]}>
							Open
						</Text>
					</View>
				) : null}
			</View>

			{spot.address ? (
				<View style={styles.addressRow}>
					<Ionicons
						name="location-outline"
						size={13}
						color={theme.mutedForeground}
					/>
					<Text
						style={[styles.addressText, { color: theme.textSecondary }]}
						numberOfLines={1}
					>
						{spot.address}
					</Text>
				</View>
			) : null}

			<View style={styles.cardBottom}>
				<View style={[styles.metaChip, { backgroundColor: theme.background }]}>
					<Ionicons
						name="people-outline"
						size={14}
						color={theme.mutedForeground}
					/>
					<Text style={[styles.metaChipText, { color: theme.textSecondary }]}>
						{spot.total_seats} plaatsen
					</Text>
				</View>

				{activeAmenities.map((amenity) => (
					<View
						key={amenity}
						style={[styles.metaChip, { backgroundColor: theme.background }]}
					>
						<Text style={[styles.metaChipText, { color: theme.textSecondary }]}>
							{amenity}
						</Text>
					</View>
				))}
			</View>

			<View style={styles.cardFooter}>
				<Text
					style={[styles.footerMeta, { color: theme.mutedForeground }]}
					numberOfLines={1}
				>
					{openingLabel}
				</Text>
				<Ionicons
					name="chevron-forward"
					size={14}
					color={theme.mutedForeground}
				/>
			</View>
		</Pressable>
	);
}

export default function StudySpotsSearchScreen() {
	const router = useRouter();
	const insets = useSafeAreaInsets();
	const theme = useTheme();

	const [spots, setSpots] = useState<EnrichedStudySpot[]>([]);
	const [query, setQuery] = useState("");
	const [activeFilters, setActiveFilters] = useState<FilterKey[]>([]);
	const [loading, setLoading] = useState(true);
	const [refreshing, setRefreshing] = useState(false);
	const [errorMsg, setErrorMsg] = useState<string | null>(null);

	const fetchSpots = useCallback(async (isRefresh = false) => {
		if (isRefresh) {
			void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(
				() => undefined,
			);
			setRefreshing(true);
		} else {
			setLoading(true);
		}

		const [spotsRes, tablesRes] = await Promise.all([
			supabase
				.from("study_spots")
				.select(SELECT_FIELDS)
				.order("name", { ascending: true }),
			supabase
				.from("study_tables")
				.select("study_spot_id, has_power, is_quiet_zone")
				.eq("is_active", true),
		]);

		if (spotsRes.error) {
			setErrorMsg(spotsRes.error.message);
		} else {
			const facilityMap = new Map<
				string,
				{ hasPower: boolean; isQuietZone: boolean }
			>();
			if (!tablesRes.error && tablesRes.data) {
				for (const row of tablesRes.data as TableFacilityRow[]) {
					const current = facilityMap.get(row.study_spot_id) ?? {
						hasPower: false,
						isQuietZone: false,
					};
					facilityMap.set(row.study_spot_id, {
						hasPower: current.hasPower || Boolean(row.has_power),
						isQuietZone: current.isQuietZone || Boolean(row.is_quiet_zone),
					});
				}
			}

			const enriched: EnrichedStudySpot[] = (
				(spotsRes.data as StudySpot[]) ?? []
			).map((spot) => {
				const facilities = facilityMap.get(spot.id);
				return {
					...spot,
					has_power: facilities?.hasPower ?? false,
					is_quiet_zone: facilities?.isQuietZone ?? false,
				};
			});

			setSpots(enriched);
			setErrorMsg(null);
		}

		setLoading(false);
		setRefreshing(false);
	}, []);

	useEffect(() => {
		void fetchSpots(false);
	}, [fetchSpots]);

	const toggleFilter = useCallback((key: FilterKey) => {
		void Haptics.selectionAsync().catch(() => undefined);
		setActiveFilters((prev) =>
			prev.includes(key) ? prev.filter((item) => item !== key) : [...prev, key],
		);
	}, []);

	const clearFilters = useCallback(() => {
		void Haptics.selectionAsync().catch(() => undefined);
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
					spot.has_wifi ? "wifi" : "",
					spot.has_coffee ? "koffie coffee" : "",
					spot.has_water ? "water" : "",
					spot.has_relax_room ? "ontspanningsruimte ontspanning lounge" : "",
					spot.has_power ? "stroom power" : "",
					spot.is_quiet_zone ? "stiltezone stilte quiet" : "",
				]
					.join(" ")
					.toLowerCase();

				if (!haystack.includes(normalized)) return false;
			}

			for (const filter of activeFilters) {
				if (filter === "open_now" && !isSpotOpenNow(spot)) return false;
				if (filter === "has_wifi" && !spot.has_wifi) return false;
				if (filter === "has_coffee" && !spot.has_coffee) return false;
				if (filter === "has_water" && !spot.has_water) return false;
				if (filter === "has_relax_room" && !spot.has_relax_room) return false;
				if (filter === "has_power" && !spot.has_power) return false;
				if (filter === "is_quiet_zone" && !spot.is_quiet_zone) return false;
			}

			return true;
		});
	}, [activeFilters, query, spots]);

	const openNowCount = useMemo(
		() => spots.filter((spot) => isSpotOpenNow(spot)).length,
		[spots],
	);

	const totalSeats = useMemo(
		() => spots.reduce((sum, spot) => sum + (spot.total_seats || 0), 0),
		[spots],
	);

	const quietCount = useMemo(
		() => spots.filter((spot) => spot.is_quiet_zone).length,
		[spots],
	);

	const handleOpenSpot = useCallback(
		(spot: EnrichedStudySpot) => {
			void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(
				() => undefined,
			);
			setSelectedSpot(spot);
			router.push(`/study-spot/${spot.id}`);
		},
		[router],
	);

	const renderItem = useCallback(
		({ item }: { item: EnrichedStudySpot }) => (
			<StudySpotCard spot={item} theme={theme} onOpen={handleOpenSpot} />
		),
		[handleOpenSpot, theme],
	);

	const hasActiveCriteria = activeFilters.length > 0 || query.trim().length > 0;
	const usesNativeSearchBar = Platform.OS === "ios";

	const listHeader = useMemo(
		() => (
			<View style={styles.headerBlock}>
				{spots.length > 0 ? (
					<View style={styles.statsRow}>
						<View
							style={[
								styles.statCard,
								{ backgroundColor: theme.backgroundElement },
							]}
						>
							<Text style={[styles.statValue, { color: theme.text }]}>
								{filteredSpots.length}
							</Text>
							<Text style={[styles.statLabel, { color: theme.textSecondary }]}>
								{hasActiveCriteria ? "Resultaten" : "Plekken"}
							</Text>
						</View>
						<View
							style={[
								styles.statCard,
								{ backgroundColor: theme.backgroundElement },
							]}
						>
							<Text style={[styles.statValue, { color: theme.text }]}>
								{openNowCount}
							</Text>
							<Text style={[styles.statLabel, { color: theme.textSecondary }]}>
								Nu open
							</Text>
						</View>
						<View
							style={[
								styles.statCard,
								{ backgroundColor: theme.backgroundElement },
							]}
						>
							<Text style={[styles.statValue, { color: theme.text }]}>
								{quietCount || totalSeats}
							</Text>
							<Text style={[styles.statLabel, { color: theme.textSecondary }]}>
								{quietCount ? "Stiltezones" : "Totale plaatsen"}
							</Text>
						</View>
					</View>
				) : null}

				{!usesNativeSearchBar ? (
					<View
						style={[
							styles.searchBox,
							{ backgroundColor: theme.backgroundElement },
						]}
					>
						<Ionicons
							name="search-outline"
							size={18}
							color={theme.mutedForeground}
						/>
						<TextInput
							value={query}
							onChangeText={setQuery}
							placeholder="Zoek op naam, gebouw of stad..."
							placeholderTextColor={theme.mutedForeground}
							selectionColor={theme.primary}
							autoCapitalize="none"
							autoCorrect={false}
							style={[styles.searchInput, { color: theme.text }]}
						/>
						{query ? (
							<Pressable
								onPress={() => {
									void Haptics.selectionAsync().catch(() => undefined);
									setQuery("");
								}}
								hitSlop={8}
								accessibilityLabel="Zoekopdracht wissen"
							>
								<Ionicons
									name="close-circle"
									size={18}
									color={theme.mutedForeground}
								/>
							</Pressable>
						) : null}
					</View>
				) : null}

				<ScrollView
					horizontal
					showsHorizontalScrollIndicator={false}
					contentContainerStyle={styles.filterRow}
					keyboardShouldPersistTaps="handled"
				>
					{FILTER_OPTIONS.map(({ key, label, icon }) => {
						const active = activeFilters.includes(key);
						return (
							<Pressable
								key={key}
								onPress={() => toggleFilter(key)}
								accessibilityRole="button"
								accessibilityState={{ selected: active }}
								style={[
									styles.filterChip,
									{
										backgroundColor: active
											? theme.primary
											: theme.backgroundElement,
									},
								]}
							>
								<Ionicons
									name={icon}
									size={14}
									color={active ? theme.primaryForeground : theme.textSecondary}
								/>
								<Text
									style={[
										styles.filterChipText,
										{
											color: active
												? theme.primaryForeground
												: theme.textSecondary,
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
							style={[
								styles.filterChip,
								{ backgroundColor: theme.backgroundElement },
							]}
						>
							<Text style={[styles.filterChipText, { color: theme.text }]}>
								Wis
							</Text>
						</Pressable>
					) : null}
				</ScrollView>
			</View>
		),
		[
			spots.length,
			filteredSpots.length,
			hasActiveCriteria,
			openNowCount,
			quietCount,
			totalSeats,
			usesNativeSearchBar,
			query,
			activeFilters,
			toggleFilter,
			clearFilters,
			theme,
		],
	);

	return (
		<SafeAreaView style={[styles.screen, { backgroundColor: theme.background }]}>
			<Stack.Screen
				options={{
					title: "Studieplekken",
					headerLargeTitle: usesNativeSearchBar,
					headerTransparent: usesNativeSearchBar,
					headerShadowVisible: false,
				}}
			/>

			{usesNativeSearchBar ? (
				<Stack.SearchBar
					placeholder="Zoek op naam, adres, gebouw of stad"
					autoCapitalize="none"
					onChangeText={(event) => {
						const text =
							typeof event === "string"
								? event
								: (event?.nativeEvent?.text ?? "");
						setQuery(text);
					}}
				/>
			) : null}

			{loading ? (
				<View style={styles.centered}>
					<ActivityIndicator color={theme.primary} />
				</View>
			) : errorMsg && spots.length === 0 ? (
				<View style={styles.centered}>
					<Text style={[styles.emptyText, { color: theme.textSecondary }]}>
						{errorMsg}
					</Text>
					<Pressable
						onPress={() => void fetchSpots(false)}
						style={[styles.retryButton, { backgroundColor: theme.primary }]}
					>
						<Text
							style={[
								styles.retryButtonText,
								{ color: theme.primaryForeground },
							]}
						>
							Opnieuw proberen
						</Text>
					</Pressable>
				</View>
			) : (
				<FlatList
					data={filteredSpots}
					keyExtractor={(item) => item.id}
					renderItem={renderItem}
					showsVerticalScrollIndicator={false}
					keyboardShouldPersistTaps="handled"
					contentInsetAdjustmentBehavior={
						usesNativeSearchBar ? "automatic" : undefined
					}
					ListHeaderComponent={listHeader}
					contentContainerStyle={[
						styles.listContent,
						filteredSpots.length === 0 && styles.emptyListContent,
						{ paddingBottom: Math.max(insets.bottom, 24) + Spacing.four },
					]}
					refreshControl={
						<RefreshControl
							refreshing={refreshing}
							onRefresh={() => void fetchSpots(true)}
							tintColor={theme.primary}
							colors={[theme.primary]}
							progressBackgroundColor={theme.backgroundElement}
						/>
					}
					ListEmptyComponent={
						<View style={styles.centered}>
							<Ionicons
								name="search-outline"
								size={40}
								color={theme.mutedForeground}
							/>
							<Text style={[styles.emptyTitle, { color: theme.text }]}>
								Geen studieplekken gevonden
							</Text>
							<Text style={[styles.emptyText, { color: theme.textSecondary }]}>
								Pas je zoekopdracht of filters aan om beschikbare plekken te
								zien.
							</Text>
							{hasActiveCriteria ? (
								<Pressable
									onPress={clearFilters}
									style={[
										styles.retryButton,
										{ backgroundColor: theme.backgroundElement },
									]}
								>
									<Text
										style={[styles.secondaryBtnText, { color: theme.text }]}
									>
										Filters resetten
									</Text>
								</Pressable>
							) : null}
						</View>
					}
				/>
			)}
		</SafeAreaView>
	);
}

const styles = StyleSheet.create({
	screen: { flex: 1 },
	centered: {
		flex: 1,
		justifyContent: "center",
		alignItems: "center",
		padding: Spacing.four,
		gap: Spacing.two,
	},
	emptyTitle: {
		fontSize: 18,
		fontWeight: "600",
		textAlign: "center",
	},
	emptyText: {
		fontSize: 14,
		lineHeight: 20,
		textAlign: "center",
		maxWidth: 300,
	},
	retryButton: {
		marginTop: Spacing.two,
		paddingHorizontal: 16,
		paddingVertical: 10,
		borderRadius: Radius.base,
	},
	retryButtonText: {
		fontSize: 14,
		fontWeight: "600",
	},
	secondaryBtnText: {
		fontSize: 14,
		fontWeight: "600",
	},
	listContent: {
		paddingHorizontal: Spacing.two,
		paddingTop: Spacing.two,
		gap: Spacing.two,
		width: "100%",
		maxWidth: MaxContentWidth,
		alignSelf: "center",
	},
	emptyListContent: {
		flexGrow: 1,
	},
	headerBlock: {
		gap: Spacing.two,
		marginBottom: Spacing.one,
	},
	statsRow: {
		flexDirection: "row",
		gap: Spacing.two,
	},
	statCard: {
		flex: 1,
		borderRadius: Radius.base,
		paddingVertical: 10,
		paddingHorizontal: 12,
		alignItems: "center",
		gap: 2,
	},
	statValue: {
		fontSize: 18,
		fontWeight: "700",
	},
	statLabel: {
		fontSize: 12,
	},
	searchBox: {
		flexDirection: "row",
		alignItems: "center",
		gap: 8,
		paddingHorizontal: 12,
		paddingVertical: 10,
		borderRadius: Radius.base,
	},
	searchInput: {
		flex: 1,
		fontSize: 15,
		paddingVertical: 0,
	},
	filterRow: {
		gap: 8,
		paddingVertical: 2,
	},
	filterChip: {
		flexDirection: "row",
		alignItems: "center",
		gap: 5,
		paddingHorizontal: 12,
		paddingVertical: 7,
		borderRadius: 999,
	},
	filterChipText: {
		fontSize: 13,
		fontWeight: "600",
	},
	card: {
		borderRadius: Radius.base,
		borderWidth: StyleSheet.hairlineWidth,
		padding: Spacing.three,
		gap: Spacing.two,
	},
	cardTop: {
		flexDirection: "row",
		alignItems: "center",
		gap: Spacing.two,
	},
	iconBadge: {
		width: 40,
		height: 40,
		borderRadius: 20,
		justifyContent: "center",
		alignItems: "center",
	},
	cardMeta: {
		flex: 1,
		gap: 2,
	},
	cardTitle: {
		fontSize: 16,
		fontWeight: "600",
	},
	cardSubtitle: {
		fontSize: 13,
	},
	statusPill: {
		paddingHorizontal: 8,
		paddingVertical: 4,
		borderRadius: 999,
	},
	statusPillText: {
		fontSize: 11,
		fontWeight: "700",
	},
	addressRow: {
		flexDirection: "row",
		alignItems: "center",
		gap: 4,
		paddingLeft: 48,
	},
	addressText: {
		flex: 1,
		fontSize: 12,
	},
	cardBottom: {
		flexDirection: "row",
		flexWrap: "wrap",
		gap: 6,
		paddingLeft: 48,
	},
	metaChip: {
		flexDirection: "row",
		alignItems: "center",
		gap: 4,
		paddingHorizontal: 8,
		paddingVertical: 4,
		borderRadius: 999,
	},
	metaChipText: {
		fontSize: 12,
		fontWeight: "500",
	},
	cardFooter: {
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "space-between",
		gap: 8,
		paddingLeft: 48,
		marginTop: 2,
	},
	footerMeta: {
		fontSize: 11,
	},
});
