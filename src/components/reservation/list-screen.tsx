import { useCallback, useEffect, useMemo, useState } from "react";
import {
	ActivityIndicator,
	Alert,
	Pressable,
	StyleSheet,
	Text,
	View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Stack, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import {
	PrimaryButton,
	SettingsScreen,
	useTheme,
} from "@/components/settings-ui";
import { MaxContentWidth, Radius, Spacing } from "@/constants/theme";
import { cancelReservationNotifications } from "@/lib/reservation-notifications";
import { formatReservationRange } from "@/lib/reservation-time";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/providers/auth-provider";

type ReservationMode = "current" | "past" | "cancelled";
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

type ReservationWithSpot = {
	id: string;
	study_spot_id: string;
	study_table_id: string | null;
	starts_at: string;
	ends_at: string;
	status: ReservationStatus;
	cancelled_at: string | null;
	late_at: string | null;
	checked_in_at: string | null;
	study_spots: SpotSummary | SpotSummary[] | null;
	study_tables: TableSummary | TableSummary[] | null;
};

function getSpot(
	studySpots: ReservationWithSpot["study_spots"],
): SpotSummary | null {
	if (!studySpots) return null;
	return Array.isArray(studySpots) ? (studySpots[0] ?? null) : studySpots;
}

function getTable(
	studyTables: ReservationWithSpot["study_tables"],
): TableSummary | null {
	if (!studyTables) return null;
	return Array.isArray(studyTables) ? (studyTables[0] ?? null) : studyTables;
}

function formatFloorLabel(floor: number): string {
	return floor === 0 ? "Gelijkvloers" : `Verdiep ${floor}`;
}

function isReservationLate(r: ReservationWithSpot): boolean {
	return r.status === "late" || r.late_at !== null;
}

function isReservationCheckedIn(r: ReservationWithSpot): boolean {
	return r.status === "checked_in" || r.checked_in_at !== null;
}

function formatCheckedInTime(iso: string | null): string | null {
	if (!iso) return null;
	return new Date(iso).toLocaleTimeString("nl-BE", {
		hour: "2-digit",
		minute: "2-digit",
	});
}

export function ReservationsListScreen({
	mode,
	title,
}: {
	mode: ReservationMode;
	title: string;
}) {
	const router = useRouter();
	const { session } = useAuth();
	const theme = useTheme();
	const insets = useSafeAreaInsets();

	const userId = session?.user?.id;

	const [loading, setLoading] = useState(true);
	const [refreshing, setRefreshing] = useState(false);
	const [items, setItems] = useState<ReservationWithSpot[]>([]);
	const [cancellingId, setCancellingId] = useState<string | null>(null);

	const fetchReservations = useCallback(
		async ({ isInitial = false }: { isInitial?: boolean } = {}) => {
			if (!userId) {
				setItems([]);
				setLoading(false);
				return;
			}
			if (isInitial) setLoading(true);

			let query = supabase
				.from("study_spot_reservations")
				.select(
					"id, study_spot_id, study_table_id, starts_at, ends_at, status, cancelled_at, late_at, checked_in_at, study_spots:study_spot_id (name, building, city), study_tables:study_table_id (floor, table_number)",
				)
				.eq("user_id", userId);

			if (mode === "current") {
				query = query
					.in("status", ["confirmed", "checked_in"])
					.order("starts_at", { ascending: true });
			} else if (mode === "cancelled") {
				query = query
					.eq("status", "cancelled")
					.order("cancelled_at", { ascending: false, nullsFirst: false })
					.order("starts_at", { ascending: false });
			} else {
				query = query
					.in("status", ["confirmed", "checked_in", "late"])
					.order("starts_at", { ascending: false });
			}

			const { data, error } = await query;

			if (error) {
				Alert.alert("Laden mislukt", error.message);
			} else if (data) {
				setItems(data as ReservationWithSpot[]);
			}
			setLoading(false);
		},
		[mode, userId],
	);

	useEffect(() => {
		void fetchReservations({ isInitial: true });
	}, [fetchReservations]);

	const handleRefresh = useCallback(async () => {
		setRefreshing(true);
		try {
			await fetchReservations({ isInitial: false });
		} finally {
			setRefreshing(false);
		}
	}, [fetchReservations]);

	const handleCancel = useCallback(
		(item: ReservationWithSpot) => {
			const spot = getSpot(item.study_spots);
			const table = getTable(item.study_tables);
			const tableLabel = table ? ` · Tafel ${table.table_number}` : "";
			const label = `${spot?.name ?? "Studieplek"}${tableLabel} (${formatReservationRange(item.starts_at, item.ends_at)})`;

			Alert.alert("Reservatie annuleren", `Wil je ${label} annuleren?`, [
				{ text: "Behouden", style: "cancel" },
				{
					text: "Annuleren",
					style: "destructive",
					onPress: async () => {
						setCancellingId(item.id);
						try {
							const { error } = await supabase.rpc(
								"cancel_study_spot_reservation",
								{ p_reservation_id: item.id },
							);
							if (error) {
								Alert.alert("Annuleren mislukt", error.message);
								return;
							}
							await cancelReservationNotifications(item.id).catch(() => {});
							await fetchReservations({ isInitial: false });
						} finally {
							setCancellingId(null);
						}
					},
				},
			]);
		},
		[fetchReservations],
	);

	const filteredItems = useMemo(() => {
		const now = Date.now();
		if (mode === "current") {
			return items.filter(
				(r) =>
					(r.status === "confirmed" || r.status === "checked_in") &&
					!isReservationLate(r) &&
					new Date(r.ends_at).getTime() >= now,
			);
		}
		if (mode === "cancelled") {
			return items.filter((r) => r.status === "cancelled");
		}
		return items.filter(
			(r) =>
				r.status !== "cancelled" &&
				(isReservationLate(r) || new Date(r.ends_at).getTime() < now),
		);
	}, [items, mode]);

	const palette = useMemo(() => {
		if (mode === "current") {
			return {
				accent: theme.primary,
				cardBg: `${theme.primary}12`,
				border: `${theme.primary}55`,
				icon: "calendar-outline" as const,
				emptyMessage: "Je hebt momenteel geen actieve reservaties.",
			};
		}
		if (mode === "cancelled") {
			return {
				accent: theme.destructive,
				cardBg: `${theme.destructive}12`,
				border: `${theme.destructive}55`,
				icon: "close-circle-outline" as const,
				emptyMessage: "Je hebt geen geannuleerde reservaties.",
			};
		}
		return {
			accent: theme.textSecondary,
			cardBg: theme.backgroundElement,
			border: theme.border ?? "transparent",
			icon: "time-outline" as const,
			emptyMessage: "Je hebt nog geen verlopen reservaties.",
		};
	}, [mode, theme]);

	return (
		<View style={{ flex: 1 }}>
			<SettingsScreen refreshing={refreshing} onRefresh={handleRefresh}>
				<Stack.Screen options={{ title, headerRight: undefined }} />

				{loading ? (
					<ActivityIndicator color={theme.primary} style={styles.loader} />
				) : filteredItems.length === 0 ? (
					<View
						style={[
							styles.emptyCard,
							{
								backgroundColor: palette.cardBg,
								borderColor: palette.border,
							},
						]}
					>
						<Ionicons name={palette.icon} size={24} color={palette.accent} />
						<Text style={[styles.emptyText, { color: theme.textSecondary }]}>
							{palette.emptyMessage}
						</Text>
					</View>
				) : (
					<View style={styles.list}>
						{filteredItems.map((item) => {
							const spot = getSpot(item.study_spots);
							const table = getTable(item.study_tables);
							const isLate = isReservationLate(item);
							const isCheckedIn = isReservationCheckedIn(item);
							const checkedInTime = formatCheckedInTime(item.checked_in_at);
							const metaParts = [
								table
									? `Tafel ${table.table_number} · ${formatFloorLabel(table.floor)}`
									: null,
								spot?.building,
								spot?.city,
							].filter(Boolean);

							const cardBackground = isLate
								? `${theme.destructive}12`
								: isCheckedIn
									? `${theme.accent}66`
									: palette.cardBg;
							const cardBorder = isLate
								? `${theme.destructive}55`
								: isCheckedIn
									? `${theme.primary}66`
									: palette.border;
							const accentColor = isLate
								? theme.destructive
								: isCheckedIn
									? theme.accentForeground
									: palette.accent;

							return (
								<View
									key={item.id}
									style={[
										styles.card,
										{
											backgroundColor: cardBackground,
											borderColor: cardBorder,
										},
									]}
								>
									<Pressable
										onPress={() =>
											router.push(`/study-spot/${item.study_spot_id}`)
										}
										style={styles.cardMain}
									>
										<View style={styles.titleRow}>
											<Text
												style={[styles.spotName, { color: theme.text }]}
												numberOfLines={1}
											>
												{spot?.name ?? "Studieplek"}
											</Text>
											{isLate ? (
												<View
													style={[
														styles.badge,
														{ backgroundColor: `${theme.destructive}20` },
													]}
												>
													<Text
														style={[
															styles.badgeText,
															{ color: theme.destructive },
														]}
													>
														Te laat
													</Text>
												</View>
											) : isCheckedIn ? (
												<View
													style={[
														styles.badge,
														styles.checkedBadge,
														{
															backgroundColor: `${theme.primary}1A`,
															borderColor: `${theme.primary}44`,
														},
													]}
												>
													<Ionicons
														name="checkmark-circle"
														size={13}
														color={theme.primary}
													/>
													<Text
														style={[styles.badgeText, { color: theme.primary }]}
													>
														{checkedInTime
															? `Ingecheckt · ${checkedInTime}`
															: "Ingecheckt"}
													</Text>
												</View>
											) : null}
										</View>
										<Text
											style={[styles.meta, { color: theme.textSecondary }]}
											numberOfLines={1}
										>
											{metaParts.join(" · ")}
										</Text>
										<Text style={[styles.time, { color: accentColor }]}>
											{formatReservationRange(item.starts_at, item.ends_at)}
										</Text>
									</Pressable>

									{mode === "current" && !isCheckedIn ? (
										<Pressable
											onPress={() => handleCancel(item)}
											disabled={cancellingId === item.id}
											style={[
												styles.cancelBtn,
												{ borderColor: `${theme.destructive}55` },
											]}
										>
											{cancellingId === item.id ? (
												<ActivityIndicator
													size="small"
													color={theme.destructive}
												/>
											) : (
												<Text
													style={[
														styles.cancelText,
														{ color: theme.destructive },
													]}
												>
													Annuleren
												</Text>
											)}
										</Pressable>
									) : null}
								</View>
							);
						})}
					</View>
				)}

				<View style={{ height: 96 }} />
			</SettingsScreen>

			<View
				pointerEvents="box-none"
				style={[
					styles.floatingBar,
					{ paddingBottom: Math.max(insets.bottom, Spacing.two) },
				]}
			>
				<View style={styles.floatingInner}>
					<PrimaryButton
						title="Studieplek zoeken"
						onPress={() => router.push("/")}
					/>
				</View>
			</View>
		</View>
	);
}

const styles = StyleSheet.create({
	loader: { marginTop: Spacing.four },
	list: { gap: Spacing.two, marginTop: Spacing.two },
	emptyCard: {
		flexDirection: "row",
		alignItems: "center",
		gap: Spacing.two,
		padding: 16,
		borderRadius: Radius.base,
		borderWidth: 1,
		marginTop: Spacing.two,
	},
	emptyText: { flex: 1, fontSize: 15 },
	card: {
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "space-between",
		paddingHorizontal: 14,
		paddingVertical: 12,
		borderRadius: Radius.base,
		borderWidth: 1,
		gap: Spacing.two,
	},
	cardMain: { flex: 1, gap: 2 },
	titleRow: {
		flexDirection: "row",
		alignItems: "center",
		gap: Spacing.one + Spacing.half,
	},
	spotName: { fontSize: 16, fontWeight: "600", flexShrink: 1 },
	badge: {
		paddingHorizontal: 8,
		paddingVertical: 2,
		borderRadius: Radius.base - 2,
	},
	checkedBadge: {
		flexDirection: "row",
		alignItems: "center",
		gap: 4,
		borderWidth: 1,
	},
	badgeText: { fontSize: 11, fontWeight: "600" },
	meta: { fontSize: 13 },
	time: { fontSize: 13, fontWeight: "600", marginTop: 2 },
	cancelBtn: {
		paddingHorizontal: 10,
		paddingVertical: 6,
		borderRadius: Radius.base,
		borderWidth: 1,
	},
	cancelText: { fontSize: 13, fontWeight: "600" },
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
		shadowColor: "#000000",
		shadowOffset: { width: 0, height: 6 },
		shadowOpacity: 0.16,
		shadowRadius: 12,
		elevation: 6,
	},
});
