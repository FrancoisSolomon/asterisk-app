import { Platform } from "react-native";
import * as Notifications from "expo-notifications";

export const CURRENT_RESERVATIONS_ROUTE = "/profile/reservations/current";

const CHANNEL_ID = "study-spot-reservations";

export type ScheduleReservationArgs = {
	reservationId: string;
	spotName: string;
	startsAt: string;
	endsAt: string;
};

let handlerConfigured = false;

export function configureReservationNotificationHandler(): void {
	if (handlerConfigured) return;
	handlerConfigured = true;

	Notifications.setNotificationHandler({
		handleNotification: async () => ({
			shouldShowBanner: true,
			shouldShowList: true,
			shouldPlaySound: true,
			shouldSetBadge: false,
		}),
	});
}

export async function ensureNotificationPermissions(): Promise<boolean> {
	configureReservationNotificationHandler();

	if (Platform.OS === "android") {
		await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
			name: "Studieplek reservaties",
			importance: Notifications.AndroidImportance.HIGH,
			vibrationPattern: [0, 250, 250, 250],
		});
	}

	const existing = await Notifications.getPermissionsAsync();
	if (
		existing.granted ||
		existing.ios?.status === Notifications.IosAuthorizationStatus.PROVISIONAL
	) {
		return true;
	}

	const requested = await Notifications.requestPermissionsAsync();
	return (
		requested.granted ||
		requested.ios?.status === Notifications.IosAuthorizationStatus.PROVISIONAL
	);
}

async function scheduleSingle(
	triggerDate: Date,
	title: string,
	body: string,
	reservationId: string,
	kind: "start_30m" | "start_15m" | "end_15m",
): Promise<string | null> {
	if (triggerDate.getTime() <= Date.now()) {
		return null;
	}

	return Notifications.scheduleNotificationAsync({
		content: {
			title,
			body,
			sound: true,
			data: {
				url: CURRENT_RESERVATIONS_ROUTE,
				reservationId,
				kind,
			},
		},
		trigger: {
			type: Notifications.SchedulableTriggerInputTypes.DATE,
			date: triggerDate,
			...(Platform.OS === "android" ? { channelId: CHANNEL_ID } : {}),
		},
	});
}

export async function cancelReservationNotifications(
	reservationId: string,
): Promise<void> {
	const scheduled = await Notifications.getAllScheduledNotificationsAsync();
	const matching = scheduled.filter(
		(item) => item.content.data?.reservationId === reservationId,
	);

	await Promise.all(
		matching.map((item) =>
			Notifications.cancelScheduledNotificationAsync(item.identifier),
		),
	);
}

export async function scheduleReservationNotifications({
	reservationId,
	spotName,
	startsAt,
	endsAt,
}: ScheduleReservationArgs): Promise<void> {
	const granted = await ensureNotificationPermissions();
	if (!granted) return;

	await cancelReservationNotifications(reservationId);

	const startMs = new Date(startsAt).getTime();
	const endMs = new Date(endsAt).getTime();
	if (Number.isNaN(startMs) || Number.isNaN(endMs)) return;

	const start30 = new Date(startMs - 30 * 60_000);
	const start15 = new Date(startMs - 15 * 60_000);
	const end15 = new Date(endMs - 15 * 60_000);

	await Promise.all([
		scheduleSingle(
			start30,
			"Reservatie start over 30 min",
			`Je plek bij ${spotName} start over 30 minuten.`,
			reservationId,
			"start_30m",
		),
		scheduleSingle(
			start15,
			"Reservatie start over 15 min",
			`Je plek bij ${spotName} start over 15 minuten.`,
			reservationId,
			"start_15m",
		),
		scheduleSingle(
			end15,
			"Bijna einde reservatie",
			`Je moet over 15 minuten weggaan bij ${spotName}.`,
			reservationId,
			"end_15m",
		),
	]);
}
