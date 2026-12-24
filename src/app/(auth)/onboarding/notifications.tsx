import { Ionicons } from "@expo/vector-icons";
import * as Notifications from "expo-notifications";
import { router } from "expo-router";
import { useCallback, useState } from "react";
import {
	ActivityIndicator,
	Alert,
	Linking,
	Platform,
	Pressable,
	ScrollView,
	StyleSheet,
	Switch,
	Text,
	useColorScheme,
	View,
} from "react-native";
import {
	SafeAreaView,
	useSafeAreaInsets,
} from "react-native-safe-area-context";

import { Colors, MaxContentWidth, Radius, Spacing } from "@/constants/theme";
import { supabase } from "@/lib/supabase";

export default function OnboardingNotifications() {
	const insets = useSafeAreaInsets();
	const isDark = useColorScheme() === "dark";
	const theme = isDark ? Colors.dark : Colors.light;

	const [notifyPush, setNotifyPush] = useState(false);
	const [notifyEmail, setNotifyEmail] = useState(false);
	const [notifyAnnouncements, setNotifyAnnouncements] = useState(false);
	const [requestingPermission, setRequestingPermission] = useState(false);
	const [saving, setSaving] = useState(false);
	const [error, setError] = useState("");

	const ensureDevicePermission = useCallback(async (): Promise<boolean> => {
		if (Platform.OS === "web") return true;

		setRequestingPermission(true);
		try {
			if (Platform.OS === "android") {
				await Notifications.setNotificationChannelAsync("default", {
					name: "Standaard",
					importance: Notifications.AndroidImportance.DEFAULT,
				}).catch(() => {});
			}

			const current = await Notifications.getPermissionsAsync();
			if (
				current.granted ||
				current.ios?.status === Notifications.IosAuthorizationStatus.PROVISIONAL
			) {
				return true;
			}

			const requested = await Notifications.requestPermissionsAsync();
			const granted =
				requested.granted ||
				requested.ios?.status ===
					Notifications.IosAuthorizationStatus.PROVISIONAL;

			if (!granted) {
				Alert.alert(
					"Meldingen uitgeschakeld",
					"Je kunt pushmeldingen en aankondigingen inschakelen via de instellingen van je toestel.",
					[
						{ text: "Annuleren", style: "cancel" },
						{
							text: "Open instellingen",
							onPress: () => {
								void Linking.openSettings();
							},
						},
					],
				);
				return false;
			}

			return true;
		} finally {
			setRequestingPermission(false);
		}
	}, []);

	const handleTogglePush = useCallback(
		async (nextValue: boolean) => {
			setError("");
			if (!nextValue) {
				setNotifyPush(false);
				return;
			}

			const allowed = await ensureDevicePermission();
			setNotifyPush(allowed);
		},
		[ensureDevicePermission],
	);

	const handleToggleAnnouncements = useCallback(
		async (nextValue: boolean) => {
			setError("");
			if (!nextValue) {
				setNotifyAnnouncements(false);
				return;
			}

			const allowed = await ensureDevicePermission();
			setNotifyAnnouncements(allowed);
		},
		[ensureDevicePermission],
	);

	const finish = async () => {
		setError("");
		setSaving(true);
		try {
			let effectivePush = notifyPush;
			let effectiveAnnouncements = notifyAnnouncements;

			if (effectivePush || effectiveAnnouncements) {
				const allowed = await ensureDevicePermission();
				if (!allowed) {
					effectivePush = false;
					effectiveAnnouncements = false;
					setNotifyPush(false);
					setNotifyAnnouncements(false);
				}
			}

			const {
				data: { session },
			} = await supabase.auth.getSession();

			const user = session?.user ?? null;
			const hasActiveSession = Boolean(session && user);

			if (user && hasActiveSession) {
				const meta = user.user_metadata ?? {};
				const fallbackName =
					typeof meta.full_name === "string" && meta.full_name.trim()
						? meta.full_name.trim()
						: user.email || "Gebruiker";

				const { error: dbError } = await supabase.from("profiles").upsert(
					{
						id: user.id,
						display_name: fallbackName,
						school:
							typeof meta.school_name === "string" && meta.school_name.trim()
								? meta.school_name.trim()
								: null,
						school_id:
							typeof meta.school_id === "string" && meta.school_id.trim()
								? meta.school_id.trim()
								: null,
						notify_push: effectivePush,
						notify_email: notifyEmail,
						notify_announcements: effectiveAnnouncements,
					},
					{ onConflict: "id" },
				);

				if (dbError) {
					setError(dbError.message);
					return;
				}

				await supabase.auth
					.updateUser({
						data: {
							notify_push: effectivePush,
							notify_email: notifyEmail,
							notify_announcements: effectiveAnnouncements,
						},
					})
					.catch(() => {});
			}

			router.replace("/(tabs)");
		} catch (err) {
			const message =
				err instanceof Error ? err.message : "Kon meldingen niet opslaan.";
			setError(message);
		} finally {
			setSaving(false);
		}
	};

	const renderRow = (
		icon: "notifications-outline" | "at-outline" | "megaphone-outline",
		label: string,
		value: boolean,
		onChange: (v: boolean) => void | Promise<void>,
		disabled = false,
	) => (
		<View
			style={[
				styles.row,
				{
					backgroundColor: theme.backgroundElement,
					borderColor: theme.border,
				},
			]}
		>
			<Ionicons
				name={icon}
				size={22}
				color={theme.mutedForeground}
				style={styles.icon}
			/>
			<Text style={[styles.rowLabel, { color: theme.text }]}>{label}</Text>
			<Switch
				value={value}
				disabled={disabled || saving}
				onValueChange={(v) => {
					void onChange(v);
				}}
				trackColor={{ false: theme.backgroundSelected, true: theme.primary }}
				ios_backgroundColor={theme.backgroundSelected}
				thumbColor={theme.primaryForeground}
			/>
		</View>
	);

	return (
		<SafeAreaView
			style={[styles.safeArea, { backgroundColor: theme.background }]}
			edges={["top", "bottom"]}
		>
			<ScrollView
				showsVerticalScrollIndicator={false}
				contentContainerStyle={[
					styles.scrollContent,
					{
						paddingTop: Math.max(insets.top, Spacing.four),
						paddingBottom: Math.max(insets.bottom, 24) + 16,
					},
				]}
			>
				<View style={styles.container}>
					<View style={styles.hero}>
						<Text style={[styles.stepLabel, { color: theme.primary }]}>
							Stap 3 van 3
						</Text>
						<Text style={[styles.heading, { color: theme.text }]}>
							Meldingen
						</Text>
						<Text style={[styles.subtitle, { color: theme.textSecondary }]}>
							Bepaal hoe je op de hoogte blijft van reservaties en updates.
						</Text>
					</View>

					<Text style={[styles.sectionTitle, { color: theme.textSecondary }]}>
						Voorkeuren
					</Text>
					<View style={styles.fieldGroup}>
						{renderRow(
							"notifications-outline",
							"Pushmeldingen",
							notifyPush,
							handleTogglePush,
							requestingPermission,
						)}
						{renderRow(
							"at-outline",
							"E-mailmeldingen",
							notifyEmail,
							setNotifyEmail,
						)}
						{renderRow(
							"megaphone-outline",
							"Aankondigingen",
							notifyAnnouncements,
							handleToggleAnnouncements,
							requestingPermission,
						)}
					</View>

					{error ? (
						<Text style={[styles.errorText, { color: theme.destructive }]}>
							{error}
						</Text>
					) : null}

					<Pressable
						onPress={finish}
						disabled={saving || requestingPermission}
						style={[styles.primaryButton, { backgroundColor: theme.primary }]}
					>
						{saving ? (
							<ActivityIndicator color={theme.primaryForeground} />
						) : (
							<Text
								style={[
									styles.primaryButtonText,
									{ color: theme.primaryForeground },
								]}
							>
								Afronden
							</Text>
						)}
					</Pressable>
				</View>
			</ScrollView>
		</SafeAreaView>
	);
}

const styles = StyleSheet.create({
	safeArea: { flex: 1 },
	scrollContent: {
		flexGrow: 1,
		justifyContent: "center",
		paddingHorizontal: Spacing.two,
	},
	container: { width: "100%", maxWidth: MaxContentWidth, alignSelf: "center" },
	hero: {
		alignItems: "center",
		gap: Spacing.one,
		paddingHorizontal: Spacing.three,
	},
	stepLabel: { fontSize: 13, fontWeight: "700" },
	heading: { fontSize: 22, fontWeight: "700" },
	subtitle: { fontSize: 15, textAlign: "center", lineHeight: 21 },
	sectionTitle: {
		fontSize: 14,
		paddingHorizontal: 12,
		marginTop: Spacing.four,
		marginBottom: Spacing.two,
	},
	fieldGroup: { gap: Spacing.two },
	row: {
		flexDirection: "row",
		alignItems: "center",
		minHeight: 54,
		paddingHorizontal: 12,
		borderRadius: Radius.base,
		borderWidth: StyleSheet.hairlineWidth,
	},
	icon: { width: 24, marginRight: 14, opacity: 0.6 },
	rowLabel: { flex: 1, fontSize: 17, fontWeight: "500" },
	errorText: { marginTop: Spacing.three, fontSize: 14, fontWeight: "500" },
	primaryButton: {
		marginTop: Spacing.four,
		minHeight: 50,
		borderRadius: Radius.base,
		justifyContent: "center",
		alignItems: "center",
	},
	primaryButtonText: { fontSize: 17, fontWeight: "600" },
});
