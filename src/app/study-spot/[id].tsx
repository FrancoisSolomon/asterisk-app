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
import { Stack, useLocalSearchParams } from "expo-router";
import {
	SafeAreaView,
	useSafeAreaInsets,
} from "react-native-safe-area-context";

import { useTheme } from "@/components/settings-ui";
import { BookingModal } from "@/components/reservation/booking-modal";
import { MyReservationsSection } from "@/components/reservation/my-reservations-section";
import { MaxContentWidth, Radius, Spacing } from "@/constants/theme";
import {
	isStudySpotFavorite,
	setStudySpotFavorite,
} from "@/lib/favorite-spots";
import { cancelReservationNotifications } from "@/lib/reservation-notifications";
import { formatReservationRange } from "@/lib/reservation-time";
import { getSelectedSpot } from "@/lib/selected-spot-store";
import { supabase } from "@/lib/supabase";
import type { ReservationRow } from "@/types/reservations";
import type { DayKey, OpeningHours, StudySpot } from "@/types/study-spot";

type IconName = ComponentProps<typeof Ionicons>["name"];
type Theme = ReturnType<typeof useTheme>;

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

export default function StudySpotDetailScreen() {
	const { id } = useLocalSearchParams<{ id: string }>();
	const insets = useSafeAreaInsets();
	const theme = useTheme();

	const cached = getSelectedSpot();
	const initialSpot = cached && cached.id === id ? cached : null;

	const [spot, setSpot] = useState<StudySpot | null>(initialSpot);
	const spotRef = useRef<StudySpot | null>(initialSpot);
	spotRef.current = spot;

	const [loading, setLoading] = useState(!initialSpot);
	const [refreshing, setRefreshing] = useState(false);
	const [errorMsg, setErrorMsg] = useState<string | null>(null);

	const [userId, setUserId] = useState<string | null>(null);
	const [isFavorite, setIsFavorite] = useState(false);
	const [togglingFavorite, setTogglingFavorite] = useState(false);

	const [reservations, setReservations] = useState<ReservationRow[]>([]);
	const [loadingReservations, setLoadingReservations] = useState(false);
	const [cancellingId, setCancellingId] = useState<string | null>(null);
	const [bookingOpen, setBookingOpen] = useState(false);
	const [refreshToken, setRefreshToken] = useState(0);

	const heartScale = useRef(new Animated.Value(1)).current;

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
					"id, name, building, floor_or_area, address, city, description, has_power, has_wifi, has_coffee, is_quiet_zone, opening_hours, total_seats, latitude, longitude",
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

	const fetchReservations = useCallback(async () => {
		if (!id || !userId) {
			setReservations([]);
			return;
		}
		setLoadingReservations(true);
		const { data, error } = await supabase
			.from("study_spot_reservations")
			.select(
				"id, study_spot_id, user_id, starts_at, ends_at, status, created_at, cancelled_at",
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
		return () => {
			active = false;
		};
	}, [id, fetchSpot]);

	useEffect(() => {
		void fetchReservations();
	}, [fetchReservations]);

	const handleRefresh = useCallback(async () => {
		if (!id) return;
		void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(
			() => undefined,
		);
		setRefreshing(true);
		try {
			await Promise.all([fetchSpot(), fetchReservations()]);
		} finally {
			setRefreshing(false);
		}
	}, [id, fetchSpot, fetchReservations]);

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
								await fetchReservations();
								setRefreshToken((n) => n + 1);
							} finally {
								setCancellingId(null);
							}
						},
					},
				],
			);
		},
		[fetchReservations],
	);

	const confirmedReservations = useMemo(
		() => reservations.filter((r) => r.status === "confirmed"),
		[reservations],
	);

	return (
		<View style={[styles.screen, { backgroundColor: theme.background }]}>
			<SafeAreaView style={styles.screen} edges={["left", "right", "bottom"]}>
				<Stack.Screen
					options={{
						headerShown: true,
						headerTransparent: false,
						headerBlurEffect: "systemMaterial",
						headerShadowVisible: false,
						headerStyle: { backgroundColor: theme.background },
						headerTintColor: theme.text,
						headerTitleStyle: { color: theme.text, fontWeight: "600" },
						title: spot?.name ?? "Studieplek",
						headerBackTitle: "Terug",
						headerBackButtonDisplayMode: "minimal",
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
										color={isFavorite ? theme.destructive : theme.text}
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
					<ScrollView
						showsVerticalScrollIndicator={false}
						style={{ backgroundColor: theme.background }}
						contentContainerStyle={[
							styles.container,
							{ paddingBottom: Math.max(insets.bottom, 24) + 92 },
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
					>
						<View style={styles.hero}>
							<View
								style={[styles.heroIcon, { backgroundColor: theme.primary }]}
							>
								<Ionicons name="library-outline" size={24} color="#ffffff" />
							</View>
							<View style={styles.heroText}>
								<Text style={[styles.title, { color: theme.text }]}>
									{spot.name}
								</Text>
								<Text style={[styles.subtitle, { color: theme.textSecondary }]}>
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
							value={`${spot.total_seats} plaatsen`}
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

						<SectionTitle title="Voorzieningen" theme={theme} />
						<View style={styles.pills}>
							<AmenityPill
								label="Stroom"
								active={spot.has_power}
								theme={theme}
							/>
							<AmenityPill label="Wifi" active={spot.has_wifi} theme={theme} />
							<AmenityPill
								label="Koffie"
								active={spot.has_coffee}
								theme={theme}
							/>
							<AmenityPill
								label="Stiltezone"
								active={spot.is_quiet_zone}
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
					</ScrollView>
				)}
			</SafeAreaView>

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
							onPress={() => {
								if (!userId) {
									Alert.alert(
										"Inloggen vereist",
										"Log in om een studieplek te reserveren.",
									);
									return;
								}
								setBookingOpen(true);
							}}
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

			{id && spot ? (
				<BookingModal
					visible={bookingOpen}
					spotId={id}
					spotName={spot.name}
					openingHours={spot.opening_hours}
					refreshToken={refreshToken}
					onClose={() => setBookingOpen(false)}
					onReserved={async () => {
						await fetchReservations();
						setRefreshToken((n) => n + 1);
					}}
				/>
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
	container: {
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
		marginTop: Spacing.two,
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
