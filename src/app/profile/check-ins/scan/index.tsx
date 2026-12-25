import { useCallback, useEffect, useRef, useState } from "react";
import {
	Alert,
	Pressable,
	StyleSheet,
	Text,
	useColorScheme,
	View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { CameraView, useCameraPermissions } from "expo-camera";
import { Stack, useLocalSearchParams, useRouter } from "expo-router";

import { Colors, Fonts, Radius, Spacing } from "@/constants/theme";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/providers/auth-provider";

const CHECKIN_WINDOW_MS = 15 * 60 * 1000;

type SpotSummary = { name: string };
type ReservationCandidate = {
	id: string;
	study_table_id: string;
	starts_at: string;
	ends_at: string;
	status: "confirmed" | "cancelled" | "late";
	late_at: string | null;
	checked_in_at: string | null;
	study_spots: SpotSummary | SpotSummary[] | null;
};

function getSpotName(spots: ReservationCandidate["study_spots"]): string {
	if (!spots) return "Studieplek";
	const spot = Array.isArray(spots) ? spots[0] : spots;
	return spot?.name ?? "Studieplek";
}

function parseCheckinQr(raw: string): { tableId: string; code: string } | null {
	try {
		if (raw.startsWith("{")) {
			const parsed = JSON.parse(raw) as { tableId?: string; code?: string };
			if (parsed.tableId && parsed.code) {
				return { tableId: parsed.tableId, code: parsed.code };
			}
		}
		const url = new URL(raw);
		const tableId = url.searchParams.get("tableId");
		const code = url.searchParams.get("code");
		if (tableId && code) return { tableId, code };
	} catch {
		return null;
	}
	return null;
}

export default function CheckInScanScreen() {
	const router = useRouter();
	const scheme = useColorScheme() === "dark" ? "dark" : "light";
	const theme = Colors[scheme];

	const { session } = useAuth();
	const userId = session?.user?.id;
	const { reservationId } = useLocalSearchParams<{ reservationId?: string }>();

	const [permission, requestPermission] = useCameraPermissions();
	const [scanLocked, setScanLocked] = useState(false);
	const [submitting, setSubmitting] = useState(false);
	const [checkedInSpotName, setCheckedInSpotName] = useState<string | null>(
		null,
	);

	const scanHandledRef = useRef(false);
	const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

	useEffect(() => {
		return () => {
			if (timeoutRef.current) clearTimeout(timeoutRef.current);
		};
	}, []);

	const resetScanAttempt = useCallback(() => {
		scanHandledRef.current = false;
		setScanLocked(false);
	}, []);

	const showSingleAlert = useCallback(
		(title: string, message: string) => {
			Alert.alert(title, message, [{ text: "OK", onPress: resetScanAttempt }]);
		},
		[resetScanAttempt],
	);

	const transparentHeaderOptions = {
		title: "",
		headerTitle: "",
		headerTransparent: true,
		headerShadowVisible: false,
		headerStyle: { backgroundColor: "transparent" },
		headerLeft: () => (
			<Pressable
				onPress={() => router.back()}
				hitSlop={12}
				accessibilityLabel="Terug"
				style={styles.backButton}
			>
				<Ionicons name="chevron-back" size={24} color="#fff" />
			</Pressable>
		),
	} as const;

	if (!permission) return null;

	if (!permission.granted) {
		return (
			<View style={[styles.center, { backgroundColor: theme.background }]}>
				<Stack.Screen
					options={{
						...transparentHeaderOptions,
						headerLeft: () => (
							<Pressable
								onPress={() => router.back()}
								hitSlop={12}
								accessibilityLabel="Terug"
								style={styles.backButton}
							>
								<Ionicons name="chevron-back" size={24} color={theme.text} />
							</Pressable>
						),
					}}
				/>
				<Text style={[styles.text, { color: theme.text }]}>
					Camera-toegang is nodig om de QR-code te scannen.
				</Text>
				<Pressable
					style={[styles.btn, { backgroundColor: theme.primary }]}
					onPress={() => void requestPermission()}
				>
					<Text style={[styles.btnText, { color: theme.primaryForeground }]}>
						Toegang geven
					</Text>
				</Pressable>
			</View>
		);
	}

	const handleBarcodeScanned = async ({ data }: { data: string }) => {
		if (scanHandledRef.current || submitting || checkedInSpotName || !userId) {
			return;
		}
		scanHandledRef.current = true;
		setScanLocked(true);
		setSubmitting(true);

		try {
			const payload = parseCheckinQr(data);
			if (!payload) {
				showSingleAlert(
					"Ongeldige QR-code",
					"Dit is geen geldige tafel-QR-code.",
				);
				return;
			}

			const nowIso = new Date().toISOString();
			let query = supabase
				.from("study_spot_reservations")
				.select(
					`
					id,
					study_table_id,
					starts_at,
					ends_at,
					status,
					late_at,
					checked_in_at,
					study_spots:study_spot_id (name)
				`,
				)
				.eq("user_id", userId)
				.eq("status", "confirmed")
				.is("late_at", null)
				.gte("ends_at", nowIso);

			if (reservationId) {
				query = query.eq("id", reservationId);
			} else {
				query = query.eq("study_table_id", payload.tableId);
			}

			const { data: rows, error: fetchError } = await query;
			if (fetchError) {
				showSingleAlert("Fout bij ophalen", fetchError.message);
				return;
			}

			const candidates = (rows ?? []) as ReservationCandidate[];
			const nowMs = Date.now();
			const target =
				candidates.find((r) => {
					if (r.checked_in_at || r.late_at || r.status === "late") {
						return false;
					}
					const startMs = new Date(r.starts_at).getTime();
					const deadlineMs = Math.min(
						startMs + CHECKIN_WINDOW_MS,
						new Date(r.ends_at).getTime(),
					);
					return nowMs >= startMs && nowMs <= deadlineMs;
				}) ?? candidates[0];

			if (!target) {
				showSingleAlert(
					"Geen actieve reservatie",
					"Je hebt geen actieve reservatie gevonden voor deze tafel.",
				);
				return;
			}

			if (target.late_at || target.status === "late") {
				showSingleAlert(
					"Te laat",
					"De check-inperiode van 15 minuten na starttijd is verstreken.",
				);
				return;
			}

			const { error } = await supabase.rpc("check_in_study_spot_reservation", {
				p_reservation_id: target.id,
				p_table_id: payload.tableId,
				p_qr_code: payload.code,
			});

			if (error) {
				showSingleAlert("Inchecken mislukt", error.message);
				return;
			}

			setCheckedInSpotName(getSpotName(target.study_spots));
			timeoutRef.current = setTimeout(() => {
				router.back();
			}, 1600);
		} finally {
			setSubmitting(false);
		}
	};

	if (checkedInSpotName) {
		return (
			<View style={[styles.splash, { backgroundColor: theme.background }]}>
				<Stack.Screen options={transparentHeaderOptions} />
				<View
					style={[
						styles.iconCircle,
						{
							backgroundColor: theme.accent,
							borderColor: theme.primary,
						},
					]}
				>
					<Ionicons name="checkmark" size={52} color={theme.primary} />
				</View>
				<Text style={[styles.splashTitle, { color: theme.text }]}>
					Ingecheckt!
				</Text>
				<Text style={[styles.splashSubtitle, { color: theme.textSecondary }]}>
					{checkedInSpotName} is bevestigd. Je wordt teruggebracht…
				</Text>
			</View>
		);
	}

	return (
		<View style={styles.container}>
			<Stack.Screen options={transparentHeaderOptions} />
			<CameraView
				style={StyleSheet.absoluteFill}
				facing="back"
				barcodeScannerSettings={{ barcodeTypes: ["qr"] }}
				onBarcodeScanned={scanLocked ? undefined : handleBarcodeScanned}
			/>

			<View pointerEvents="none" style={styles.reticleWrap}>
				<View
					style={[
						styles.reticle,
						{
							borderColor: theme.primaryForeground,
							backgroundColor: "rgba(255, 255, 255, 0.03)",
						},
					]}
				/>
			</View>
		</View>
	);
}

const styles = StyleSheet.create({
	container: { flex: 1, backgroundColor: "#000" },
	backButton: {
		padding: Spacing.one,
	},
	center: {
		flex: 1,
		alignItems: "center",
		justifyContent: "center",
		padding: Spacing.four,
		gap: Spacing.two + Spacing.one,
	},
	text: {
		textAlign: "center",
		fontSize: 15,
		fontFamily: Fonts?.sans,
	},
	btn: {
		paddingHorizontal: Spacing.three,
		paddingVertical: Spacing.two + Spacing.half,
		borderRadius: Radius.base,
	},
	btnText: {
		fontWeight: "600",
		fontFamily: Fonts?.sans,
	},
	reticleWrap: {
		position: "absolute",
		top: 0,
		right: 0,
		bottom: 0,
		left: 0,
		alignItems: "center",
		justifyContent: "center",
	},
	reticle: {
		width: 236,
		height: 236,
		borderRadius: Radius.base * 2.8,
		borderWidth: 2,
	},
	splash: {
		flex: 1,
		alignItems: "center",
		justifyContent: "center",
		padding: Spacing.four + Spacing.two,
		gap: Spacing.three,
	},
	iconCircle: {
		width: 96,
		height: 96,
		borderRadius: 48,
		borderWidth: 2,
		alignItems: "center",
		justifyContent: "center",
		marginBottom: Spacing.one + Spacing.half,
	},
	splashTitle: {
		fontSize: 28,
		fontWeight: "700",
		fontFamily: Fonts?.sans,
	},
	splashSubtitle: {
		fontSize: 15,
		textAlign: "center",
		maxWidth: 280,
		fontFamily: Fonts?.sans,
	},
});
