import {
	ComponentProps,
	ReactNode,
	useCallback,
	useEffect,
	useMemo,
	useRef,
	useState,
} from "react";
import {
	ActivityIndicator,
	Alert,
	Animated,
	Linking,
	Platform,
	Pressable,
	RefreshControl,
	ScrollView,
	StyleSheet,
	Text,
	View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import {
	Stack,
	useFocusEffect,
	useLocalSearchParams,
	useRouter,
} from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useTheme } from "@/components/settings-ui";
import { MyReservationsSection } from "@/components/reservation/my-reservations-section";
import { MaxContentWidth, Radius, Spacing } from "@/constants/theme";
import {
	isStudySpotFavorite,
	setStudySpotFavorite,
} from "@/lib/favorite-spots";
import { cancelReservationNotifications } from "@/lib/reservation-notifications";
import {
	formatReservationRange,
	getDateIsoInTimezone,
	RESERVATION_TIMEZONE,
} from "@/lib/reservation-time";
import { getSelectedSpot } from "@/lib/selected-spot-store";
import { supabase } from "@/lib/supabase";
import type { ReservationRow } from "@/types/reservations";
import type {
	DayKey,
	OpeningHours,
	StudySpot as BaseStudySpot,
	StudyTable,
} from "@/types/study-spot";

type StudySpot = BaseStudySpot & {
	image_url?: string | null;
};

type IconName = ComponentProps<typeof Ionicons>["name"];
type Theme = ReturnType<typeof useTheme>;

type OccupancyRow = {
	table_id: string;
	starts_at: string;
	ends_at: string;
};

const STUDY_SPOT_IMAGES_BUCKET = "study-spots";
const HERO_IMAGE_HEIGHT = 320;
const PULL_RANGE = 65;
const MAX_PULL_SCALE = 1.6;

const DAY_LABELS: { key: DayKey; label: string }[] = [
	{ key: "mon", label: "Ma" },
	{ key: "tue", label: "Di" },
	{ key: "wed", label: "Wo" },
	{ key: "thu", label: "Do" },
	{ key: "fri", label: "Vr" },
	{ key: "sat", label: "Za" },
	{ key: "sun", label: "Zo" },
];

const JS_DAY_TO_KEY: DayKey[] = [
	"sun",
	"mon",
	"tue",
	"wed",
	"thu",
	"fri",
	"sat",
];

function resolveSpotImageUrl(imageUrl?: string | null): string | null {
	const trimmed = imageUrl?.trim();
	if (!trimmed) return null;
	if (/^https?:\/\//i.test(trimmed)) return trimmed;

	const path = trimmed.replace(/^\/+/, "");
	return supabase.storage.from(STUDY_SPOT_IMAGES_BUCKET).getPublicUrl(path).data
		.publicUrl;
}

function formatFloorLabel(floor: number): string {
	return floor === 0 ? "Gelijkvloers" : `Verdiep ${floor}`;
}

function formatFloorsSummary(floors: number[]): string {
	if (floors.length === 0) return "";
	const hasGroundFloor = floors.includes(0);
	const upperFloorsCount = floors.filter((f) => f > 0).length;

	if (hasGroundFloor && upperFloorsCount === 0) return "gelijkvloers";
	if (hasGroundFloor) {
		return `gelijkvloers + ${upperFloorsCount} ${upperFloorsCount === 1 ? "verdiep" : "verdiepen"}`;
	}
	return `${floors.length} ${floors.length === 1 ? "verdiep" : "verdiepen"}`;
}

const openAddressInMaps = async (address: string) => {
	const query = encodeURIComponent(address.trim());
	const url = Platform.select({
		ios: `maps:0,0?q=${query}`,
		android: `geo:0,0?q=${query}`,
		default: `https://www.google.com/maps/search/?api=1&query=${query}`,
	});

	try {
		if (await Linking.canOpenURL(url)) {
			await Linking.openURL(url);
			return;
		}
	} catch {}

	await Linking.openURL(
		`https://www.google.com/maps/search/?api=1&query=${query}`,
	);
};

function SpotHeroBackdrop({
	imageUrl,
	name,
	theme,
	scrollY,
}: {
	imageUrl?: string | null;
	name: string;
	theme: Theme;
	scrollY: Animated.Value;
}) {
	const [failed, setFailed] = useState(false);
	const resolvedUrl = useMemo(() => resolveSpotImageUrl(imageUrl), [imageUrl]);

	useEffect(() => {
		setFailed(false);
	}, [resolvedUrl]);

	const pullDistance = scrollY.interpolate({
		inputRange: [-PULL_RANGE * 2, 0],
		outputRange: [PULL_RANGE * 2, 0],
		extrapolateRight: "clamp",
	});

	const pullScale = scrollY.interpolate({
		inputRange: [-PULL_RANGE, 0],
		outputRange: [MAX_PULL_SCALE, 1],
		extrapolateRight: "clamp",
	});

	const parallaxY = scrollY.interpolate({
		inputRange: [0, HERO_IMAGE_HEIGHT],
		outputRange: [0, -HERO_IMAGE_HEIGHT * 0.25],
		extrapolateLeft: "clamp",
		extrapolateRight: "clamp",
	});

	const anchorTopY = scrollY.interpolate({
		inputRange: [-PULL_RANGE, 0],
		outputRange: [(HERO_IMAGE_HEIGHT * (MAX_PULL_SCALE - 1)) / 2, 0],
		extrapolateRight: "clamp",
	});

	const imageTransform = [
		{ translateY: Animated.add(parallaxY, anchorTopY) },
		{ scale: pullScale },
	];

	if (!resolvedUrl || failed) {
		return (
			<Animated.View
				style={[
					styles.heroBackdrop,
					styles.heroPlaceholder,
					{
						backgroundColor: theme.backgroundElement,
						transform: [{ translateY: pullDistance }],
					},
				]}
			>
				<Ionicons
					name="image-outline"
					size={36}
					color={theme.mutedForeground}
				/>
				<Text
					style={[styles.heroPlaceholderText, { color: theme.textSecondary }]}
				>
					Geen foto beschikbaar voor {name}
				</Text>
			</Animated.View>
		);
	}

	return (
		<Animated.Image
			source={{ uri: resolvedUrl }}
			style={[
				styles.heroBackdrop,
				{
					backgroundColor: theme.backgroundElement,
					transform: imageTransform,
				},
			]}
			resizeMode="cover"
			accessibilityLabel={`Foto van ${name}`}
			onError={() => setFailed(true)}
		/>
	);
}

function SectionTitle({ title, theme }: { title: string; theme: Theme }) {
	return (
		<Text style={[styles.sectionTitle, { color: theme.textSecondary }]}>
			{title}
		</Text>
	);
}

function DetailRow({
	theme,
	icon,
	iconColor = theme.primary,
	label,
	value,
	content,
	right,
	multiline = false,
	onPress,
}: {
	theme: Theme;
	icon: IconName;
	iconColor?: string;
	label: string;
	value?: string;
	content?: ReactNode;
	right?: ReactNode;
	multiline?: boolean;
	onPress?: () => void;
}) {
	return (
		<Pressable
			onPress={onPress}
			disabled={!onPress}
			accessibilityRole={onPress ? "button" : undefined}
			style={({ pressed }) => [
				styles.row,
				pressed && onPress && { backgroundColor: theme.backgroundElement },
			]}
		>
			<View style={styles.rowTop}>
				<Ionicons name={icon} size={24} color={iconColor} style={styles.icon} />
				<Text
					style={[styles.rowLabel, { color: theme.text }]}
					numberOfLines={1}
				>
					{label}
				</Text>
				{value && !content && !multiline ? (
					<Text
						style={[
							styles.rowValueInline,
							{
								color: onPress ? theme.primary : theme.textSecondary,
								textDecorationLine: onPress ? "underline" : "none",
							},
						]}
						numberOfLines={1}
					>
						{value}
					</Text>
				) : null}
				{right ??
					(onPress ? (
						<Ionicons
							name="chevron-forward"
							size={20}
							color={theme.mutedForeground}
							style={styles.chevron}
						/>
					) : null)}
			</View>

			{content ? (
				<View style={styles.rowBlockContent}>{content}</View>
			) : value && multiline ? (
				<Text style={[styles.rowValueBlock, { color: theme.textSecondary }]}>
					{value}
				</Text>
			) : null}
		</Pressable>
	);
}

function WeeklyHoursStrip({
	openingHours,
	theme,
}: {
	openingHours: OpeningHours | null | undefined;
	theme: Theme;
}) {
	if (!openingHours) return null;

	const todayKey = JS_DAY_TO_KEY[new Date().getDay()];

	return (
		<ScrollView
			horizontal
			showsHorizontalScrollIndicator={false}
			contentContainerStyle={styles.weekRow}
		>
			{DAY_LABELS.map(({ key, label }) => {
				const entry = openingHours[key];
				const isClosed = !entry || entry.closed || !entry.open || !entry.close;
				const isToday = key === todayKey;

				return (
					<View
						key={key}
						style={[
							styles.dayTile,
							{
								backgroundColor: isToday
									? theme.backgroundSelected
									: theme.backgroundElement,
							},
						]}
					>
						<Text
							style={[
								styles.dayLabel,
								{ color: isToday ? theme.primary : theme.text },
							]}
						>
							{label}
						</Text>
						<Text
							style={[
								styles.dayHours,
								{
									color: isClosed ? theme.mutedForeground : theme.textSecondary,
								},
							]}
							numberOfLines={2}
						>
							{isClosed ? "Gesloten" : `${entry.open}\n${entry.close}`}
						</Text>
					</View>
				);
			})}
		</ScrollView>
	);
}

function AmenityPill({
	label,
	active,
	theme,
}: {
	label: string;
	active: boolean;
	theme: Theme;
}) {
	return (
		<View
			style={[
				styles.pill,
				{
					backgroundColor: active
						? theme.backgroundSelected
						: theme.backgroundElement,
				},
			]}
		>
			<Ionicons
				name={active ? "checkmark" : "close"}
				size={16}
				color={active ? theme.primary : theme.destructive}
			/>
			<Text
				style={[
					styles.pillText,
					{ color: active ? theme.text : theme.mutedForeground },
				]}
			>
				{label}
			</Text>
		</View>
	);
}

function TableCard({
	table,
	isOccupiedNow,
	theme,
	onPress,
}: {
	table: StudyTable;
	isOccupiedNow: boolean;
	theme: Theme;
	onPress: (table: StudyTable) => void;
}) {
	return (
		<Pressable
			disabled={isOccupiedNow}
			onPress={() => onPress(table)}
			accessibilityState={{ disabled: isOccupiedNow }}
			style={({ pressed }) => [
				styles.tableCard,
				{ backgroundColor: theme.backgroundElement },
				isOccupiedNow && styles.tableCardDisabled,
				pressed && !isOccupiedNow && { opacity: 0.85 },
			]}
		>
			<View style={styles.tableHeader}>
				<Text
					style={[
						styles.tableTitle,
						{ color: isOccupiedNow ? theme.mutedForeground : theme.text },
					]}
				>
					Tafel {table.table_number}
				</Text>
				<Text style={[styles.tableFloor, { color: theme.textSecondary }]}>
					{isOccupiedNow ? "Bezet" : formatFloorLabel(table.floor)}
				</Text>
			</View>

			<View style={styles.tableBadges}>
				{table.has_power ? (
					<View
						style={[
							styles.miniBadge,
							{ backgroundColor: theme.backgroundSelected },
						]}
					>
						<Ionicons name="flash-outline" size={12} color={theme.primary} />
						<Text style={[styles.miniBadgeText, { color: theme.primary }]}>
							Stroom
						</Text>
					</View>
				) : null}
				{table.is_quiet_zone ? (
					<View
						style={[
							styles.miniBadge,
							{ backgroundColor: theme.backgroundSelected },
						]}
					>
						<Ionicons
							name="volume-mute-outline"
							size={12}
							color={theme.primary}
						/>
						<Text style={[styles.miniBadgeText, { color: theme.primary }]}>
							Stilte
						</Text>
					</View>
				) : null}
			</View>
		</Pressable>
	);
}

function FloorsAndTablesSection({
	tables,
	occupiedTableIds,
	loading,
	theme,
	onSelectTable,
}: {
	tables: StudyTable[];
	occupiedTableIds: Set<string>;
	loading: boolean;
	theme: Theme;
	onSelectTable: (table: StudyTable) => void;
}) {
	const [selectedFloor, setSelectedFloor] = useState<number | "all">("all");

	const floors = useMemo(() => {
		const set = new Set<number>();
		for (const t of tables) set.add(t.floor);
		return Array.from(set).sort((a, b) => a - b);
	}, [tables]);

	useEffect(() => {
		if (
			selectedFloor !== "all" &&
			floors.length > 0 &&
			!floors.includes(selectedFloor)
		) {
			setSelectedFloor("all");
		}
	}, [floors, selectedFloor]);

	const filteredTables = useMemo(() => {
		if (selectedFloor === "all") return tables;
		return tables.filter((t) => t.floor === selectedFloor);
	}, [tables, selectedFloor]);

	if (loading && tables.length === 0) {
		return (
			<View style={styles.tablesLoading}>
				<ActivityIndicator size="small" color={theme.primary} />
			</View>
		);
	}

	if (tables.length === 0) {
		return (
			<Text style={[styles.emptyTablesText, { color: theme.textSecondary }]}>
				Nog geen tafels geconfigureerd voor deze locatie.
			</Text>
		);
	}

	return (
		<View style={styles.floorsBlock}>
			<ScrollView
				horizontal
				showsHorizontalScrollIndicator={false}
				contentContainerStyle={styles.floorChipsRow}
			>
				<Pressable
					onPress={() => setSelectedFloor("all")}
					style={[
						styles.floorChip,
						{
							backgroundColor:
								selectedFloor === "all"
									? theme.primary
									: theme.backgroundElement,
						},
					]}
				>
					<Text
						style={[
							styles.floorChipText,
							{
								color: selectedFloor === "all" ? "#fff" : theme.text,
							},
						]}
					>
						Alle
					</Text>
				</Pressable>

				{floors.map((floor) => {
					const active = selectedFloor === floor;
					return (
						<Pressable
							key={floor}
							onPress={() => setSelectedFloor(floor)}
							style={[
								styles.floorChip,
								{
									backgroundColor: active
										? theme.primary
										: theme.backgroundElement,
								},
							]}
						>
							<Text
								style={[
									styles.floorChipText,
									{ color: active ? "#fff" : theme.text },
								]}
							>
								{formatFloorLabel(floor)}
							</Text>
						</Pressable>
					);
				})}
			</ScrollView>

			<View style={styles.tablesGrid}>
				{filteredTables.map((table) => (
					<TableCard
						key={table.id}
						table={table}
						isOccupiedNow={occupiedTableIds.has(table.id)}
						theme={theme}
						onPress={onSelectTable}
					/>
				))}
			</View>
		</View>
	);
}

export default function StudySpotDetailScreen() {
	const router = useRouter();
	const { id } = useLocalSearchParams<{ id: string }>();
	const insets = useSafeAreaInsets();
	const theme = useTheme();

	const cached = getSelectedSpot() as StudySpot | null;
	const initialSpot = cached && cached.id === id ? cached : null;

	const [spot, setSpot] = useState<StudySpot | null>(initialSpot);
	const spotRef = useRef<StudySpot | null>(initialSpot);
	spotRef.current = spot;

	const [tables, setTables] = useState<StudyTable[]>([]);
	const [loadingTables, setLoadingTables] = useState(false);

	const [occupancyRows, setOccupancyRows] = useState<OccupancyRow[]>([]);
	const [nowTick, setNowTick] = useState(() => Date.now());

	const [loading, setLoading] = useState(!initialSpot);
	const [refreshing, setRefreshing] = useState(false);
	const [errorMsg, setErrorMsg] = useState<string | null>(null);

	const [userId, setUserId] = useState<string | null>(null);
	const [isFavorite, setIsFavorite] = useState(false);
	const [togglingFavorite, setTogglingFavorite] = useState(false);

	const [reservations, setReservations] = useState<ReservationRow[]>([]);
	const [loadingReservations, setLoadingReservations] = useState(false);
	const [cancellingId, setCancellingId] = useState<string | null>(null);

	const heartScale = useRef(new Animated.Value(1)).current;
	const scrollY = useRef(new Animated.Value(0)).current;
	const hapticFiredRef = useRef(false);

	useEffect(() => {
		const timer = setInterval(() => setNowTick(Date.now()), 30_000);
		return () => clearInterval(timer);
	}, []);

	const animateHeart = useCallback(
		(favorited: boolean) => {
			heartScale.stopAnimation();
			Animated.sequence([
				Animated.spring(heartScale, {
					toValue: favorited ? 1.32 : 0.8,
					speed: 45,
					bounciness: 12,
					useNativeDriver: true,
				}),
				Animated.spring(heartScale, {
					toValue: 1,
					friction: 4,
					tension: 180,
					useNativeDriver: true,
				}),
			]).start();
		},
		[heartScale],
	);

	useEffect(() => {
		let active = true;
		void supabase.auth.getUser().then(({ data }) => {
			if (active) setUserId(data.user?.id ?? null);
		});
		const { data: authListener } = supabase.auth.onAuthStateChange(
			(_event, session) => {
				if (active) setUserId(session?.user?.id ?? null);
			},
		);
		return () => {
			active = false;
			authListener.subscription.unsubscribe();
		};
	}, []);

	useEffect(() => {
		if (!userId || !id) {
			setIsFavorite(false);
			return;
		}
		let active = true;
		void isStudySpotFavorite(userId, id)
			.then((fav) => {
				if (active) setIsFavorite(fav);
			})
			.catch(() => {});
		return () => {
			active = false;
		};
	}, [userId, id]);

	const fetchSpot = useCallback(
		async ({
			isInitial = false,
			isCancelled,
		}: {
			isInitial?: boolean;
			isCancelled?: () => boolean;
		} = {}) => {
			if (!id) return;
			const hasCachedForId = spotRef.current?.id === id;
			if (isInitial && !hasCachedForId) setLoading(true);

			const { data, error } = await supabase
				.from("study_spots")
				.select(
					"id, name, building, floor_or_area, address, city, description, image_url, has_wifi, has_coffee, has_water, has_relax_room, opening_hours, total_seats, latitude, longitude",
				)
				.eq("id", id)
				.single();

			if (isCancelled?.()) return;
			if (error) {
				if (!hasCachedForId && !spotRef.current) setErrorMsg(error.message);
				setLoading(false);
				return;
			}
			setSpot(data as StudySpot);
			setErrorMsg(null);
			setLoading(false);
		},
		[id],
	);

	const fetchTables = useCallback(async () => {
		if (!id) {
			setTables([]);
			return;
		}
		setLoadingTables(true);
		const { data, error } = await supabase
			.from("study_tables")
			.select(
				"id, study_spot_id, floor, table_number, has_power, is_quiet_zone, is_active",
			)
			.eq("study_spot_id", id)
			.eq("is_active", true)
			.order("floor", { ascending: true })
			.order("table_number", { ascending: true });
		setLoadingTables(false);
		if (!error && data) {
			setTables(data as StudyTable[]);
		}
	}, [id]);

	const fetchOccupancy = useCallback(async () => {
		if (!id) {
			setOccupancyRows([]);
			return;
		}
		const todayIso = getDateIsoInTimezone(0, RESERVATION_TIMEZONE);
		const { data, error } = await supabase.rpc(
			"get_study_spot_table_occupancy",
			{
				p_study_spot_id: id,
				p_date: todayIso,
				p_timezone: RESERVATION_TIMEZONE,
			},
		);
		if (!error && data) {
			setOccupancyRows(data as OccupancyRow[]);
		}
	}, [id]);

	const fetchReservations = useCallback(async () => {
		if (!id || !userId) {
			setReservations([]);
			return;
		}
		setLoadingReservations(true);
		const { data, error } = await supabase
			.from("study_spot_reservations")
			.select(
				"id, study_spot_id, study_table_id, user_id, starts_at, ends_at, status, created_at, cancelled_at",
			)
			.eq("study_spot_id", id)
			.eq("user_id", userId)
			.order("starts_at", { ascending: true });
		setLoadingReservations(false);
		if (!error && data) setReservations(data as ReservationRow[]);
	}, [id, userId]);

	useEffect(() => {
		if (!id) return;
		let active = true;
		void fetchSpot({ isInitial: true, isCancelled: () => !active });
		void fetchTables();
		void fetchOccupancy();
		return () => {
			active = false;
		};
	}, [id, fetchSpot, fetchTables, fetchOccupancy]);

	useEffect(() => {
		void fetchReservations();
	}, [fetchReservations]);

	useFocusEffect(
		useCallback(() => {
			if (!id) return;
			void fetchTables();
			void fetchOccupancy();
			void fetchReservations();
		}, [id, fetchOccupancy, fetchReservations, fetchTables]),
	);

	const occupiedTableIds = useMemo(() => {
		const set = new Set<string>();
		for (const row of occupancyRows) {
			const startMs = new Date(row.starts_at).getTime();
			const endMs = new Date(row.ends_at).getTime();
			if (startMs <= nowTick && nowTick < endMs) {
				set.add(row.table_id);
			}
		}
		return set;
	}, [occupancyRows, nowTick]);

	const hasAnyPower = useMemo(
		() => tables.some((t) => Boolean(t.has_power)),
		[tables],
	);

	const hasAnyQuietZone = useMemo(
		() => tables.some((t) => Boolean(t.is_quiet_zone)),
		[tables],
	);

	const handleRefresh = useCallback(async () => {
		if (!id) return;
		setRefreshing(true);
		try {
			await Promise.all([
				fetchSpot(),
				fetchTables(),
				fetchOccupancy(),
				fetchReservations(),
			]);
		} finally {
			setRefreshing(false);
			hapticFiredRef.current = false;
		}
	}, [id, fetchSpot, fetchTables, fetchOccupancy, fetchReservations]);

	const handleScroll = useMemo(
		() =>
			Animated.event([{ nativeEvent: { contentOffset: { y: scrollY } } }], {
				useNativeDriver: true,
				listener: (event: {
					nativeEvent: { contentOffset: { y: number } };
				}) => {
					const offsetY = event.nativeEvent.contentOffset.y;
					if (
						offsetY <= -PULL_RANGE &&
						!hapticFiredRef.current &&
						!refreshing
					) {
						hapticFiredRef.current = true;
						void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(
							() => undefined,
						);
					} else if (offsetY > -20) {
						hapticFiredRef.current = false;
					}
				},
			}),
		[refreshing, scrollY],
	);

	const handleToggleFavorite = useCallback(async () => {
		if (!id || togglingFavorite) return;
		if (!userId) {
			Alert.alert(
				"Inloggen vereist",
				"Log in om studieplekken als favoriet op te slaan.",
			);
			return;
		}
		const nextValue = !isFavorite;
		setIsFavorite(nextValue);
		animateHeart(nextValue);
		setTogglingFavorite(true);
		try {
			await setStudySpotFavorite(userId, id, nextValue);
		} catch {
			setIsFavorite(!nextValue);
			animateHeart(!nextValue);
			Alert.alert("Opslaan mislukt", "Kon favorietenstatus niet bijwerken.");
		} finally {
			setTogglingFavorite(false);
		}
	}, [animateHeart, id, isFavorite, togglingFavorite, userId]);

	const handleCancelReservation = useCallback(
		(reservation: ReservationRow) => {
			Alert.alert(
				"Reservering annuleren",
				`Wil je ${formatReservationRange(reservation.starts_at, reservation.ends_at)} annuleren?`,
				[
					{ text: "Behouden", style: "cancel" },
					{
						text: "Annuleren",
						style: "destructive",
						onPress: async () => {
							setCancellingId(reservation.id);
							try {
								const { error } = await supabase.rpc(
									"cancel_study_spot_reservation",
									{ p_reservation_id: reservation.id },
								);
								if (error) {
									Alert.alert("Annuleren mislukt", error.message);
									return;
								}
								await cancelReservationNotifications(reservation.id).catch(
									() => {},
								);
								await Promise.all([fetchReservations(), fetchOccupancy()]);
							} finally {
								setCancellingId(null);
							}
						},
					},
				],
			);
		},
		[fetchOccupancy, fetchReservations],
	);

	const openBookingModal = useCallback(
		(tableId?: string | null) => {
			if (!userId) {
				Alert.alert("Inloggen vereist", "Log in om een tafel te reserveren.");
				return;
			}
			if (!id || !spot) return;
			router.push({
				pathname: "/study-spot/modal",
				params: {
					spotId: id,
					spotName: spot.name,
					...(tableId ? { tableId } : {}),
					...(spot.opening_hours
						? { openingHoursJson: JSON.stringify(spot.opening_hours) }
						: {}),
				},
			});
		},
		[id, router, spot, userId],
	);

	const handleSelectTable = useCallback(
		(table: StudyTable) => {
			if (occupiedTableIds.has(table.id)) return;
			openBookingModal(table.id);
		},
		[occupiedTableIds, openBookingModal],
	);

	const confirmedReservations = useMemo(
		() => reservations.filter((r) => r.status === "confirmed"),
		[reservations],
	);

	const sortedFloors = useMemo(() => {
		const s = new Set(tables.map((t) => t.floor));
		return Array.from(s).sort((a, b) => a - b);
	}, [tables]);

	const floorsSummary = useMemo(
		() => formatFloorsSummary(sortedFloors),
		[sortedFloors],
	);

	return (
		<View style={[styles.screen, { backgroundColor: theme.background }]}>
			<Stack.Screen
				options={{
					headerShown: true,
					headerTransparent: true,
					headerShadowVisible: false,
					headerTitle: "",
					title: "",
					headerBackground: () => null,
					headerLeft: ({ canGoBack }) => (
						<Pressable
							onPress={() => {
								if (canGoBack || router.canGoBack()) {
									router.back();
								} else {
									router.replace("/");
								}
							}}
							hitSlop={10}
							accessibilityRole="button"
							accessibilityLabel="Terug"
							style={({ pressed }) => [
								styles.headerButton,
								pressed && { opacity: 0.7 },
							]}
						>
							<Ionicons
								name={Platform.OS === "ios" ? "chevron-back" : "arrow-back"}
								size={24}
								color={theme.mutedForeground}
							/>
						</Pressable>
					),
					headerRight: () => (
						<Pressable
							onPress={handleToggleFavorite}
							disabled={togglingFavorite}
							accessibilityRole="button"
							hitSlop={10}
							style={({ pressed }) => [
								styles.headerButton,
								pressed && { opacity: 0.7 },
							]}
						>
							<Animated.View style={{ transform: [{ scale: heartScale }] }}>
								<Ionicons
									name={isFavorite ? "heart" : "heart-outline"}
									size={22}
									color={isFavorite ? theme.destructive : theme.mutedForeground}
								/>
							</Animated.View>
						</Pressable>
					),
				}}
			/>

			{loading ? (
				<View style={styles.centered}>
					<ActivityIndicator color={theme.primary} />
				</View>
			) : !spot ? (
				<View style={styles.centered}>
					<Text style={[styles.errorText, { color: theme.textSecondary }]}>
						{errorMsg ?? "Studieplek niet gevonden."}
					</Text>
				</View>
			) : (
				<View style={styles.screen}>
					<SpotHeroBackdrop
						imageUrl={spot.image_url}
						name={spot.name}
						theme={theme}
						scrollY={scrollY}
					/>

					<Animated.ScrollView
						showsVerticalScrollIndicator={false}
						style={styles.scrollOverlay}
						scrollEventThrottle={16}
						onScroll={handleScroll}
						contentContainerStyle={{
							paddingTop: HERO_IMAGE_HEIGHT - 24,
							paddingBottom: Math.max(insets.bottom, 24) + 92,
						}}
						refreshControl={
							<RefreshControl
								refreshing={refreshing}
								onRefresh={handleRefresh}
								progressViewOffset={HERO_IMAGE_HEIGHT + 8}
								tintColor="transparent"
								colors={["transparent"]}
								progressBackgroundColor="transparent"
							/>
						}
					>
						<View style={[styles.sheet, { backgroundColor: theme.background }]}>
							<View style={styles.sheetInner}>
								<View style={styles.hero}>
									<View
										style={[
											styles.heroIcon,
											{ backgroundColor: theme.primary },
										]}
									>
										<Ionicons
											name="library-outline"
											size={24}
											color="#ffffff"
										/>
									</View>
									<View style={styles.heroText}>
										<Text style={[styles.title, { color: theme.text }]}>
											{spot.name}
										</Text>
										<Text
											style={[styles.subtitle, { color: theme.textSecondary }]}
										>
											{spot.building} · {spot.floor_or_area} · {spot.city}
										</Text>
									</View>
								</View>

								<MyReservationsSection
									theme={theme}
									userId={userId}
									reservations={confirmedReservations}
									loading={loadingReservations}
									cancellingId={cancellingId}
									onCancel={handleCancelReservation}
								/>

								<SectionTitle title="Overzicht" theme={theme} />
								<DetailRow
									theme={theme}
									icon="people-outline"
									label="Capaciteit"
									value={`${spot.total_seats} plaatsen${floorsSummary ? ` · ${floorsSummary}` : ""}`}
								/>
								{spot.address ? (
									<DetailRow
										theme={theme}
										icon="location-outline"
										label="Adres"
										value={spot.address}
										onPress={() => openAddressInMaps(spot.address)}
									/>
								) : null}

								{spot.opening_hours ? (
									<>
										<SectionTitle title="Openingstijden" theme={theme} />
										<DetailRow
											theme={theme}
											icon="time-outline"
											label="Weekoverzicht"
											content={
												<WeeklyHoursStrip
													openingHours={spot.opening_hours}
													theme={theme}
												/>
											}
										/>
									</>
								) : null}

								<SectionTitle title="Tafels" theme={theme} />
								<FloorsAndTablesSection
									tables={tables}
									occupiedTableIds={occupiedTableIds}
									loading={loadingTables}
									theme={theme}
									onSelectTable={handleSelectTable}
								/>

								<SectionTitle title="Voorzieningen" theme={theme} />
								<View style={styles.pills}>
									<AmenityPill
										label="Wifi"
										active={spot.has_wifi}
										theme={theme}
									/>
									<AmenityPill
										label="Koffie"
										active={spot.has_coffee}
										theme={theme}
									/>
									<AmenityPill
										label="Water"
										active={spot.has_water}
										theme={theme}
									/>
									<AmenityPill
										label="Ontspanningsruimte"
										active={spot.has_relax_room}
										theme={theme}
									/>
									<AmenityPill
										label="Stroom"
										active={hasAnyPower}
										theme={theme}
									/>
									<AmenityPill
										label="Stiltezone"
										active={hasAnyQuietZone}
										theme={theme}
									/>
								</View>

								{spot.description ? (
									<>
										<SectionTitle title="Beschrijving" theme={theme} />
										<DetailRow
											theme={theme}
											icon="document-text-outline"
											label="Toelichting"
											value={spot.description}
											multiline
										/>
									</>
								) : null}
							</View>
						</View>
					</Animated.ScrollView>
				</View>
			)}

			{!loading && spot ? (
				<View
					pointerEvents="box-none"
					style={[
						styles.floatingBar,
						{ paddingBottom: Math.max(insets.bottom, Spacing.two) },
					]}
				>
					<View style={styles.floatingInner}>
						<Pressable
							onPress={() => openBookingModal(null)}
							style={({ pressed }) => [
								styles.floatingButton,
								{ backgroundColor: theme.primary },
								pressed && { opacity: 0.9, transform: [{ scale: 0.985 }] },
							]}
						>
							<Ionicons name="calendar-outline" size={18} color="#fff" />
							<Text style={styles.floatingText}>Studieplek reserveren</Text>
						</Pressable>
					</View>
				</View>
			) : null}
		</View>
	);
}

const styles = StyleSheet.create({
	screen: { flex: 1 },
	headerButton: {
		paddingHorizontal: 6,
		paddingVertical: 4,
		justifyContent: "center",
		alignItems: "center",
	},
	centered: {
		flex: 1,
		justifyContent: "center",
		alignItems: "center",
		padding: Spacing.four,
	},
	errorText: { fontSize: 15, textAlign: "center" },
	heroBackdrop: {
		position: "absolute",
		top: 0,
		left: 0,
		right: 0,
		width: "100%",
		height: HERO_IMAGE_HEIGHT + 32,
	},
	heroPlaceholder: {
		justifyContent: "center",
		alignItems: "center",
		gap: 8,
		paddingHorizontal: Spacing.four,
	},
	heroPlaceholderText: {
		fontSize: 14,
		textAlign: "center",
	},
	scrollOverlay: {
		flex: 1,
		backgroundColor: "transparent",
	},
	sheet: {
		borderTopLeftRadius: 24,
		borderTopRightRadius: 24,
		paddingTop: Spacing.two,
		minHeight: 600,
	},
	sheetInner: {
		paddingHorizontal: Spacing.two,
		width: "100%",
		maxWidth: MaxContentWidth,
		alignSelf: "center",
	},
	hero: {
		flexDirection: "row",
		alignItems: "center",
		gap: Spacing.three,
		padding: 12,
		marginBottom: Spacing.one,
		borderRadius: Radius.base,
	},
	heroIcon: {
		width: 48,
		height: 48,
		borderRadius: 24,
		justifyContent: "center",
		alignItems: "center",
	},
	heroText: { flex: 1, gap: Spacing.half },
	title: { fontSize: 20, fontWeight: "700", letterSpacing: -0.3 },
	subtitle: { fontSize: 15 },
	sectionTitle: {
		fontSize: 14,
		paddingHorizontal: 12,
		marginTop: Spacing.four,
		marginBottom: Spacing.two,
	},
	row: {
		minHeight: 48,
		paddingHorizontal: 12,
		paddingVertical: 10,
		borderRadius: Radius.base,
		justifyContent: "center",
	},
	rowTop: {
		flexDirection: "row",
		alignItems: "center",
	},
	icon: { width: 24, marginRight: 14, opacity: 0.6 },
	rowLabel: { flex: 1, fontSize: 17, fontWeight: "500" },
	rowValueInline: {
		maxWidth: "45%",
		fontSize: 15,
		marginLeft: Spacing.two,
		marginRight: Spacing.one,
	},
	chevron: { opacity: 0.7 },
	rowBlockContent: {
		marginTop: Spacing.two,
	},
	rowValueBlock: {
		fontSize: 15,
		lineHeight: 22,
		paddingLeft: 38,
		marginTop: 4,
	},
	weekRow: {
		gap: 6,
		paddingRight: 4,
	},
	dayTile: {
		width: 68,
		paddingVertical: 8,
		paddingHorizontal: 6,
		borderRadius: Radius.base,
		alignItems: "center",
		gap: 3,
	},
	dayLabel: {
		fontSize: 13,
		fontWeight: "600",
	},
	dayHours: {
		fontSize: 11,
		lineHeight: 14,
		textAlign: "center",
	},
	pills: {
		flexDirection: "row",
		flexWrap: "wrap",
		gap: Spacing.two,
		paddingHorizontal: 12,
	},
	pill: {
		flexDirection: "row",
		alignItems: "center",
		gap: 6,
		paddingHorizontal: 12,
		paddingVertical: 7,
		borderRadius: 999,
	},
	pillText: { fontSize: 14, fontWeight: "500" },
	floorsBlock: {
		gap: Spacing.two,
		paddingHorizontal: 12,
	},
	floorChipsRow: {
		gap: 8,
		paddingRight: 4,
	},
	floorChip: {
		paddingHorizontal: 12,
		paddingVertical: 7,
		borderRadius: 999,
	},
	floorChipText: {
		fontSize: 13,
		fontWeight: "600",
	},
	tablesGrid: {
		flexDirection: "row",
		flexWrap: "wrap",
		gap: 8,
	},
	tableCard: {
		width: "48.8%",
		minWidth: 148,
		flexGrow: 1,
		padding: 10,
		borderRadius: Radius.base,
		gap: 8,
	},
	tableCardDisabled: {
		opacity: 0.48,
	},
	tableHeader: {
		flexDirection: "row",
		justifyContent: "space-between",
		alignItems: "baseline",
	},
	tableTitle: {
		fontSize: 15,
		fontWeight: "600",
	},
	tableFloor: {
		fontSize: 12,
	},
	tableBadges: {
		flexDirection: "row",
		flexWrap: "wrap",
		gap: 4,
	},
	miniBadge: {
		flexDirection: "row",
		alignItems: "center",
		gap: 3,
		paddingHorizontal: 6,
		paddingVertical: 3,
		borderRadius: 999,
	},
	miniBadgeText: {
		fontSize: 11,
		fontWeight: "500",
	},
	tablesLoading: {
		paddingVertical: 12,
		alignItems: "center",
	},
	emptyTablesText: {
		paddingHorizontal: 12,
		fontSize: 14,
	},
	floatingBar: {
		position: "absolute",
		left: 0,
		right: 0,
		bottom: 0,
		paddingHorizontal: 20,
	},
	floatingInner: {
		width: "100%",
		maxWidth: MaxContentWidth,
		alignSelf: "center",
	},
	floatingButton: {
		width: "100%",
		height: 52,
		borderRadius: 999,
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "center",
		gap: 8,
		paddingHorizontal: 20,
		shadowColor: "#000000",
		shadowOffset: { width: 0, height: 6 },
		shadowOpacity: 0.16,
		shadowRadius: 12,
		elevation: 6,
	},
	floatingText: { color: "#fff", fontSize: 15, fontWeight: "600" },
});
