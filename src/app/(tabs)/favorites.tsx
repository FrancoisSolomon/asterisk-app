import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
	ActivityIndicator,
	Alert,
	Animated,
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
import * as Haptics from "expo-haptics";
import { router, useFocusEffect } from "expo-router";
import {
	SafeAreaView,
	useSafeAreaInsets,
} from "react-native-safe-area-context";

import { useTheme } from "@/components/settings-ui";
import { MaxContentWidth, Radius, Spacing } from "@/constants/theme";
import { setStudySpotFavorite } from "@/lib/favorite-spots";
import { setSelectedSpot } from "@/lib/selected-spot-store";
import { supabase } from "@/lib/supabase";
import type { StudySpot } from "@/types/study-spot";

type FavoriteSpotRow = {
	created_at: string;
	study_spots: StudySpot | StudySpot[] | null;
};

type TableFacilityRow = {
	study_spot_id: string;
	has_power: boolean;
	is_quiet_zone: boolean;
};

type EnrichedStudySpot = StudySpot & {
	has_power: boolean;
	is_quiet_zone: boolean;
};

type FavoriteSpotItem = {
	spot: EnrichedStudySpot;
	favoritedAt: string;
};

type AmenityFilter =
	| "all"
	| "quiet"
	| "power"
	| "wifi"
	| "coffee"
	| "water"
	| "relax";

type DayHours = {
	open?: string | null;
	close?: string | null;
	closed?: boolean;
};

type DayKey = "mon" | "tue" | "wed" | "thu" | "fri" | "sat" | "sun";
type OpeningHours = Partial<Record<DayKey, DayHours>>;

const FILTER_OPTIONS: {
	key: AmenityFilter;
	label: string;
	icon?: keyof typeof Ionicons.glyphMap;
}[] = [
	{ key: "all", label: "Alles" },
	{ key: "quiet", label: "Stiltezone", icon: "volume-mute-outline" },
	{ key: "power", label: "Stroom", icon: "flash-outline" },
	{ key: "wifi", label: "Wifi", icon: "wifi-outline" },
	{ key: "coffee", label: "Koffie", icon: "cafe-outline" },
	{ key: "water", label: "Water", icon: "water-outline" },
	{ key: "relax", label: "Ontspanning", icon: "leaf-outline" },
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

function normalizeSpot(raw: StudySpot | StudySpot[] | null): StudySpot | null {
	if (!raw) return null;
	if (Array.isArray(raw)) return raw[0] ?? null;
	return raw;
}

function formatFavoritedDate(iso: string): string {
	const date = new Date(iso);
	if (Number.isNaN(date.getTime())) return "";
	return date.toLocaleDateString("nl-BE", {
		day: "numeric",
		month: "short",
	});
}

function formatOpeningHours(
	openingHours: StudySpot["opening_hours"] | OpeningHours | null | undefined,
): string {
	if (!openingHours) return "Openingsuren onbekend";
	if (typeof openingHours === "string") return openingHours;

	const todayKey = DAY_KEYS_BY_GET_DAY[new Date().getDay()];
	const today = openingHours[todayKey];

	if (!today) return "Openingsuren onbekend";
	if (today.closed) return `Vandaag (${DAY_LABELS[todayKey]}) gesloten`;
	if (today.open && today.close) {
		return `Vandaag ${today.open}–${today.close}`;
	}
	return "Openingsuren onbekend";
}

function FavoriteRowCard({
	item,
	theme,
	onOpen,
	onRemove,
}: {
	item: FavoriteSpotItem;
	theme: ReturnType<typeof useTheme>;
	onOpen: (spot: EnrichedStudySpot) => void;
	onRemove: (spotId: string) => void;
}) {
	const heartScale = useRef(new Animated.Value(1)).current;
	const [removing, setRemoving] = useState(false);

	const { spot, favoritedAt } = item;

	const handleRemovePress = async () => {
		if (removing) return;
		setRemoving(true);
		void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(
			() => undefined,
		);

		Animated.sequence([
			Animated.spring(heartScale, {
				toValue: 0.72,
				speed: 50,
				bounciness: 10,
				useNativeDriver: true,
			}),
			Animated.spring(heartScale, {
				toValue: 1,
				friction: 5,
				tension: 200,
				useNativeDriver: true,
			}),
		]).start();

		try {
			await onRemove(spot.id);
		} finally {
			setRemoving(false);
		}
	};

	const activeAmenities = [
		spot.has_wifi ? "Wifi" : null,
		spot.has_coffee ? "Koffie" : null,
		spot.has_water ? "Water" : null,
		spot.has_relax_room ? "Ontspanningsruimte" : null,
		spot.has_power ? "Stroom" : null,
		spot.is_quiet_zone ? "Stiltezone" : null,
	].filter(Boolean) as string[];

	const savedLabel = formatFavoritedDate(favoritedAt);
	const openingHoursLabel = formatOpeningHours(spot.opening_hours);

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

				<Pressable
					onPress={handleRemovePress}
					disabled={removing}
					hitSlop={10}
					accessibilityRole="button"
					accessibilityLabel={`Verwijder ${spot.name} uit favorieten`}
					style={({ pressed }) => [
						styles.heartButton,
						pressed && { opacity: 0.65 },
					]}
				>
					<Animated.View style={{ transform: [{ scale: heartScale }] }}>
						<Ionicons name="heart" size={22} color={theme.destructive} />
					</Animated.View>
				</Pressable>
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
					{openingHoursLabel}
				</Text>
				{savedLabel ? (
					<Text style={[styles.footerMeta, { color: theme.mutedForeground }]}>
						Opgeslagen {savedLabel}
					</Text>
				) : null}
			</View>
		</Pressable>
	);
}

export default function FavoritesScreen() {
	const insets = useSafeAreaInsets();
	const theme = useTheme();

	const [userId, setUserId] = useState<string | null>(null);
	const [authChecked, setAuthChecked] = useState(false);
	const [items, setItems] = useState<FavoriteSpotItem[]>([]);
	const itemsRef = useRef<FavoriteSpotItem[]>([]);
	itemsRef.current = items;

	const [searchQuery, setSearchQuery] = useState("");
	const [activeFilter, setActiveFilter] = useState<AmenityFilter>("all");

	const [loading, setLoading] = useState(true);
	const [refreshing, setRefreshing] = useState(false);
	const [errorMsg, setErrorMsg] = useState<string | null>(null);

	useEffect(() => {
		let active = true;

		void supabase.auth.getUser().then(({ data }) => {
			if (!active) return;
			setUserId(data.user?.id ?? null);
			setAuthChecked(true);
		});

		const { data: authListener } = supabase.auth.onAuthStateChange(
			(_event, session) => {
				if (!active) return;
				setUserId(session?.user?.id ?? null);
				setAuthChecked(true);
			},
		);

		return () => {
			active = false;
			authListener.subscription.unsubscribe();
		};
	}, []);

	const fetchFavorites = useCallback(
		async ({
			isInitial = false,
			isCancelled,
		}: {
			isInitial?: boolean;
			isCancelled?: () => boolean;
		} = {}) => {
			if (!userId) {
				setItems([]);
				setErrorMsg(null);
				setLoading(false);
				return;
			}

			if (isInitial && itemsRef.current.length === 0) {
				setLoading(true);
			}

			const { data, error } = await supabase
				.from("favorite_study_spots")
				.select(
					`
					created_at,
					study_spots (
						id,
						name,
						building,
						floor_or_area,
						address,
						city,
						description,
						has_wifi,
						has_coffee,
						has_water,
						has_relax_room,
						opening_hours,
						total_seats,
						latitude,
						longitude
					)
				`,
				)
				.eq("user_id", userId)
				.order("created_at", { ascending: false });

			if (isCancelled?.()) return;

			if (error) {
				setErrorMsg(error.message);
				setLoading(false);
				return;
			}

			const rows = (data ?? []) as FavoriteSpotRow[];
			const baseSpots: { spot: StudySpot; favoritedAt: string }[] = [];

			for (const row of rows) {
				const spot = normalizeSpot(row.study_spots);
				if (spot) {
					baseSpots.push({
						spot,
						favoritedAt: row.created_at,
					});
				}
			}

			const spotIds = baseSpots.map((entry) => entry.spot.id);
			const facilityMap = new Map<
				string,
				{ hasPower: boolean; isQuietZone: boolean }
			>();

			if (spotIds.length > 0) {
				const { data: tableRows, error: tableError } = await supabase
					.from("study_tables")
					.select("study_spot_id, has_power, is_quiet_zone")
					.in("study_spot_id", spotIds)
					.eq("is_active", true);

				if (isCancelled?.()) return;

				if (!tableError && tableRows) {
					for (const tRow of tableRows as TableFacilityRow[]) {
						const current = facilityMap.get(tRow.study_spot_id) ?? {
							hasPower: false,
							isQuietZone: false,
						};
						facilityMap.set(tRow.study_spot_id, {
							hasPower: current.hasPower || Boolean(tRow.has_power),
							isQuietZone: current.isQuietZone || Boolean(tRow.is_quiet_zone),
						});
					}
				}
			}

			const mapped: FavoriteSpotItem[] = baseSpots.map(
				({ spot, favoritedAt }) => {
					const facilities = facilityMap.get(spot.id);
					return {
						spot: {
							...spot,
							has_power: facilities?.hasPower ?? false,
							is_quiet_zone: facilities?.isQuietZone ?? false,
						},
						favoritedAt,
					};
				},
			);

			setItems(mapped);
			setErrorMsg(null);
			setLoading(false);
		},
		[userId],
	);

	useEffect(() => {
		if (!authChecked) return;

		let active = true;
		void fetchFavorites({ isInitial: true, isCancelled: () => !active });

		return () => {
			active = false;
		};
	}, [authChecked, fetchFavorites]);

	useFocusEffect(
		useCallback(() => {
			if (!authChecked || !userId) return;
			void fetchFavorites();
		}, [authChecked, fetchFavorites, userId]),
	);

	const handleRefresh = useCallback(async () => {
		void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(
			() => undefined,
		);
		setRefreshing(true);
		try {
			await fetchFavorites();
		} finally {
			setRefreshing(false);
		}
	}, [fetchFavorites]);

	const handleOpenSpot = useCallback((spot: EnrichedStudySpot) => {
		setSelectedSpot(spot);
		router.push({
			pathname: "/study-spot/[id]",
			params: { id: spot.id },
		});
	}, []);

	const handleRemoveFavorite = useCallback(
		async (spotId: string) => {
			if (!userId) return;

			const previousItems = itemsRef.current;
			const removedEntry = previousItems.find((e) => e.spot.id === spotId);
			setItems((prev) => prev.filter((entry) => entry.spot.id !== spotId));

			try {
				await setStudySpotFavorite(userId, spotId, false);
			} catch {
				setItems(previousItems);
				Alert.alert(
					"Verwijderen mislukt",
					removedEntry
						? `Kon "${removedEntry.spot.name}" niet uit je favorieten verwijderen.`
						: "Kon de studieplek niet uit je favorieten verwijderen.",
				);
			}
		},
		[userId],
	);

	const filteredItems = useMemo(() => {
		const q = searchQuery.trim().toLowerCase();

		return items.filter(({ spot }) => {
			if (activeFilter === "quiet" && !spot.is_quiet_zone) return false;
			if (activeFilter === "power" && !spot.has_power) return false;
			if (activeFilter === "wifi" && !spot.has_wifi) return false;
			if (activeFilter === "coffee" && !spot.has_coffee) return false;
			if (activeFilter === "water" && !spot.has_water) return false;
			if (activeFilter === "relax" && !spot.has_relax_room) return false;

			if (!q) return true;
			return (
				spot.name.toLowerCase().includes(q) ||
				spot.building.toLowerCase().includes(q) ||
				spot.city.toLowerCase().includes(q) ||
				(spot.address ?? "").toLowerCase().includes(q)
			);
		});
	}, [items, searchQuery, activeFilter]);

	const totalSeats = useMemo(
		() => items.reduce((sum, entry) => sum + (entry.spot.total_seats || 0), 0),
		[items],
	);

	const quietCount = useMemo(
		() => items.filter((entry) => entry.spot.is_quiet_zone).length,
		[items],
	);

	const hasActiveFilters =
		searchQuery.trim().length > 0 || activeFilter !== "all";

	const listHeader = useMemo(() => {
		if (items.length === 0) return undefined;

		return (
			<View style={styles.headerBlock}>
				<View style={styles.statsRow}>
					<View
						style={[
							styles.statCard,
							{ backgroundColor: theme.backgroundElement },
						]}
					>
						<Text style={[styles.statValue, { color: theme.text }]}>
							{items.length}
						</Text>
						<Text style={[styles.statLabel, { color: theme.textSecondary }]}>
							Plekken
						</Text>
					</View>
					<View
						style={[
							styles.statCard,
							{ backgroundColor: theme.backgroundElement },
						]}
					>
						<Text style={[styles.statValue, { color: theme.text }]}>
							{totalSeats}
						</Text>
						<Text style={[styles.statLabel, { color: theme.textSecondary }]}>
							Totale plaatsen
						</Text>
					</View>
					<View
						style={[
							styles.statCard,
							{ backgroundColor: theme.backgroundElement },
						]}
					>
						<Text style={[styles.statValue, { color: theme.text }]}>
							{quietCount}
						</Text>
						<Text style={[styles.statLabel, { color: theme.textSecondary }]}>
							Stiltezones
						</Text>
					</View>
				</View>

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
						value={searchQuery}
						onChangeText={setSearchQuery}
						placeholder="Zoek op naam, gebouw of stad..."
						placeholderTextColor={theme.mutedForeground}
						selectionColor={theme.primary}
						style={[styles.searchInput, { color: theme.text }]}
					/>
					{searchQuery ? (
						<Pressable
							onPress={() => setSearchQuery("")}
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

				<ScrollView
					horizontal
					showsHorizontalScrollIndicator={false}
					contentContainerStyle={styles.filterRow}
				>
					{FILTER_OPTIONS.map((option) => {
						const selected = activeFilter === option.key;
						return (
							<Pressable
								key={option.key}
								onPress={() => {
									void Haptics.selectionAsync().catch(() => undefined);
									setActiveFilter(option.key);
								}}
								style={[
									styles.filterChip,
									{
										backgroundColor: selected
											? theme.primary
											: theme.backgroundElement,
									},
								]}
							>
								{option.icon ? (
									<Ionicons
										name={option.icon}
										size={14}
										color={
											selected ? theme.primaryForeground : theme.textSecondary
										}
									/>
								) : null}
								<Text
									style={[
										styles.filterChipText,
										{
											color: selected
												? theme.primaryForeground
												: theme.textSecondary,
										},
									]}
								>
									{option.label}
								</Text>
							</Pressable>
						);
					})}
				</ScrollView>
			</View>
		);
	}, [items.length, totalSeats, quietCount, searchQuery, activeFilter, theme]);

	return (
		<SafeAreaView
			style={[styles.screen, { backgroundColor: theme.background }]}
			edges={["top", "left", "right", "bottom"]}
		>
			{!authChecked || loading ? (
				<View style={styles.centered}>
					<ActivityIndicator color={theme.primary} />
				</View>
			) : !userId ? (
				<View style={styles.centered}>
					<Ionicons
						name="heart-outline"
						size={40}
						color={theme.mutedForeground}
					/>
					<Text style={[styles.emptyTitle, { color: theme.text }]}>
						Log in om favorieten te bekijken
					</Text>
					<Text style={[styles.emptyText, { color: theme.textSecondary }]}>
						Je opgeslagen studieplekken worden gekoppeld aan je account.
					</Text>
				</View>
			) : errorMsg && items.length === 0 ? (
				<View style={styles.centered}>
					<Text style={[styles.emptyText, { color: theme.textSecondary }]}>
						{errorMsg}
					</Text>
					<Pressable
						onPress={() => void fetchFavorites({ isInitial: true })}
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
					data={filteredItems}
					keyExtractor={(entry) => entry.spot.id}
					showsVerticalScrollIndicator={false}
					keyboardShouldPersistTaps="handled"
					contentContainerStyle={[
						styles.listContent,
						filteredItems.length === 0 && styles.emptyListContent,
						{ paddingBottom: Math.max(insets.bottom, 24) + Spacing.four },
					]}
					refreshControl={
						<RefreshControl
							refreshing={refreshing}
							onRefresh={handleRefresh}
							tintColor={theme.primary}
							colors={[theme.primary]}
							progressBackgroundColor={theme.backgroundElement}
						/>
					}
					ListHeaderComponent={listHeader}
					renderItem={({ item }) => (
						<FavoriteRowCard
							item={item}
							theme={theme}
							onOpen={handleOpenSpot}
							onRemove={handleRemoveFavorite}
						/>
					)}
					ListEmptyComponent={
						<View style={styles.centered}>
							<Ionicons
								name={hasActiveFilters ? "search-outline" : "heart-outline"}
								size={40}
								color={theme.mutedForeground}
							/>
							<Text style={[styles.emptyTitle, { color: theme.text }]}>
								{hasActiveFilters
									? "Geen overeenkomende favorieten"
									: "Nog geen favorieten"}
							</Text>
							<Text style={[styles.emptyText, { color: theme.textSecondary }]}>
								{hasActiveFilters
									? "Pas je zoekopdracht of filters aan om je opgeslagen plekken te zien."
									: "Tik op het hartje bij een studieplek om hem hier terug te vinden."}
							</Text>
							{hasActiveFilters ? (
								<Pressable
									onPress={() => {
										setSearchQuery("");
										setActiveFilter("all");
									}}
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
							) : (
								<Pressable
									onPress={() => router.push("/")}
									style={[
										styles.retryButton,
										{ backgroundColor: theme.primary },
									]}
								>
									<Text
										style={[
											styles.retryButtonText,
											{ color: theme.primaryForeground },
										]}
									>
										Studieplekken ontdekken
									</Text>
								</Pressable>
							)}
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
	heartButton: {
		padding: 4,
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
