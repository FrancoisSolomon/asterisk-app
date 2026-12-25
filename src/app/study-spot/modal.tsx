import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
	ActivityIndicator,
	Alert,
	Pressable,
	ScrollView,
	StyleSheet,
	Text,
	View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import {
	SafeAreaView,
	useSafeAreaInsets,
} from "react-native-safe-area-context";

import { useTheme } from "@/components/settings-ui";
import { Radius } from "@/constants/theme";
import { scheduleReservationNotifications } from "@/lib/reservation-notifications";
import {
	buildTimeOptions,
	formatCalendarChip,
	formatTimeShort,
	getDateIsoInTimezone,
	getDayHoursForDate,
	getMinBookableDateAndMinutes,
	RESERVATION_TIMEZONE,
	timeToMinutes,
} from "@/lib/reservation-time";
import { getSelectedSpot } from "@/lib/selected-spot-store";
import { supabase } from "@/lib/supabase";
import type { FreeTableWindow, ReservationRow } from "@/types/reservations";
import type { OpeningHours, StudyTable } from "@/types/study-spot";

const EFFECTIVE_TIMEZONE = RESERVATION_TIMEZONE
const MIN_RESERVATION_MS = 15 * 60 * 1000;
const MIN_DURATION_MINUTES = 15;

type SlotKey = string;

type BusySlotRow = {
	table_id: string;
	starts_at: string;
	ends_at: string;
	status?: "confirmed" | "checked_in" | "cancelled" | "late";
};

function toSlotKey(tableId: string, startsAt: string, endsAt: string): SlotKey {
	return `${tableId}__${startsAt}__${endsAt}`;
}

function formatFloorLabel(floor: number): string {
	return floor === 0 ? "Gelijkvloers" : `Verdiep ${floor}`;
}

function rangesOverlap(
	aStartMs: number,
	aEndMs: number,
	bStartMs: number,
	bEndMs: number,
): boolean {
	return aStartMs < bEndMs && bStartMs < aEndMs;
}

function timeToIsoInTz(dateIso: string, hhmm: string, tz: string): string {
	const [y, m, d] = dateIso.split("-").map(Number);
	const [hh, mm] = hhmm.split(":").map(Number);

	if (tz === "UTC") {
		return new Date(
			Date.UTC(y ?? 2026, (m ?? 1) - 1, d ?? 1, hh ?? 0, mm ?? 0, 0),
		).toISOString();
	}

	const utcGuess = new Date(
		Date.UTC(y ?? 2026, (m ?? 1) - 1, d ?? 1, hh ?? 0, mm ?? 0, 0),
	);
	const parts = new Intl.DateTimeFormat("en-CA", {
		timeZone: tz,
		year: "numeric",
		month: "2-digit",
		day: "2-digit",
		hour: "2-digit",
		minute: "2-digit",
		second: "2-digit",
		hour12: false,
	}).formatToParts(utcGuess);

	const get = (t: string) =>
		Number(parts.find((p) => p.type === t)?.value ?? 0);
	const tzAsUtc = Date.UTC(
		get("year"),
		get("month") - 1,
		get("day"),
		get("hour"),
		get("minute"),
		get("second"),
	);
	const offsetMs = tzAsUtc - utcGuess.getTime();
	return new Date(utcGuess.getTime() - offsetMs).toISOString();
}

function formatReservationError(message: string): string {
	if (message.includes("study_spot_reservations_no_user_overlap")) {
		return "Je hebt al een bevestigde of ingecheckte reservering die overlapt met dit tijdvenster.";
	}
	if (message.includes("study_spot_reservations_no_table_overlap")) {
		return "Deze tafel is in dit tijdvenster al gereserveerd of ingecheckt.";
	}
	if (
		message.includes("study_spot_reservations_min_15m_check") ||
		message.includes("study_spot_reservations_min_30m_check")
	) {
		return "Een reservering moet minimaal 15 minuten duren.";
	}
	if (
		message.includes("study_spot_reservations_15m_step_duration_check") ||
		message.includes("study_spot_reservations_30m_step_duration_check")
	) {
		return "De gekozen duur moet een veelvoud van 15 minuten zijn.";
	}
	return message;
}

export default function StudySpotBookingModalScreen() {
	const router = useRouter();
	const insets = useSafeAreaInsets();
	const theme = useTheme();
	const requestSeqRef = useRef(0);

	const params = useLocalSearchParams<{
		spotId?: string;
		spotName?: string;
		tableId?: string;
		openingHoursJson?: string;
	}>();

	const cachedSpot = getSelectedSpot();
	const spotId = params.spotId ?? cachedSpot?.id ?? "";
	const spotName = params.spotName ?? cachedSpot?.name ?? "Studieplek";
	const initialTableId = params.tableId ?? null;

	const openingHours = useMemo<OpeningHours | null | undefined>(() => {
		if (params.openingHoursJson) {
			try {
				return JSON.parse(params.openingHoursJson) as OpeningHours;
			} catch {
				// fallback naar store
			}
		}
		return cachedSpot?.id === spotId ? cachedSpot.opening_hours : null;
	}, [cachedSpot, params.openingHoursJson, spotId]);

	const [nowTick, setNowTick] = useState(() => Date.now());
	const [tables, setTables] = useState<StudyTable[]>([]);
	const [tableWindows, setTableWindows] = useState<FreeTableWindow[]>([]);
	const [busyRows, setBusyRows] = useState<BusySlotRow[]>([]);

	useEffect(() => {
		const timer = setInterval(() => setNowTick(Date.now()), 30_000);
		return () => clearInterval(timer);
	}, []);

	useEffect(() => {
		if (!spotId) return;
		let active = true;
		void supabase
			.from("study_tables")
			.select(
				"id, study_spot_id, floor, table_number, has_power, is_quiet_zone, is_active",
			)
			.eq("study_spot_id", spotId)
			.eq("is_active", true)
			.order("floor", { ascending: true })
			.order("table_number", { ascending: true })
			.then(({ data }) => {
				if (active && data) setTables(data as StudyTable[]);
			});
		return () => {
			active = false;
		};
	}, [spotId]);

	const floors = useMemo(() => {
		const set = new Set<number>();
		for (const t of tables) set.add(t.floor);
		for (const w of tableWindows) {
			if (w.floor !== null && w.floor !== undefined) set.add(w.floor);
		}
		return Array.from(set).sort((a, b) => a - b);
	}, [tables, tableWindows]);

	const initialFloor = useMemo<number | null>(() => {
		if (initialTableId) {
			const match = tables.find((t) => t.id === initialTableId);
			if (match) return match.floor;
		}
		return floors[0] ?? null;
	}, [tables, floors, initialTableId]);

	const [dayOffset, setDayOffset] = useState(0);
	const [fromTime, setFromTime] = useState<string | null>(null);
	const [toTime, setToTime] = useState<string | null>(null);
	const [floorFilter, setFloorFilter] = useState<number | null>(initialFloor);
	const [selectedTableId, setSelectedTableId] = useState<string | null>(
		initialTableId,
	);
	const [requirePower, setRequirePower] = useState(false);
	const [requireQuiet, setRequireQuiet] = useState(false);
	const [loadingWindows, setLoadingWindows] = useState(false);
	const [selectedKeys, setSelectedKeys] = useState<SlotKey[]>([]);
	const [submitting, setSubmitting] = useState(false);

	useEffect(() => {
		if (initialFloor !== null && floorFilter === null) {
			setFloorFilter(initialFloor);
		}
	}, [initialFloor, floorFilter]);

	useEffect(() => {
		if (floors.length === 0) return;
		if (floorFilter === null || !floors.includes(floorFilter)) {
			setFloorFilter(floors[0]);
		}
	}, [floors, floorFilter]);

	const selectedDateIso = useMemo(
		() => getDateIsoInTimezone(dayOffset, EFFECTIVE_TIMEZONE),
		[dayOffset],
	);

	const dayHours = useMemo(
		() => getDayHoursForDate(openingHours, selectedDateIso),
		[openingHours, selectedDateIso],
	);

	const minBookable = useMemo(
		() => getMinBookableDateAndMinutes(new Date(nowTick), EFFECTIVE_TIMEZONE),
		[nowTick],
	);

	const isBeforeTodayInTz = selectedDateIso < minBookable.dateIso;
	const isSameDayAsMin = selectedDateIso === minBookable.dateIso;

	const timeOptions = useMemo(
		() => buildTimeOptions(dayHours.open, dayHours.close, 15),
		[dayHours.open, dayHours.close],
	);

	const visibleStartOptions = useMemo(() => {
		if (isBeforeTodayInTz) return [];
		const candidates = timeOptions.slice(0, -1);
		if (!isSameDayAsMin) return candidates;
		return candidates.filter((t) => timeToMinutes(t) >= minBookable.minutes);
	}, [isBeforeTodayInTz, isSameDayAsMin, minBookable.minutes, timeOptions]);

	const visibleEndOptions = useMemo(() => {
		if (isBeforeTodayInTz) return [];
		const candidates = timeOptions.slice(1);
		const fromMins = fromTime ? timeToMinutes(fromTime) : null;
		return candidates.filter((t) => {
			const mins = timeToMinutes(t);
			if (isSameDayAsMin && mins <= minBookable.minutes) return false;
			if (fromMins !== null && mins < fromMins + MIN_DURATION_MINUTES)
				return false;
			return true;
		});
	}, [
		fromTime,
		isBeforeTodayInTz,
		isSameDayAsMin,
		minBookable.minutes,
		timeOptions,
	]);

	useEffect(() => {
		if (
			dayHours.closed ||
			!dayHours.open ||
			!dayHours.close ||
			visibleStartOptions.length === 0
		) {
			setFromTime(null);
			setToTime(null);
			setTableWindows([]);
			setBusyRows([]);
			setSelectedKeys([]);
			return;
		}

		const firstValidFrom = visibleStartOptions[0];
		const nextFrom =
			fromTime && visibleStartOptions.includes(fromTime)
				? fromTime
				: firstValidFrom;

		if (nextFrom !== fromTime) {
			setFromTime(nextFrom);
			setSelectedKeys([]);
		}

		const validEndsForFrom = timeOptions
			.slice(1)
			.filter(
				(t) =>
					timeToMinutes(t) >= timeToMinutes(nextFrom) + MIN_DURATION_MINUTES,
			);
		if (validEndsForFrom.length === 0) {
			setToTime(null);
			return;
		}
		if (!toTime || !validEndsForFrom.includes(toTime)) {
			setToTime(dayHours.close);
		}
	}, [
		dayHours.closed,
		dayHours.close,
		dayHours.open,
		fromTime,
		timeOptions,
		toTime,
		visibleStartOptions,
	]);

	const fetchOccupancyAndWindows = useCallback(async () => {
		if (!spotId) return;
		if (
			dayHours.closed ||
			!dayHours.open ||
			!dayHours.close ||
			!fromTime ||
			!toTime
		) {
			setTableWindows([]);
			setBusyRows([]);
			return;
		}

		const seq = ++requestSeqRef.current;
		setLoadingWindows(true);

		const [occRes, freeRes] = await Promise.all([
			supabase.rpc("get_study_spot_table_occupancy", {
				p_study_spot_id: spotId,
				p_date: selectedDateIso,
				p_timezone: EFFECTIVE_TIMEZONE,
			}),
			supabase.rpc("get_study_spot_free_table_windows", {
				p_study_spot_id: spotId,
				p_date: selectedDateIso,
				p_requested_start_time: fromTime,
				p_requested_end_time: toTime,
				p_timezone: EFFECTIVE_TIMEZONE,
				p_floor: floorFilter,
				p_require_power: requirePower,
				p_require_quiet: requireQuiet,
			}),
		]);

		if (seq !== requestSeqRef.current) return;
		setLoadingWindows(false);

		if (occRes.error) {
			Alert.alert("Bezetting laden mislukt", occRes.error.message);
			setBusyRows([]);
		} else {
			const activeBusy = ((occRes.data ?? []) as BusySlotRow[]).filter(
				(b) => b.status !== "cancelled" && b.status !== "late",
			);
			setBusyRows(activeBusy);
		}

		if (freeRes.error) {
			Alert.alert("Vrije tafels laden mislukt", freeRes.error.message);
			setTableWindows([]);
			return;
		}

		const currentNowMs = Date.now();
		const valid = ((freeRes.data ?? []) as FreeTableWindow[]).filter(
			(r) =>
				!r.is_closed &&
				r.table_id &&
				r.window_start &&
				r.window_end &&
				new Date(r.window_end).getTime() > currentNowMs &&
				new Date(r.window_end).getTime() - new Date(r.window_start).getTime() >=
					MIN_RESERVATION_MS,
		);
		setTableWindows(valid);

		const validKeySet = new Set(
			valid.map((w) => toSlotKey(w.table_id, w.window_start, w.window_end)),
		);
		setSelectedKeys((prev) => prev.filter((k) => validKeySet.has(k)));
	}, [
		dayHours.closed,
		dayHours.close,
		dayHours.open,
		floorFilter,
		fromTime,
		requirePower,
		requireQuiet,
		selectedDateIso,
		spotId,
		toTime,
	]);

	useEffect(() => {
		void fetchOccupancyAndWindows();
	}, [fetchOccupancyAndWindows]);

	const reqStartMs = useMemo(() => {
		if (!fromTime) return null;
		return new Date(
			timeToIsoInTz(selectedDateIso, fromTime, EFFECTIVE_TIMEZONE),
		).getTime();
	}, [fromTime, selectedDateIso]);

	const reqEndMs = useMemo(() => {
		if (!toTime) return null;
		return new Date(
			timeToIsoInTz(selectedDateIso, toTime, EFFECTIVE_TIMEZONE),
		).getTime();
	}, [toTime, selectedDateIso]);

	const tableItems = useMemo(() => {
		if (floorFilter === null) return [];

		const freeMap = new Map<
			string,
			{
				tableId: string;
				floor: number;
				tableNumber: number;
				hasPower: boolean;
				isQuietZone: boolean;
				windows: { startsAt: string; endsAt: string }[];
			}
		>();

		for (const row of tableWindows) {
			if (new Date(row.window_end).getTime() <= nowTick) continue;
			const existing = freeMap.get(row.table_id);
			const win = { startsAt: row.window_start, endsAt: row.window_end };
			if (existing) {
				existing.windows.push(win);
			} else {
				freeMap.set(row.table_id, {
					tableId: row.table_id,
					floor: row.floor,
					tableNumber: row.table_number,
					hasPower: row.has_power,
					isQuietZone: row.is_quiet_zone,
					windows: [win],
				});
			}
		}

		const candidates = tables.filter(
			(t) =>
				t.is_active &&
				t.floor === floorFilter &&
				(!requirePower || t.has_power) &&
				(!requireQuiet || t.is_quiet_zone),
		);

		return candidates
			.map((t) => {
				const free = freeMap.get(t.id);
				const tableBusy = busyRows.filter(
					(b) =>
						b.table_id === t.id &&
						b.status !== "cancelled" &&
						b.status !== "late" &&
						new Date(b.ends_at).getTime() > nowTick,
				);
				const overlapsRequestedRange =
					reqStartMs !== null && reqEndMs !== null
						? tableBusy.some((b) =>
								rangesOverlap(
									reqStartMs,
									reqEndMs,
									new Date(b.starts_at).getTime(),
									new Date(b.ends_at).getTime(),
								),
							)
						: false;

				const isFullyReservedInRange =
					!free || (free.windows.length === 0 && overlapsRequestedRange);

				return {
					tableId: t.id,
					floor: t.floor,
					tableNumber: t.table_number,
					hasPower: t.has_power,
					isQuietZone: t.is_quiet_zone,
					isReserved: isFullyReservedInRange,
					windows: free?.windows ?? [],
					busyWindows: tableBusy,
				};
			})
			.sort((a, b) => a.tableNumber - b.tableNumber);
	}, [
		busyRows,
		floorFilter,
		nowTick,
		reqEndMs,
		reqStartMs,
		requirePower,
		requireQuiet,
		tableWindows,
		tables,
	]);

	const selectedTable = useMemo(() => {
		if (!selectedTableId) return null;
		return tableItems.find((t) => t.tableId === selectedTableId) ?? null;
	}, [tableItems, selectedTableId]);

	const selectedTableWindowOptions = useMemo(() => {
		if (!selectedTable) return [];
		const seen = new Set<string>();
		const list: { startsAt: string; endsAt: string; reserved: boolean }[] = [];

		for (const w of selectedTable.windows) {
			const startMs = new Date(w.startsAt).getTime();
			const endMs = new Date(w.endsAt).getTime();
			if (endMs <= nowTick || endMs - startMs < MIN_RESERVATION_MS) continue;
			const k = `free-${w.startsAt}-${w.endsAt}`;
			if (!seen.has(k)) {
				seen.add(k);
				list.push({ startsAt: w.startsAt, endsAt: w.endsAt, reserved: false });
			}
		}

		if (reqStartMs !== null && reqEndMs !== null) {
			for (const b of selectedTable.busyWindows) {
				const bStart = new Date(b.starts_at).getTime();
				const bEnd = new Date(b.ends_at).getTime();
				if (bEnd <= nowTick) continue;
				if (rangesOverlap(reqStartMs, reqEndMs, bStart, bEnd)) {
					const k = `busy-${b.starts_at}-${b.ends_at}`;
					if (!seen.has(k)) {
						seen.add(k);
						list.push({
							startsAt: b.starts_at,
							endsAt: b.ends_at,
							reserved: true,
						});
					}
				}
			}
		}

		return list.sort(
			(a, b) => new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime(),
		);
	}, [nowTick, reqEndMs, reqStartMs, selectedTable]);

	const toggleSlot = useCallback(
		(tableId: string, startsAt: string, endsAt: string) => {
			const key = toSlotKey(tableId, startsAt, endsAt);
			setSelectedKeys((prev) =>
				prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key],
			);
		},
		[],
	);

	const selectedSlots = useMemo(() => {
		const keySet = new Set(selectedKeys);
		return tableWindows
			.filter((w) =>
				keySet.has(toSlotKey(w.table_id, w.window_start, w.window_end)),
			)
			.map((w) => ({
				tableId: w.table_id,
				floor: w.floor,
				tableNumber: w.table_number,
				startsAt: w.window_start,
				endsAt: w.window_end,
			}));
	}, [selectedKeys, tableWindows]);

	const handleConfirm = useCallback(async () => {
		if (selectedSlots.length === 0 || submitting || !spotId) return;

		setSubmitting(true);
		const succeeded: typeof selectedSlots = [];
		const failures: string[] = [];

		try {
			for (const slot of selectedSlots) {
				const { data, error } = await supabase.rpc(
					"create_study_spot_table_reservation",
					{
						p_study_spot_id: spotId,
						p_study_table_id: slot.tableId,
						p_starts_at: slot.startsAt,
						p_ends_at: slot.endsAt,
						p_timezone: EFFECTIVE_TIMEZONE,
					},
				);

				if (error) {
					failures.push(
						`Tafel ${slot.tableNumber} (${formatTimeShort(slot.startsAt, EFFECTIVE_TIMEZONE)}–${formatTimeShort(slot.endsAt, EFFECTIVE_TIMEZONE)}): ${formatReservationError(error.message)}`,
					);
				} else {
					const created = data as ReservationRow | null;
					if (created?.id) {
						await scheduleReservationNotifications({
							reservationId: created.id,
							spotName: `${spotName} · Tafel ${slot.tableNumber}`,
							startsAt: created.starts_at,
							endsAt: created.ends_at,
						}).catch(() => {});
					}
					succeeded.push(slot);
				}
			}

			if (failures.length === 0) {
				setSelectedKeys([]);
				router.back();
				const summary = succeeded
					.map(
						(s) =>
							`Tafel ${s.tableNumber} (${formatTimeShort(s.startsAt, EFFECTIVE_TIMEZONE)}–${formatTimeShort(s.endsAt, EFFECTIVE_TIMEZONE)})`,
					)
					.join(", ");
				Alert.alert("Gereserveerd", `Vastgelegd: ${summary}.`);
			} else {
				await fetchOccupancyAndWindows();
				Alert.alert(
					"Gedeeltelijk gelukt",
					`${succeeded.length} vastgelegd, ${failures.length} mislukt:\n${failures.join("\n")}`,
				);
			}
		} finally {
			setSubmitting(false);
		}
	}, [
		fetchOccupancyAndWindows,
		router,
		selectedSlots,
		spotId,
		spotName,
		submitting,
	]);

	return (
		<View style={[styles.screen, { backgroundColor: theme.background }]}>
			<Stack.Screen
				options={{
					presentation: "modal",
					title: "Tafel reserveren",
					headerRight: () => (
						<Pressable onPress={() => router.back()} hitSlop={10}>
							<Ionicons name="close" size={24} color={theme.text} />
						</Pressable>
					),
				}}
			/>

			<SafeAreaView style={styles.screen} edges={["top", "left", "right"]}>
				<View style={styles.calendarWrap}>
					<ScrollView
						horizontal
						showsHorizontalScrollIndicator={false}
						contentContainerStyle={styles.calendarStrip}
					>
						{[0, 1, 2, 3, 4, 5, 6].map((offset) => {
							const iso = getDateIsoInTimezone(offset, EFFECTIVE_TIMEZONE);
							const active = offset === dayOffset;
							const { top, bottom } = formatCalendarChip(iso, offset);
							return (
								<Pressable
									key={iso}
									onPress={() => {
										setDayOffset(offset);
										setSelectedKeys([]);
									}}
									style={[
										styles.calDay,
										{
											backgroundColor: active
												? theme.primary
												: theme.backgroundElement,
										},
									]}
								>
									<Text
										numberOfLines={1}
										style={[
											styles.calTop,
											{ color: active ? "#fff" : theme.text },
										]}
									>
										{top}
									</Text>
									<Text
										numberOfLines={1}
										style={[
											styles.calBottom,
											{ color: active ? "#fff" : theme.textSecondary },
										]}
									>
										{bottom}
									</Text>
								</Pressable>
							);
						})}
					</ScrollView>
				</View>

				{dayHours.closed ||
				!dayHours.open ||
				!dayHours.close ||
				!fromTime ||
				!toTime ? (
					<View style={styles.centered}>
						<Text style={[styles.errorText, { color: theme.textSecondary }]}>
							Geen boekbare uren meer op deze dag.
						</Text>
					</View>
				) : (
					<ScrollView
						contentContainerStyle={styles.modalBody}
						showsVerticalScrollIndicator={false}
					>
						<Text style={[styles.hoursMeta, { color: theme.textSecondary }]}>
							Openingstijden: {dayHours.open} – {dayHours.close} (UTC)
						</Text>

						<Text style={[styles.pickerLabel, { color: theme.text }]}>
							Van hoelaat
						</Text>
						<ScrollView
							horizontal
							showsHorizontalScrollIndicator={false}
							contentContainerStyle={styles.timeRow}
						>
							{visibleStartOptions.map((t) => {
								const active = fromTime === t;
								return (
									<Pressable
										key={`from-${t}`}
										onPress={() => {
											setFromTime(t);
											setSelectedKeys([]);
											if (
												!toTime ||
												timeToMinutes(toTime) <
													timeToMinutes(t) + MIN_DURATION_MINUTES
											) {
												const nextEnd =
													timeOptions
														.slice(1)
														.find(
															(end) =>
																timeToMinutes(end) >=
																timeToMinutes(t) + MIN_DURATION_MINUTES,
														) ?? dayHours.close;
												setToTime(nextEnd);
											}
										}}
										style={[
											styles.timeChip,
											{
												backgroundColor: active
													? theme.primary
													: theme.backgroundElement,
											},
										]}
									>
										<Text
											style={[
												styles.timeChipText,
												{ color: active ? "#fff" : theme.textSecondary },
											]}
										>
											{t}
										</Text>
									</Pressable>
								);
							})}
						</ScrollView>

						<Text style={[styles.pickerLabel, { color: theme.text }]}>
							Tot hoelaat
						</Text>
						<ScrollView
							horizontal
							showsHorizontalScrollIndicator={false}
							contentContainerStyle={styles.timeRow}
						>
							{visibleEndOptions.map((t) => {
								const active = toTime === t;
								return (
									<Pressable
										key={`to-${t}`}
										onPress={() => {
											setToTime(t);
											setSelectedKeys([]);
										}}
										style={[
											styles.timeChip,
											{
												backgroundColor: active
													? theme.primary
													: theme.backgroundElement,
											},
										]}
									>
										<Text
											style={[
												styles.timeChipText,
												{ color: active ? "#fff" : theme.textSecondary },
											]}
										>
											{t}
										</Text>
									</Pressable>
								);
							})}
						</ScrollView>

						<Text style={[styles.pickerLabel, { color: theme.text }]}>
							Kies verdiep
						</Text>
						<ScrollView
							horizontal
							showsHorizontalScrollIndicator={false}
							contentContainerStyle={styles.timeRow}
						>
							{floors.map((f) => {
								const active = floorFilter === f;
								return (
									<Pressable
										key={`floor-${f}`}
										onPress={() => {
											setFloorFilter(f);
											setSelectedTableId(null);
											setSelectedKeys([]);
										}}
										style={[
											styles.filterChip,
											{
												backgroundColor: active
													? theme.primary
													: theme.backgroundElement,
											},
										]}
									>
										<Text
											style={[
												styles.filterChipText,
												{ color: active ? "#fff" : theme.text },
											]}
										>
											{formatFloorLabel(f)}
										</Text>
									</Pressable>
								);
							})}
						</ScrollView>

						{loadingWindows ? (
							<ActivityIndicator
								color={theme.primary}
								style={styles.inlineLoader}
							/>
						) : selectedTable ? (
							<>
								<View
									style={[
										styles.selectedTableHeader,
										{ backgroundColor: theme.backgroundElement },
									]}
								>
									<View>
										<Text style={[styles.tableTitle, { color: theme.text }]}>
											Tafel {selectedTable.tableNumber} ·{" "}
											{formatFloorLabel(selectedTable.floor)}
										</Text>
										<Text
											style={[styles.tableMeta, { color: theme.textSecondary }]}
										>
											{selectedTable.hasPower ? "Stroom" : "Geen stroom"}
											{selectedTable.isQuietZone ? " · Stiltezone" : ""}
										</Text>
									</View>
									<Pressable
										onPress={() => setSelectedTableId(null)}
										style={[
											styles.changeTableBtn,
											{ backgroundColor: theme.backgroundSelected },
										]}
									>
										<Text
											style={[styles.changeTableText, { color: theme.primary }]}
										>
											Andere tafel
										</Text>
									</Pressable>
								</View>

								<View style={styles.windowList}>
									{selectedTableWindowOptions.map((w) => {
										if (w.reserved) {
											return (
												<View
													key={`busy-${w.startsAt}-${w.endsAt}`}
													style={[
														styles.windowCard,
														styles.disabledCard,
														{ backgroundColor: theme.backgroundElement },
													]}
												>
													<View style={styles.windowLeft}>
														<Ionicons
															name="lock-closed-outline"
															size={18}
															color={theme.mutedForeground}
														/>
														<Text
															style={[
																styles.windowTime,
																{ color: theme.mutedForeground },
															]}
														>
															{formatTimeShort(w.startsAt, EFFECTIVE_TIMEZONE)}{" "}
															– {formatTimeShort(w.endsAt, EFFECTIVE_TIMEZONE)}
														</Text>
													</View>
													<Text
														style={[
															styles.reservedTag,
															{ color: theme.mutedForeground },
														]}
													>
														Gereserveerd
													</Text>
												</View>
											);
										}

										const key = toSlotKey(
											selectedTable.tableId,
											w.startsAt,
											w.endsAt,
										);
										const isSelected = selectedKeys.includes(key);
										return (
											<Pressable
												key={key}
												onPress={() =>
													toggleSlot(
														selectedTable.tableId,
														w.startsAt,
														w.endsAt,
													)
												}
												style={[
													styles.windowCard,
													{
														backgroundColor: isSelected
															? theme.primary
															: theme.backgroundSelected,
													},
												]}
											>
												<View style={styles.windowLeft}>
													<Ionicons
														name={isSelected ? "checkbox" : "square-outline"}
														size={20}
														color={isSelected ? "#fff" : theme.text}
													/>
													<Text
														style={[
															styles.windowTime,
															{ color: isSelected ? "#fff" : theme.text },
														]}
													>
														{formatTimeShort(w.startsAt, EFFECTIVE_TIMEZONE)} –{" "}
														{formatTimeShort(w.endsAt, EFFECTIVE_TIMEZONE)}
													</Text>
												</View>
											</Pressable>
										);
									})}
								</View>
							</>
						) : (
							<>
								<ScrollView
									horizontal
									showsHorizontalScrollIndicator={false}
									contentContainerStyle={styles.timeRow}
								>
									<Pressable
										onPress={() => {
											setRequirePower((v) => !v);
											setSelectedKeys([]);
										}}
										style={[
											styles.filterChip,
											{
												backgroundColor: requirePower
													? theme.backgroundSelected
													: theme.backgroundElement,
											},
										]}
									>
										<Text
											style={[
												styles.filterChipText,
												{
													color: requirePower
														? theme.primary
														: theme.textSecondary,
												},
											]}
										>
											Stroom
										</Text>
									</Pressable>
									<Pressable
										onPress={() => {
											setRequireQuiet((v) => !v);
											setSelectedKeys([]);
										}}
										style={[
											styles.filterChip,
											{
												backgroundColor: requireQuiet
													? theme.backgroundSelected
													: theme.backgroundElement,
											},
										]}
									>
										<Text
											style={[
												styles.filterChipText,
												{
													color: requireQuiet
														? theme.primary
														: theme.textSecondary,
												},
											]}
										>
											Stilte
										</Text>
									</Pressable>
								</ScrollView>

								<View style={styles.tableList}>
									{tableItems.map((t) => (
										<Pressable
											key={t.tableId}
											disabled={t.isReserved}
											onPress={() => setSelectedTableId(t.tableId)}
											style={[
												styles.tableRow,
												{ backgroundColor: theme.backgroundElement },
												t.isReserved && styles.disabledCard,
											]}
										>
											<View>
												<Text
													style={[
														styles.tableTitle,
														{
															color: t.isReserved
																? theme.mutedForeground
																: theme.text,
														},
													]}
												>
													Tafel {t.tableNumber} · {formatFloorLabel(t.floor)}
												</Text>
												<Text
													style={[
														styles.tableMeta,
														{ color: theme.textSecondary },
													]}
												>
													{t.hasPower ? "Stroom" : "Geen stroom"}
													{t.isQuietZone ? " · Stiltezone" : ""}
												</Text>
											</View>
											{t.isReserved ? (
												<Text
													style={[
														styles.reservedTag,
														{ color: theme.mutedForeground },
													]}
												>
													Gereserveerd
												</Text>
											) : (
												<Ionicons
													name="chevron-forward"
													size={18}
													color={theme.mutedForeground}
												/>
											)}
										</Pressable>
									))}
								</View>
							</>
						)}
					</ScrollView>
				)}

				<View
					style={[
						styles.modalFooter,
						{
							borderTopColor: theme.border ?? "transparent",
							paddingBottom: Math.max(insets.bottom, 16),
						},
					]}
				>
					<Text style={[styles.summaryText, { color: theme.text }]}>
						{selectedSlots.length > 0
							? `Gekozen (${selectedSlots.length}): ${selectedSlots
									.map(
										(s) =>
											`T${s.tableNumber} ${formatTimeShort(s.startsAt, EFFECTIVE_TIMEZONE)}–${formatTimeShort(s.endsAt, EFFECTIVE_TIMEZONE)}`,
									)
									.join(", ")}`
							: selectedTable
								? "Kies een tijdvenster voor deze tafel"
								: "Kies een vrije tafel"}
					</Text>
					<Pressable
						disabled={selectedSlots.length === 0 || submitting}
						onPress={handleConfirm}
						style={[
							styles.primaryButton,
							{
								backgroundColor: theme.primary,
								opacity: selectedSlots.length === 0 || submitting ? 0.5 : 1,
							},
						]}
					>
						{submitting ? (
							<ActivityIndicator color="#fff" />
						) : (
							<Text style={styles.primaryButtonText}>
								{selectedSlots.length > 1
									? `Bevestig ${selectedSlots.length} tafelreserveringen`
									: "Bevestig tafelreservering"}
							</Text>
						)}
					</Pressable>
				</View>
			</SafeAreaView>
		</View>
	);
}

const styles = StyleSheet.create({
	screen: { flex: 1 },
	calendarWrap: { height: 70, justifyContent: "center" },
	calendarStrip: {
		flexDirection: "row",
		alignItems: "center",
		gap: 8,
		paddingHorizontal: 16,
	},
	calDay: {
		minWidth: 74,
		height: 54,
		paddingHorizontal: 10,
		borderRadius: Radius.base,
		justifyContent: "center",
		alignItems: "center",
		gap: 2,
	},
	calTop: { fontSize: 12, fontWeight: "700" },
	calBottom: { fontSize: 12, fontWeight: "500" },
	centered: {
		flex: 1,
		justifyContent: "center",
		alignItems: "center",
		padding: 24,
	},
	errorText: { fontSize: 14, textAlign: "center" },
	modalBody: { paddingHorizontal: 16, paddingBottom: 24, gap: 10 },
	hoursMeta: { fontSize: 13 },
	pickerLabel: { fontSize: 14, fontWeight: "600", marginTop: 4 },
	inlineLoader: { marginVertical: 16 },
	timeRow: { flexDirection: "row", gap: 8, paddingVertical: 2 },
	timeChip: {
		height: 36,
		paddingHorizontal: 12,
		borderRadius: 999,
		justifyContent: "center",
		alignItems: "center",
	},
	timeChipText: { fontSize: 13, fontWeight: "600" },
	filterChip: {
		height: 32,
		paddingHorizontal: 12,
		borderRadius: 999,
		justifyContent: "center",
		alignItems: "center",
	},
	filterChipText: { fontSize: 12, fontWeight: "600" },
	tableList: { gap: 8 },
	tableRow: {
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "space-between",
		paddingHorizontal: 14,
		paddingVertical: 12,
		borderRadius: Radius.base,
	},
	selectedTableHeader: {
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "space-between",
		paddingHorizontal: 14,
		paddingVertical: 12,
		borderRadius: Radius.base,
		marginTop: 4,
	},
	changeTableBtn: {
		paddingHorizontal: 10,
		paddingVertical: 6,
		borderRadius: 999,
	},
	changeTableText: { fontSize: 12, fontWeight: "700" },
	tableTitle: { fontSize: 15, fontWeight: "700" },
	tableMeta: { fontSize: 12, marginTop: 2 },
	disabledCard: { opacity: 0.48 },
	reservedTag: { fontSize: 12, fontWeight: "600" },
	windowList: { gap: 8 },
	windowCard: {
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "space-between",
		paddingHorizontal: 14,
		paddingVertical: 12,
		borderRadius: Radius.base,
	},
	windowLeft: { flexDirection: "row", alignItems: "center", gap: 10 },
	windowTime: { fontSize: 15, fontWeight: "700" },
	modalFooter: {
		padding: 16,
		gap: 10,
		borderTopWidth: StyleSheet.hairlineWidth,
	},
	summaryText: { fontSize: 14, fontWeight: "600", textAlign: "center" },
	primaryButton: {
		height: 46,
		borderRadius: Radius.base,
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "center",
		gap: 8,
		paddingHorizontal: 16,
	},
	primaryButtonText: { color: "#fff", fontSize: 15, fontWeight: "600" },
});
