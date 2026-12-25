import { useCallback, useEffect, useState } from "react";
import {
	ActivityIndicator,
	Alert,
	Pressable,
	RefreshControl,
	ScrollView,
	StyleSheet,
	Text,
	useColorScheme,
	View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Stack, useFocusEffect, useRouter } from "expo-router";

import { Colors, Fonts, Radius, Spacing } from "@/constants/theme";
import { formatReservationRange } from "@/lib/reservation-time";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/providers/auth-provider";

const CHECKIN_WINDOW_MS = 15 * 60 * 1000;

type ReservationStatus = "confirmed" | "checked_in" | "cancelled" | "late";

type SpotSummary = {
	name: string;
	building: string | null;
	city: string | null;
};

type TableSummary = {
	floor: number;
	table_number: number;
};

type ActiveReservation = {
	id: string;
	study_spot_id: string;
	study_table_id: string;
	starts_at: string;
	ends_at: string;
	status: ReservationStatus;
	late_at: string | null;
	checked_in_at: string | null;
	study_spots: SpotSummary | SpotSummary[] | null;
	study_tables: TableSummary | TableSummary[] | null;
};

type CheckinAvailability =
	| { canCheckIn: true; deadlineLabel: string }
	| {
			canCheckIn: false;
			reason: "checked_in" | "late" | "too_early" | "window_expired";
			label: string;
	  };

function getSpot(spots: ActiveReservation["study_spots"]): SpotSummary | null {
	if (!spots) return null;
	return Array.isArray(spots) ? (spots[0] ?? null) : spots;
}

function getTable(
	tables: ActiveReservation["study_tables"],
): TableSummary | null {
	if (!tables) return null;
	return Array.isArray(tables) ? (tables[0] ?? null) : tables;
}

function getCheckinAvailability(
	item: Pick<
		ActiveReservation,
		"starts_at" | "ends_at" | "status" | "late_at" | "checked_in_at"
	>,
	nowMs: number,
): CheckinAvailability {
	if (item.status === "checked_in" || item.checked_in_at !== null) {
		return { canCheckIn: false, reason: "checked_in", label: "Ingecheckt" };
	}

	if (item.status === "late" || item.late_at !== null) {
		return { canCheckIn: false, reason: "late", label: "Te laat" };
	}

	const startMs = new Date(item.starts_at).getTime();
	const endMs = new Date(item.ends_at).getTime();
	const deadlineMs = Math.min(startMs + CHECKIN_WINDOW_MS, endMs);

	if (nowMs < startMs) {
		const startLabel = new Date(startMs).toLocaleTimeString("nl-BE", {
			hour: "2-digit",
			minute: "2-digit",
		});
		return {
			canCheckIn: false,
			reason: "too_early",
			label: `Vanaf ${startLabel}`,
		};
	}

	if (nowMs > deadlineMs) {
		return { canCheckIn: false, reason: "late", label: "Te laat" };
	}

	if (nowMs > endMs) {
		return {
			canCheckIn: false,
			reason: "window_expired",
			label: "Verlopen",
		};
	}

	const deadlineLabel = new Date(deadlineMs).toLocaleTimeString("nl-BE", {
		hour: "2-digit",
		minute: "2-digit",
	});
	return { canCheckIn: true, deadlineLabel };
}

export default function ProfileCheckInsScreen() {
	const router = useRouter();
	const scheme = useColorScheme() === "dark" ? "dark" : "light";
	const theme = Colors[scheme];

	const { session } = useAuth();
	const userId = session?.user?.id;

	const [reservations, setReservations] = useState<ActiveReservation[]>([]);
	const [loading, setLoading] = useState(true);
	const [refreshing, setRefreshing] = useState(false);
	const [nowMs, setNowMs] = useState(() => Date.now());

	useEffect(() => {
		const timer = setInterval(() => setNowMs(Date.now()), 15_000);
		return () => clearInterval(timer);
	}, []);

	const fetchActiveReservations = useCallback(
		async ({ isInitial = false }: { isInitial?: boolean } = {}) => {
			if (!userId) {
				setReservations([]);
				setLoading(false);
				return;
			}
			if (isInitial) setLoading(true);

			const nowIso = new Date().toISOString();
			const { data, error } = await supabase
				.from("study_spot_reservations")
				.select(
					`
					id,
					study_spot_id,
					study_table_id,
					starts_at,
					ends_at,
					status,
					late_at,
					checked_in_at,
					study_spots:study_spot_id (name, building, city),
					study_tables:study_table_id (floor, table_number)
				`,
				)
				.eq("user_id", userId)
				.in("status", ["confirmed", "checked_in", "late"])
				.gte("ends_at", nowIso)
				.order("starts_at", { ascending: true });

			if (error) {
				Alert.alert("Laden mislukt", error.message);
			} else {
				setReservations((data ?? []) as ActiveReservation[]);
			}
			setLoading(false);
		},
		[userId],
	);

	useFocusEffect(
		useCallback(() => {
			setNowMs(Date.now());
			void fetchActiveReservations({ isInitial: true });
		}, [fetchActiveReservations]),
	);

	const handleRefresh = useCallback(async () => {
		setRefreshing(true);
		setNowMs(Date.now());
		try {
			await fetchActiveReservations({ isInitial: false });
		} finally {
			setRefreshing(false);
		}
	}, [fetchActiveReservations]);

	const openScanner = (item?: ActiveReservation) => {
		if (item) {
			const state = getCheckinAvailability(item, Date.now());
			if (!state.canCheckIn) {
				Alert.alert(
					"Inchecken niet mogelijk",
					state.reason === "too_early"
						? "Je kan pas inchecken vanaf de starttijd."
						: state.reason === "late"
							? "De 15 minuten na starttijd zijn voorbij; deze reservatie is te laat."
							: state.reason === "window_expired"
								? "De eindtijd van deze reservatie is verstreken."
								: "Deze reservatie is al ingecheckt.",
				);
				return;
			}
			router.push({
				pathname: "/profile/check-ins/scan",
				params: { reservationId: item.id },
			});
			return;
		}

		router.push("/profile/check-ins/scan");
	};

	return (
		<ScrollView
			style={{ flex: 1, backgroundColor: theme.background }}
			contentContainerStyle={styles.listContainer}
			refreshControl={
				<RefreshControl
					refreshing={refreshing}
					onRefresh={handleRefresh}
					tintColor={theme.primary}
				/>
			}
		>
			<Stack.Screen
				options={{
					title: "Check-ins",
					headerStyle: { backgroundColor: theme.background },
					headerTintColor: theme.text,
					headerShadowVisible: false,
				}}
			/>

			<View style={styles.headerRow}>
				<View style={{ flex: 1 }}>
					<Text style={[styles.heading, { color: theme.text }]}>
						Actieve locaties
					</Text>
					<Text style={[styles.subheading, { color: theme.textSecondary }]}>
						Inchecken kan tot 15 minuten na de starttijd.
					</Text>
				</View>
				<Pressable
					style={[styles.scanAllBtn, { backgroundColor: theme.primary }]}
					onPress={() => openScanner()}
				>
					<Ionicons
						name="qr-code-outline"
						size={18}
						color={theme.primaryForeground}
					/>
					<Text
						style={[styles.scanAllText, { color: theme.primaryForeground }]}
					>
						Scan QR
					</Text>
				</Pressable>
			</View>

			{loading ? (
				<ActivityIndicator color={theme.primary} style={{ marginTop: 32 }} />
			) : reservations.length === 0 ? (
				<View
					style={[
						styles.emptyCard,
						{ backgroundColor: theme.card, borderColor: theme.border },
					]}
				>
					<Ionicons
						name="calendar-outline"
						size={24}
						color={theme.mutedForeground}
					/>
					<Text style={[styles.emptyText, { color: theme.textSecondary }]}>
						Je hebt momenteel geen actieve locaties om in te checken.
					</Text>
				</View>
			) : (
				reservations.map((item) => {
					const spot = getSpot(item.study_spots);
					const table = getTable(item.study_tables);
					const availability = getCheckinAvailability(item, nowMs);
					const isLate =
						!availability.canCheckIn && availability.reason === "late";

					return (
						<View
							key={item.id}
							style={[
								styles.card,
								{
									backgroundColor: isLate
										? `${theme.destructive}12`
										: theme.card,
									borderColor: isLate ? `${theme.destructive}55` : theme.border,
								},
							]}
						>
							<View style={{ flex: 1, gap: Spacing.one }}>
								<Text
									style={[styles.spotName, { color: theme.cardForeground }]}
								>
									{spot?.name ?? "Studieplek"}
								</Text>
								<Text style={[styles.meta, { color: theme.textSecondary }]}>
									{[
										table ? `Tafel #${table.table_number}` : null,
										spot?.building,
										spot?.city,
									]
										.filter(Boolean)
										.join(" · ")}
								</Text>
								<Text style={[styles.time, { color: theme.primary }]}>
									{formatReservationRange(item.starts_at, item.ends_at)}
								</Text>
								{availability.canCheckIn ? (
									<Text
										style={[
											styles.windowHint,
											{ color: theme.accentForeground },
										]}
									>
										Check-in tot {availability.deadlineLabel}
									</Text>
								) : null}
							</View>

							{availability.canCheckIn ? (
								<Pressable
									style={[
										styles.checkinBtn,
										{ backgroundColor: theme.primary },
									]}
									onPress={() => openScanner(item)}
								>
									<Text
										style={[
											styles.checkinBtnText,
											{ color: theme.primaryForeground },
										]}
									>
										Check-in
									</Text>
								</Pressable>
							) : availability.reason === "checked_in" ? (
								<View
									style={[
										styles.checkedBadge,
										{ backgroundColor: theme.accent },
									]}
								>
									<Ionicons
										name="checkmark-circle"
										size={16}
										color={theme.accentForeground}
									/>
									<Text
										style={[
											styles.checkedText,
											{ color: theme.accentForeground },
										]}
									>
										Ingecheckt
									</Text>
								</View>
							) : (
								<View
									style={[
										styles.disabledBadge,
										{
											backgroundColor: isLate
												? `${theme.destructive}20`
												: theme.backgroundElement,
										},
									]}
								>
									<Text
										style={[
											styles.disabledText,
											{
												color: isLate
													? theme.destructive
													: theme.mutedForeground,
											},
										]}
									>
										{availability.label}
									</Text>
								</View>
							)}
						</View>
					);
				})
			)}
		</ScrollView>
	);
}

const styles = StyleSheet.create({
	listContainer: {
		padding: Spacing.three,
		gap: Spacing.two + Spacing.one,
		paddingBottom: Spacing.five,
	},
	headerRow: {
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "space-between",
		gap: Spacing.two + Spacing.one,
		marginBottom: Spacing.one,
	},
	heading: {
		fontSize: 20,
		fontWeight: "700",
		fontFamily: Fonts?.sans,
	},
	subheading: {
		fontSize: 13,
		marginTop: Spacing.half,
		fontFamily: Fonts?.sans,
	},
	scanAllBtn: {
		flexDirection: "row",
		alignItems: "center",
		gap: Spacing.one + Spacing.half,
		paddingHorizontal: Spacing.three,
		paddingVertical: Spacing.two + Spacing.half,
		borderRadius: Radius.base,
	},
	scanAllText: {
		fontWeight: "600",
		fontSize: 14,
		fontFamily: Fonts?.sans,
	},
	emptyCard: {
		flexDirection: "row",
		alignItems: "center",
		gap: Spacing.two + Spacing.one,
		padding: Spacing.three,
		borderRadius: Radius.base,
		borderWidth: 1,
	},
	emptyText: {
		flex: 1,
		fontSize: 14,
		fontFamily: Fonts?.sans,
	},
	card: {
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "space-between",
		gap: Spacing.two + Spacing.one,
		padding: Spacing.three,
		borderRadius: Radius.base,
		borderWidth: 1,
	},
	spotName: {
		fontSize: 16,
		fontWeight: "600",
		fontFamily: Fonts?.sans,
	},
	meta: {
		fontSize: 13,
		fontFamily: Fonts?.sans,
	},
	time: {
		fontSize: 13,
		fontWeight: "600",
		fontFamily: Fonts?.sans,
	},
	windowHint: {
		fontSize: 12,
		fontWeight: "500",
		fontFamily: Fonts?.sans,
	},
	checkinBtn: {
		paddingHorizontal: Spacing.two + Spacing.one,
		paddingVertical: Spacing.two,
		borderRadius: Radius.base - 2,
	},
	checkinBtnText: {
		fontWeight: "600",
		fontSize: 13,
		fontFamily: Fonts?.sans,
	},
	checkedBadge: {
		flexDirection: "row",
		alignItems: "center",
		gap: Spacing.one,
		paddingHorizontal: Spacing.two + Spacing.half,
		paddingVertical: Spacing.one + Spacing.half,
		borderRadius: Radius.base - 2,
	},
	checkedText: {
		fontWeight: "600",
		fontSize: 13,
		fontFamily: Fonts?.sans,
	},
	disabledBadge: {
		paddingHorizontal: Spacing.two + Spacing.half,
		paddingVertical: Spacing.one + Spacing.half,
		borderRadius: Radius.base - 2,
	},
	disabledText: {
		fontWeight: "600",
		fontSize: 12,
		fontFamily: Fonts?.sans,
	},
});
