import { useCallback, useEffect, useMemo, useState } from "react";
import {
	ActivityIndicator,
	Alert,
	Modal,
	Pressable,
	ScrollView,
	StyleSheet,
	Text,
	View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { SafeAreaView } from "react-native-safe-area-context";

import { useTheme } from "@/components/settings-ui";
import { Radius, Spacing } from "@/constants/theme";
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
import { supabase } from "@/lib/supabase";
import type { FreeWindow, ReservationRow } from "@/types/reservations";
import type { OpeningHours } from "@/types/study-spot";

type WindowKey = string;

function toWindowKey(startsAt: string, endsAt: string): WindowKey {
	return `${startsAt}__${endsAt}`;
}

export function BookingModal({
	visible,
	spotId,
	spotName,
	openingHours,
	refreshToken,
	onClose,
	onReserved,
}: {
	visible: boolean;
	spotId: string;
	spotName: string;
	openingHours: OpeningHours | null | undefined;
	refreshToken: number;
	onClose: () => void;
	onReserved: () => Promise<void> | void;
}) {
	const theme = useTheme();

	const [dayOffset, setDayOffset] = useState(0);
	const [fromTime, setFromTime] = useState<string | null>(null);
	const [toTime, setToTime] = useState<string | null>(null);
	const [windows, setWindows] = useState<FreeWindow[]>([]);
	const [loadingWindows, setLoadingWindows] = useState(false);
	const [selectedKeys, setSelectedKeys] = useState<WindowKey[]>([]);
	const [submitting, setSubmitting] = useState(false);

	const selectedDateIso = useMemo(
		() => getDateIsoInTimezone(dayOffset),
		[dayOffset],
	);

	const dayHours = useMemo(
		() => getDayHoursForDate(openingHours, selectedDateIso),
		[openingHours, selectedDateIso],
	);

	const minBookable = useMemo(
		() => getMinBookableDateAndMinutes(new Date(), RESERVATION_TIMEZONE),
		// eslint-disable-next-line react-hooks/exhaustive-deps
		[visible, selectedDateIso, refreshToken],
	);

	const isBeforeTodayInTz = selectedDateIso < minBookable.dateIso;
	const isSameDayAsMin = selectedDateIso === minBookable.dateIso;

	const timeOptions = useMemo(
		() => buildTimeOptions(dayHours.open, dayHours.close, 30),
		[dayHours.open, dayHours.close],
	);

	const isStartDisabled = useCallback(
		(t: string) => {
			if (isBeforeTodayInTz) return true;
			if (isSameDayAsMin && timeToMinutes(t) < minBookable.minutes) return true;
			return false;
		},
		[isBeforeTodayInTz, isSameDayAsMin, minBookable.minutes],
	);

	const isEndDisabled = useCallback(
		(t: string) => {
			if (isBeforeTodayInTz) return true;
			const mins = timeToMinutes(t);
			if (isSameDayAsMin && mins <= minBookable.minutes) return true;
			if (fromTime && mins <= timeToMinutes(fromTime)) return true;
			return false;
		},
		[fromTime, isBeforeTodayInTz, isSameDayAsMin, minBookable.minutes],
	);

	const fetchFreeWindows = useCallback(async () => {
		if (!visible || !spotId) return;
		if (
			dayHours.closed ||
			!dayHours.open ||
			!dayHours.close ||
			!fromTime ||
			!toTime
		) {
			setWindows([]);
			return;
		}

		setLoadingWindows(true);
		const { data, error } = await supabase.rpc("get_study_spot_free_windows", {
			p_study_spot_id: spotId,
			p_date: selectedDateIso,
			p_requested_start_time: fromTime,
			p_requested_end_time: toTime,
			p_timezone: RESERVATION_TIMEZONE,
		});
		setLoadingWindows(false);

		if (error) {
			Alert.alert("Beschikbaarheid laden mislukt", error.message);
			setWindows([]);
			return;
		}

		const nowMs = Date.now();
		const valid = ((data ?? []) as FreeWindow[]).filter(
			(r) =>
				!r.is_closed &&
				r.window_start &&
				r.window_end &&
				new Date(r.window_start).getTime() >= nowMs &&
				new Date(r.window_end).getTime() > nowMs,
		);
		setWindows(valid);

		const validKeySet = new Set(
			valid.map((w) => toWindowKey(w.window_start!, w.window_end!)),
		);
		setSelectedKeys((prev) => prev.filter((k) => validKeySet.has(k)));
	}, [
		dayHours.closed,
		dayHours.close,
		dayHours.open,
		fromTime,
		selectedDateIso,
		spotId,
		toTime,
		visible,
	]);

	useEffect(() => {
		if (!visible) return;
		setDayOffset(0);
	}, [visible]);

	useEffect(() => {
		if (!visible) return;
		if (
			dayHours.closed ||
			!dayHours.open ||
			!dayHours.close ||
			isBeforeTodayInTz
		) {
			setFromTime(null);
			setToTime(null);
			setWindows([]);
			setSelectedKeys([]);
			return;
		}

		const firstValidFrom =
			timeOptions.slice(0, -1).find((t) => !isStartDisabled(t)) ?? null;

		if (
			!firstValidFrom ||
			timeToMinutes(dayHours.close) <= timeToMinutes(firstValidFrom)
		) {
			setFromTime(null);
			setToTime(null);
			setWindows([]);
			setSelectedKeys([]);
			return;
		}

		setFromTime(firstValidFrom);
		setToTime(dayHours.close);
		setSelectedKeys([]);
	}, [
		visible,
		selectedDateIso,
		dayHours.closed,
		dayHours.open,
		dayHours.close,
		isBeforeTodayInTz,
		timeOptions,
		isStartDisabled,
	]);

	useEffect(() => {
		void fetchFreeWindows();
	}, [fetchFreeWindows, refreshToken]);

	const toggleWindow = useCallback((startsAt: string, endsAt: string) => {
		const key = toWindowKey(startsAt, endsAt);
		setSelectedKeys((prev) =>
			prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key],
		);
	}, []);

	const selectedWindows = useMemo(() => {
		const keySet = new Set(selectedKeys);
		return windows
			.filter(
				(w) =>
					w.window_start &&
					w.window_end &&
					keySet.has(toWindowKey(w.window_start, w.window_end)),
			)
			.map((w) => ({
				startsAt: w.window_start!,
				endsAt: w.window_end!,
			}));
	}, [selectedKeys, windows]);

	const handleConfirm = useCallback(async () => {
		if (selectedWindows.length === 0 || submitting) return;

		const nowMs = Date.now();
		if (selectedWindows.some((w) => new Date(w.startsAt).getTime() < nowMs)) {
			Alert.alert(
				"Ongeldig tijdslot",
				"Een of meer geselecteerde vensters liggen in het verleden.",
			);
			await fetchFreeWindows();
			return;
		}

		setSubmitting(true);
		const succeeded: { startsAt: string; endsAt: string }[] = [];
		const failures: string[] = [];

		try {
			for (const win of selectedWindows) {
				const { data, error } = await supabase.rpc(
					"create_study_spot_reservation",
					{
						p_study_spot_id: spotId,
						p_starts_at: win.startsAt,
						p_ends_at: win.endsAt,
						p_timezone: RESERVATION_TIMEZONE,
					},
				);

				if (error) {
					failures.push(
						`${formatTimeShort(win.startsAt)}–${formatTimeShort(win.endsAt)}: ${error.message}`,
					);
				} else {
					const created = data as ReservationRow | null;
					if (created?.id) {
						await scheduleReservationNotifications({
							reservationId: created.id,
							spotName,
							startsAt: created.starts_at,
							endsAt: created.ends_at,
						}).catch(() => {});
					}
					succeeded.push(win);
				}
			}

			if (succeeded.length > 0) {
				await onReserved();
			}

			if (failures.length === 0) {
				onClose();
				const summary = succeeded
					.map(
						(w) =>
							`${formatTimeShort(w.startsAt)}–${formatTimeShort(w.endsAt)}`,
					)
					.join(", ");
				Alert.alert("Gereserveerd", `Vastgelegd: ${summary}.`);
			} else {
				await fetchFreeWindows();
				Alert.alert(
					"Gedeeltelijk gelukt",
					`${succeeded.length} venster(s) vastgelegd, maar ${failures.length} mislukt:\n${failures.join("\n")}`,
				);
			}
		} finally {
			setSubmitting(false);
		}
	}, [
		fetchFreeWindows,
		onClose,
		onReserved,
		selectedWindows,
		spotId,
		spotName,
		submitting,
	]);

	return (
		<Modal
			visible={visible}
			animationType="slide"
			presentationStyle="pageSheet"
			onRequestClose={onClose}
		>
			<SafeAreaView
				style={[styles.modalScreen, { backgroundColor: theme.background }]}
			>
				<View
					style={[
						styles.modalHeader,
						{ borderBottomColor: theme.border ?? "transparent" },
					]}
				>
					<Text style={[styles.modalTitle, { color: theme.text }]}>
						Reserveren · {spotName}
					</Text>
					<Pressable onPress={onClose} hitSlop={10}>
						<Ionicons name="close" size={24} color={theme.text} />
					</Pressable>
				</View>

				<View style={styles.calendarWrap}>
					<ScrollView
						horizontal
						showsHorizontalScrollIndicator={false}
						contentContainerStyle={styles.calendarStrip}
					>
						{[0, 1, 2, 3, 4, 5, 6].map((offset) => {
							const iso = getDateIsoInTimezone(offset);
							const active = offset === dayOffset;
							const { top, bottom } = formatCalendarChip(iso, offset);
							return (
								<Pressable
									key={iso}
									onPress={() => setDayOffset(offset)}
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
							Openingstijden: {dayHours.open} – {dayHours.close}
						</Text>

						<Text style={[styles.pickerLabel, { color: theme.text }]}>
							Van hoelaat
						</Text>
						<ScrollView
							horizontal
							showsHorizontalScrollIndicator={false}
							contentContainerStyle={styles.timeRow}
						>
							{timeOptions.slice(0, -1).map((t) => {
								const disabled = isStartDisabled(t);
								const active = !disabled && fromTime === t;
								return (
									<Pressable
										key={`from-${t}`}
										disabled={disabled}
										onPress={() => {
											setFromTime(t);
											if (toTime && timeToMinutes(toTime) <= timeToMinutes(t)) {
												setToTime(dayHours.close);
											}
										}}
										style={[
											styles.timeChip,
											{
												backgroundColor: active
													? theme.primary
													: theme.backgroundElement,
												opacity: disabled ? 0.35 : 1,
											},
										]}
									>
										<Text
											style={[
												styles.timeChipText,
												{
													color: active ? "#fff" : theme.textSecondary,
												},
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
							{timeOptions.slice(1).map((t) => {
								const disabled = isEndDisabled(t);
								const active = !disabled && toTime === t;
								return (
									<Pressable
										key={`to-${t}`}
										disabled={disabled}
										onPress={() => setToTime(t)}
										style={[
											styles.timeChip,
											{
												backgroundColor: active
													? theme.primary
													: theme.backgroundElement,
												opacity: disabled ? 0.35 : 1,
											},
										]}
									>
										<Text
											style={[
												styles.timeChipText,
												{
													color: active ? "#fff" : theme.textSecondary,
												},
											]}
										>
											{t}
										</Text>
									</Pressable>
								);
							})}
						</ScrollView>

						<Text style={[styles.pickerLabel, { color: theme.text }]}>
							Beschikbare vensters ({fromTime}–{toTime}) · meerdere mogelijk
						</Text>

						{loadingWindows ? (
							<ActivityIndicator
								color={theme.primary}
								style={styles.inlineLoader}
							/>
						) : windows.length === 0 ? (
							<Text style={[styles.emptyHint, { color: theme.textSecondary }]}>
								Geen vrije plaatsen in dit gekozen tijdvak.
							</Text>
						) : (
							<View style={styles.windowList}>
								{windows.map((w) => {
									const startIso = w.window_start!;
									const endIso = w.window_end!;
									const key = toWindowKey(startIso, endIso);
									const isSelected = selectedKeys.includes(key);

									return (
										<Pressable
											key={key}
											onPress={() => toggleWindow(startIso, endIso)}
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
													{formatTimeShort(startIso)} –{" "}
													{formatTimeShort(endIso)}
												</Text>
											</View>
											<Text
												style={[
													styles.windowSeats,
													{ color: isSelected ? "#fff" : theme.textSecondary },
												]}
											>
												{w.min_available_seats}/{w.total_seats} vrij
											</Text>
										</Pressable>
									);
								})}
							</View>
						)}
					</ScrollView>
				)}

				<View
					style={[
						styles.modalFooter,
						{ borderTopColor: theme.border ?? "transparent" },
					]}
				>
					<Text style={[styles.summaryText, { color: theme.text }]}>
						{selectedWindows.length > 0
							? `Gekozen (${selectedWindows.length}): ${selectedWindows
									.map(
										(w) =>
											`${formatTimeShort(w.startsAt)}–${formatTimeShort(w.endsAt)}`,
									)
									.join(", ")}`
							: "Tik op een of meer beschikbare vensters"}
					</Text>
					<Pressable
						disabled={selectedWindows.length === 0 || submitting}
						onPress={handleConfirm}
						style={[
							styles.primaryButton,
							{
								backgroundColor: theme.primary,
								opacity: selectedWindows.length === 0 || submitting ? 0.5 : 1,
							},
						]}
					>
						{submitting ? (
							<ActivityIndicator color="#fff" />
						) : (
							<Text style={styles.primaryButtonText}>
								{selectedWindows.length > 1
									? `Bevestig ${selectedWindows.length} reserveringen`
									: "Bevestig reservering"}
							</Text>
						)}
					</Pressable>
				</View>
			</SafeAreaView>
		</Modal>
	);
}

const styles = StyleSheet.create({
	modalScreen: { flex: 1 },
	modalHeader: {
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "space-between",
		paddingHorizontal: 16,
		paddingVertical: 14,
		borderBottomWidth: StyleSheet.hairlineWidth,
	},
	modalTitle: { fontSize: 17, fontWeight: "600" },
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
	modalBody: { paddingHorizontal: 16, paddingBottom: 24, gap: 10 },
	hoursMeta: { fontSize: 13 },
	pickerLabel: { fontSize: 14, fontWeight: "600", marginTop: 4 },
	timeRow: { flexDirection: "row", gap: 8, paddingVertical: 2 },
	timeChip: {
		height: 36,
		paddingHorizontal: 12,
		borderRadius: 999,
		justifyContent: "center",
		alignItems: "center",
	},
	timeChipText: { fontSize: 13, fontWeight: "600" },
	windowList: { gap: 8 },
	windowCard: {
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "space-between",
		paddingHorizontal: 14,
		paddingVertical: 12,
		borderRadius: Radius.base,
	},
	windowLeft: {
		flexDirection: "row",
		alignItems: "center",
		gap: 10,
	},
	windowTime: { fontSize: 15, fontWeight: "700" },
	windowSeats: { fontSize: 13, fontWeight: "500" },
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
	centered: {
		flex: 1,
		justifyContent: "center",
		alignItems: "center",
		padding: Spacing.four,
	},
	errorText: { fontSize: 15, textAlign: "center" },
	emptyHint: { fontSize: 14 },
	inlineLoader: { marginVertical: Spacing.two },
});
