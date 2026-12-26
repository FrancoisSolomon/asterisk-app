import { SymbolView } from "expo-symbols";
import { memo, useCallback, useEffect, useMemo, useRef } from "react";
import {
	Dimensions,
	FlatList,
	type ListRenderItemInfo,
	Platform,
	Pressable,
	ScrollView,
	StyleSheet,
	Text,
	useColorScheme,
	View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Colors, Radius } from "@/constants/theme";
import type { DayKey, OpeningHours, StudySpot } from "@/types/study-spot";

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get("window");
const CARD_HORIZONTAL_MARGIN = 12;
const CARD_GAP = 12;
const CARD_WIDTH = SCREEN_WIDTH - CARD_HORIZONTAL_MARGIN * 2;
const SNAP_INTERVAL = CARD_WIDTH + CARD_GAP;

const DAY_KEYS_BY_JS_DAY: DayKey[] = [
	"sun",
	"mon",
	"tue",
	"wed",
	"thu",
	"fri",
	"sat",
];

type LatLng = { latitude: number; longitude: number };

type NullableLatLng = {
	latitude: number | null | undefined;
	longitude: number | null | undefined;
};

function toValidCoord(coord: NullableLatLng | null | undefined): LatLng | null {
	if (
		coord == null ||
		typeof coord.latitude !== "number" ||
		typeof coord.longitude !== "number" ||
		Number.isNaN(coord.latitude) ||
		Number.isNaN(coord.longitude)
	) {
		return null;
	}
	return { latitude: coord.latitude, longitude: coord.longitude };
}

function distanceKm(a: LatLng, b: LatLng): number {
	const toRad = (deg: number) => (deg * Math.PI) / 180;
	const earthRadiusKm = 6371;
	const dLat = toRad(b.latitude - a.latitude);
	const dLon = toRad(b.longitude - a.longitude);
	const lat1 = toRad(a.latitude);
	const lat2 = toRad(b.latitude);

	const h =
		Math.sin(dLat / 2) ** 2 +
		Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;

	return 2 * earthRadiusKm * Math.asin(Math.sqrt(h));
}

function formatTodayOpeningHours(
	openingHours: OpeningHours | null | undefined,
): string | null {
	if (!openingHours) return null;
	const dayKey = DAY_KEYS_BY_JS_DAY[new Date().getDay()];
	const today = openingHours[dayKey];
	if (!today) return null;
	if (today.closed || !today.open || !today.close) return "Gesloten";
	return `${today.open}–${today.close}`;
}

type ThemePalette = (typeof Colors)["light"] | (typeof Colors)["dark"];

type LoopSpotItem = {
	loopKey: string;
	spot: StudySpot;
	spotIndex: number;
};

type SpotsCarouselModalProps = {
	spots: StudySpot[];
	activeSpotId: string | null;
	userLocation?: NullableLatLng | null;
	onClose: () => void;
	onSelectSpot: (spot: StudySpot) => void;
	onOpenDetails: (spot: StudySpot) => void;
};

type SpotCardProps = {
	spot: StudySpot;
	theme: ThemePalette;
	onClose: () => void;
	onOpenDetails: (spot: StudySpot) => void;
};

const SpotCard = memo(function SpotCard({
	spot,
	theme,
	onClose,
	onOpenDetails,
}: SpotCardProps) {
	const badges: { label: string; active: boolean }[] = [
		{ label: "Wi-Fi", active: Boolean(spot.has_wifi) },
		{ label: "Water", active: Boolean(spot.has_water) },
		{ label: "Koffie", active: Boolean(spot.has_coffee) },
		{ label: "Ontspanningsruimte", active: Boolean(spot.has_relax_room) },
	];

	const todayHours = formatTodayOpeningHours(spot.opening_hours);

	return (
		<View
			style={[
				styles.card,
				{
					width: CARD_WIDTH,
					backgroundColor: theme.card,
					borderColor: theme.border,
				},
			]}
		>
			<View style={styles.cardHeader}>
				<View style={styles.headerTextGroup}>
					<Text style={[styles.counterText, { color: theme.primary }]}>
						{spot.city}
					</Text>
					<Text
						style={[styles.title, { color: theme.cardForeground }]}
						numberOfLines={1}
						ellipsizeMode="tail"
					>
						{spot.name}
					</Text>
					{(spot.building || spot.floor_or_area) && (
						<Text
							style={[styles.subtitle, { color: theme.textSecondary }]}
							numberOfLines={1}
						>
							{[spot.building, spot.floor_or_area].filter(Boolean).join(" · ")}
						</Text>
					)}
				</View>

				<Pressable
					accessibilityLabel="Sluit overzicht"
					onPress={onClose}
					hitSlop={12}
					style={({ pressed }) => [
						styles.closeButton,
						{ backgroundColor: theme.backgroundElement },
						pressed && styles.pressed,
					]}
				>
					<SymbolView
						name={{ ios: "xmark", android: "close", web: "close" }}
						size={16}
						tintColor={theme.textSecondary}
					/>
				</Pressable>
			</View>

			<ScrollView
				style={styles.cardScroll}
				contentContainerStyle={styles.cardScrollContent}
				showsVerticalScrollIndicator={false}
				nestedScrollEnabled
			>
				<View style={styles.badgeRow}>
					{badges
						.filter((b) => b.active)
						.map((b) => (
							<View
								key={b.label}
								style={[
									styles.badge,
									{ backgroundColor: theme.backgroundElement },
								]}
							>
								<Text style={[styles.badgeText, { color: theme.primary }]}>
									{b.label}
								</Text>
							</View>
						))}
				</View>

				{spot.address ? (
					<Text style={[styles.metaLine, { color: theme.textSecondary }]}>
						Adres: {spot.address}
					</Text>
				) : null}

				{todayHours ? (
					<Text style={[styles.metaLine, { color: theme.textSecondary }]}>
						Vandaag: {todayHours}
					</Text>
				) : null}
			</ScrollView>

			<Pressable
				onPress={() => onOpenDetails(spot)}
				style={({ pressed }) => [
					styles.ctaButton,
					{ backgroundColor: theme.primary },
					pressed && styles.ctaPressed,
				]}
			>
				<Text style={[styles.ctaText, { color: theme.primaryForeground }]}>
					Bekijk details
				</Text>
			</Pressable>
		</View>
	);
});

export const SpotsCarouselModal = memo(function SpotsCarouselModal({
	spots,
	activeSpotId,
	userLocation,
	onClose,
	onSelectSpot,
	onOpenDetails,
}: SpotsCarouselModalProps) {
	const colorScheme = useColorScheme();
	const theme = colorScheme === "dark" ? Colors.dark : Colors.light;
	const insets = useSafeAreaInsets();
	const listRef = useRef<FlatList<LoopSpotItem> | null>(null);
	const lastScrolledSpotIdRef = useRef<string | null>(null);
	const anchorSpotIdRef = useRef<string | null>(null);
	const isWrappingRef = useRef(false);

	const visible = activeSpotId !== null && spots.length > 0;

	const orderedSpots = useMemo(() => {
		if (spots.length === 0) return [];

		if (activeSpotId && !anchorSpotIdRef.current) {
			anchorSpotIdRef.current = activeSpotId;
		}
		if (!activeSpotId) {
			anchorSpotIdRef.current = null;
		}

		const anchorSpot =
			spots.find((s) => s.id === anchorSpotIdRef.current) ??
			spots.find((s) => s.id === activeSpotId);

		const anchorCoord = toValidCoord(anchorSpot) ?? toValidCoord(userLocation);

		if (!anchorCoord) return spots;

		return [...spots].sort((a, b) => {
			const coordA = toValidCoord(a);
			const coordB = toValidCoord(b);
			if (!coordA && !coordB) return 0;
			if (!coordA) return 1;
			if (!coordB) return -1;
			return distanceKm(anchorCoord, coordA) - distanceKm(anchorCoord, coordB);
		});
	}, [spots, activeSpotId, userLocation]);

	const loopData = useMemo<LoopSpotItem[]>(() => {
		if (orderedSpots.length === 0) return [];
		const lastSpot = orderedSpots[orderedSpots.length - 1];
		const firstSpot = orderedSpots[0];

		return [
			{
				loopKey: `clone-tail-${lastSpot.id}`,
				spot: lastSpot,
				spotIndex: orderedSpots.length - 1,
			},
			...orderedSpots.map((spot, spotIndex) => ({
				loopKey: spot.id,
				spot,
				spotIndex,
			})),
			{ loopKey: `clone-head-${firstSpot.id}`, spot: firstSpot, spotIndex: 0 },
		];
	}, [orderedSpots]);

	const activeIndex = Math.max(
		0,
		orderedSpots.findIndex((s) => s.id === activeSpotId),
	);

	useEffect(() => {
		if (!visible || !activeSpotId) {
			lastScrolledSpotIdRef.current = null;
			return;
		}

		if (lastScrolledSpotIdRef.current === activeSpotId) return;
		lastScrolledSpotIdRef.current = activeSpotId;

		const targetIndex = activeIndex + 1;
		const timeout = setTimeout(() => {
			listRef.current?.scrollToIndex({
				index: targetIndex,
				animated: false,
			});
		}, 0);

		return () => clearTimeout(timeout);
	}, [visible, activeSpotId, activeIndex]);

	const handleMomentumScrollEnd = useCallback(
		(event: { nativeEvent: { contentOffset: { x: number } } }) => {
			if (!visible || orderedSpots.length === 0 || isWrappingRef.current)
				return;

			const offsetX = event.nativeEvent.contentOffset.x;
			const index = Math.round(offsetX / SNAP_INTERVAL);
			const lastCloneIndex = loopData.length - 1;

			if (index >= lastCloneIndex) {
				isWrappingRef.current = true;
				listRef.current?.scrollToIndex({ index: 1, animated: false });
				requestAnimationFrame(() => {
					isWrappingRef.current = false;
				});

				const firstSpot = orderedSpots[0];
				if (firstSpot && firstSpot.id !== activeSpotId) {
					lastScrolledSpotIdRef.current = firstSpot.id;
					onSelectSpot(firstSpot);
				}
				return;
			}

			if (index <= 0) {
				const realLastIndex = orderedSpots.length;
				isWrappingRef.current = true;
				listRef.current?.scrollToIndex({
					index: realLastIndex,
					animated: false,
				});
				requestAnimationFrame(() => {
					isWrappingRef.current = false;
				});

				const lastSpot = orderedSpots[orderedSpots.length - 1];
				if (lastSpot && lastSpot.id !== activeSpotId) {
					lastScrolledSpotIdRef.current = lastSpot.id;
					onSelectSpot(lastSpot);
				}
				return;
			}

			const currentItem = loopData[index];
			if (currentItem && currentItem.spot.id !== activeSpotId) {
				lastScrolledSpotIdRef.current = currentItem.spot.id;
				onSelectSpot(currentItem.spot);
			}
		},
		[activeSpotId, loopData, onSelectSpot, orderedSpots, visible],
	);

	const renderItem = useCallback(
		({ item }: ListRenderItemInfo<LoopSpotItem>) => (
			<View style={styles.slideItem}>
				<SpotCard
					spot={item.spot}
					theme={theme}
					onClose={onClose}
					onOpenDetails={onOpenDetails}
				/>
			</View>
		),
		[onClose, onOpenDetails, theme],
	);

	const getItemLayout = useCallback(
		(_: ArrayLike<LoopSpotItem> | null | undefined, index: number) => ({
			length: SNAP_INTERVAL,
			offset: SNAP_INTERVAL * index,
			index,
		}),
		[],
	);

	if (!visible) return null;

	const bottomPadding = Platform.select({
		ios: 110,
		android: 32,
		default: 16,
	});

	return (
		<View style={styles.overlayRoot} pointerEvents="box-none">
			<View
				style={[styles.sheetContainer, { paddingBottom: bottomPadding }]}
				pointerEvents="box-none"
			>
				<FlatList
					ref={listRef}
					data={loopData}
					keyExtractor={(item) => item.loopKey}
					renderItem={renderItem}
					getItemLayout={getItemLayout}
					horizontal
					showsHorizontalScrollIndicator={false}
					decelerationRate="fast"
					snapToInterval={SNAP_INTERVAL}
					snapToAlignment="start"
					disableIntervalMomentum
					contentContainerStyle={styles.listContent}
					onMomentumScrollEnd={handleMomentumScrollEnd}
					onScrollToIndexFailed={({ index }) => {
						listRef.current?.scrollToOffset({
							offset: index * SNAP_INTERVAL,
							animated: false,
						});
					}}
				/>
			</View>
		</View>
	);
});

const styles = StyleSheet.create({
	overlayRoot: {
		position: "absolute",
		top: 0,
		right: 0,
		bottom: 0,
		left: 0,
		justifyContent: "flex-end",
		zIndex: 20,
		elevation: 20,
	},
	sheetContainer: { gap: 4 },
	listContent: {
		paddingHorizontal: CARD_HORIZONTAL_MARGIN,
	},
	slideItem: {
		width: CARD_WIDTH,
		marginRight: CARD_GAP,
	},
	card: {
		borderWidth: 1,
		borderRadius: 24,
		paddingHorizontal: 18,
		paddingTop: 14,
		paddingBottom: 12,
		maxHeight: SCREEN_HEIGHT * 0.34,
	},
	cardHeader: {
		flexDirection: "row",
		alignItems: "flex-start",
		justifyContent: "space-between",
		gap: 12,
	},
	headerTextGroup: { flex: 1, gap: 2 },
	counterText: {
		fontSize: 12,
		fontWeight: "600",
		textTransform: "uppercase",
		letterSpacing: 0.4,
	},
	title: { fontSize: 16, fontWeight: "700" },
	subtitle: { fontSize: 13 },
	closeButton: {
		width: 32,
		height: 32,
		borderRadius: 16,
		alignItems: "center",
		justifyContent: "center",
	},
	cardScroll: { marginTop: 8 },
	cardScrollContent: { gap: 6, paddingBottom: 2 },
	badgeRow: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
	badge: {
		borderRadius: 999,
		paddingHorizontal: 10,
		paddingVertical: 4,
	},
	badgeText: { fontSize: 12, fontWeight: "600" },
	metaLine: { fontSize: 13 },
	ctaButton: {
		marginTop: 10,
		borderRadius: Radius.base + 4,
		paddingVertical: 12,
		alignItems: "center",
	},
	ctaText: { fontSize: 15, fontWeight: "600" },
	ctaPressed: { opacity: 0.9, transform: [{ scale: 0.99 }] },
	pressed: { opacity: 0.75 },
});
