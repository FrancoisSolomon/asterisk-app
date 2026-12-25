import { useMemo } from "react";
import {
	ActivityIndicator,
	Pressable,
	StyleSheet,
	Text,
	View,
} from "react-native";

import { useTheme } from "@/components/settings-ui";
import { Radius, Spacing } from "@/constants/theme";
import { formatReservationRange } from "@/lib/reservation-time";
import type { ReservationRow } from "@/types/reservations";

type Theme = ReturnType<typeof useTheme>;

export function MyReservationsSection({
	theme,
	userId,
	reservations,
	loading,
	cancellingId,
	onCancel,
}: {
	theme: Theme;
	userId: string | null;
	reservations: ReservationRow[];
	loading: boolean;
	cancellingId: string | null;
	onCancel: (reservation: ReservationRow) => void;
}) {
	const upcomingReservations = useMemo(() => {
		const nowMs = Date.now();
		return reservations.filter((res) => {
			const endMs = Date.parse(res.ends_at);
			return Number.isFinite(endMs) && endMs > nowMs;
		});
	}, [reservations]);

	return (
		<>
			<Text style={[styles.sectionTitle, { color: theme.textSecondary }]}>
				Mijn reserveringen
			</Text>
			{!userId ? (
				<Text style={[styles.emptyHint, { color: theme.textSecondary }]}>
					Log in om je reserveringen te bekijken.
				</Text>
			) : loading ? (
				<ActivityIndicator color={theme.primary} style={styles.inlineLoader} />
			) : upcomingReservations.length === 0 ? (
				<Text style={[styles.emptyHint, { color: theme.textSecondary }]}>
					Je hebt nog geen reserveringen voor deze plek.
				</Text>
			) : (
				<View style={styles.reservationsList}>
					{upcomingReservations.map((res) => (
						<View
							key={res.id}
							style={[
								styles.reservationCard,
								{
									backgroundColor: theme.backgroundElement,
									borderColor: theme.border ?? "transparent",
								},
							]}
						>
							<View style={styles.reservationMeta}>
								<Text style={[styles.reservationTime, { color: theme.text }]}>
									{formatReservationRange(res.starts_at, res.ends_at)}
								</Text>
								<Text
									style={[styles.reservationStatus, { color: theme.primary }]}
								>
									Bevestigd
								</Text>
							</View>
							<Pressable
								onPress={() => onCancel(res)}
								disabled={cancellingId === res.id}
								style={({ pressed }) => [
									styles.cancelButton,
									pressed && { opacity: 0.7 },
								]}
							>
								{cancellingId === res.id ? (
									<ActivityIndicator size="small" color={theme.destructive} />
								) : (
									<Text
										style={[
											styles.cancelButtonText,
											{ color: theme.destructive },
										]}
									>
										Annuleren
									</Text>
								)}
							</Pressable>
						</View>
					))}
				</View>
			)}
		</>
	);
}

const styles = StyleSheet.create({
	sectionTitle: {
		fontSize: 14,
		paddingHorizontal: 12,
		marginTop: Spacing.four,
		marginBottom: Spacing.two,
	},
	emptyHint: { fontSize: 14, paddingHorizontal: 12 },
	inlineLoader: { marginVertical: Spacing.two },
	reservationsList: { gap: 8, paddingHorizontal: 12 },
	reservationCard: {
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "space-between",
		padding: 12,
		borderRadius: Radius.base,
		borderWidth: StyleSheet.hairlineWidth,
	},
	reservationMeta: { gap: 2, flex: 1 },
	reservationTime: { fontSize: 14, fontWeight: "600" },
	reservationStatus: { fontSize: 12, fontWeight: "500" },
	cancelButton: { paddingHorizontal: 10, paddingVertical: 6 },
	cancelButtonText: { fontSize: 14, fontWeight: "600" },
});
