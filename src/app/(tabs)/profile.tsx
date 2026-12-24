import {
	ComponentProps,
	ReactNode,
	useCallback,
	useEffect,
	useMemo,
	useState,
} from "react";
import {
	ActivityIndicator,
	Alert,
	Image,
	Pressable,
	RefreshControl,
	ScrollView,
	StyleSheet,
	Switch,
	Text,
	useColorScheme,
	View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import Constants from "expo-constants";
import { useFocusEffect, useRouter } from "expo-router";
import {
	SafeAreaView,
	useSafeAreaInsets,
} from "react-native-safe-area-context";

import * as Haptics from "expo-haptics";

import { Colors, MaxContentWidth, Radius, Spacing } from "@/constants/theme";
import { useDevicePreferences } from "@/hooks/use-device-preferences";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/providers/auth-provider";

type NotificationField =
	| "notify_push"
	| "notify_email"
	| "notify_announcements";

type ProfileSummary = {
	display_name: string;
	school: string | null;
	avatar_url: string | null;
	notify_push: boolean;
	notify_email: boolean;
	notify_announcements: boolean;
};

type IconName = ComponentProps<typeof Ionicons>["name"];
type Theme = (typeof Colors)["light"] | (typeof Colors)["dark"];

function Row({
	theme,
	icon,
	iconColor = theme.primary,
	label,
	value,
	right,
	onPress,
	disabled,
}: {
	theme: Theme;
	icon: IconName;
	iconColor?: string;
	label: string;
	value?: string;
	right?: ReactNode;
	onPress?: () => void;
	disabled?: boolean;
}) {
	return (
		<Pressable
			onPress={onPress}
			disabled={disabled || !onPress}
			accessibilityRole={onPress ? "button" : undefined}
			style={({ pressed }) => [
				styles.row,
				pressed && { backgroundColor: theme.backgroundElement },
			]}
		>
			<Ionicons name={icon} size={24} color={iconColor} style={styles.icon} />
			<Text style={[styles.rowLabel, { color: theme.text }]} numberOfLines={1}>
				{label}
			</Text>
			{value ? (
				<Text
					style={[styles.rowValue, { color: theme.textSecondary }]}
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
		</Pressable>
	);
}

export default function ProfileScreen() {
	const router = useRouter();
	const { session, loading } = useAuth();
	const insets = useSafeAreaInsets();
	const colorScheme = useColorScheme();
	const theme = colorScheme === "dark" ? Colors.dark : Colors.light;

	const { prefs, loadingPrefs, setLocationEnabled } = useDevicePreferences();

	const user = session?.user;
	const currentEmail = user?.email ?? "";
	const metadataName =
		(user?.user_metadata?.full_name as string | undefined) ||
		(user?.user_metadata?.name as string | undefined) ||
		"";
	const metadataAvatarUrl = user?.user_metadata?.avatar_url as
		| string
		| undefined;

	const [summary, setSummary] = useState<ProfileSummary | null>(null);
	const [loadingProfile, setLoadingProfile] = useState(true);
	const [refreshing, setRefreshing] = useState(false);
	const [savingNotifications, setSavingNotifications] = useState(false);
	const [signingOut, setSigningOut] = useState(false);

	const createdAt = useMemo(
		() =>
			user?.created_at
				? new Date(user.created_at).toLocaleDateString("nl-BE", {
						day: "numeric",
						month: "long",
						year: "numeric",
					})
				: null,
		[user?.created_at],
	);

	const fetchProfile = useCallback(
		async (isInitial = false) => {
			if (!user?.id) {
				setSummary(null);
				setLoadingProfile(false);
				return;
			}

			if (isInitial) {
				setLoadingProfile(true);
			}

			const { data, error } = await supabase
				.from("profiles")
				.select(
					"display_name, school, avatar_url, notify_push, notify_email, notify_announcements",
				)
				.eq("id", user.id)
				.single();

			if (!error && data) {
				setSummary(data as ProfileSummary);
			}
			setLoadingProfile(false);
		},
		[user?.id],
	);

	const handleRefresh = useCallback(async () => {
		if (!user?.id) return;
		void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(
			() => undefined,
		);
		setRefreshing(true);
		try {
			await Promise.all([
				fetchProfile(false),
				supabase.auth
					.getUser()
					.then(() => undefined)
					.catch(() => undefined),
			]);
		} finally {
			setRefreshing(false);
		}
	}, [user?.id, fetchProfile]);

	useEffect(() => {
		let active = true;
		(async () => {
			if (!active) return;
			await fetchProfile(true);
		})();
		return () => {
			active = false;
		};
	}, [fetchProfile]);

	useFocusEffect(
		useCallback(() => {
			if (!user?.id) return;
			void fetchProfile(false);
		}, [user?.id, fetchProfile]),
	);

	const handleToggleNotification = useCallback(
		async (field: NotificationField, value: boolean) => {
			if (!user?.id) return;

			const previous = summary;
			setSummary((prev) =>
				prev
					? { ...prev, [field]: value }
					: {
							display_name: metadataName || "Gebruiker",
							school: null,
							avatar_url: metadataAvatarUrl ?? null,
							notify_push: field === "notify_push" ? value : true,
							notify_email: field === "notify_email" ? value : false,
							notify_announcements:
								field === "notify_announcements" ? value : true,
						},
			);

			setSavingNotifications(true);
			const { error } = await supabase
				.from("profiles")
				.update({ [field]: value })
				.eq("id", user.id);
			setSavingNotifications(false);

			if (error) {
				setSummary(previous);
				Alert.alert("Meldingsvoorkeur mislukt", error.message);
			}
		},
		[user?.id, summary, metadataName, metadataAvatarUrl],
	);

	const handleSignOut = useCallback(async () => {
		setSigningOut(true);
		const { error } = await supabase.auth.signOut();
		setSigningOut(false);

		if (error) {
			Alert.alert("Uitloggen mislukt", error.message);
		}
	}, []);

	const confirmSignOut = useCallback(() => {
		Alert.alert("Uitloggen", "Weet je zeker dat je wilt uitloggen?", [
			{ text: "Annuleren", style: "cancel" },
			{ text: "Uitloggen", style: "destructive", onPress: handleSignOut },
		]);
	}, [handleSignOut]);

	const effectiveName = summary?.display_name || metadataName || "Gebruiker";
	const avatarUrl = summary?.avatar_url ?? metadataAvatarUrl ?? null;

	const renderSwitch = (
		value: boolean,
		onValueChange: (v: boolean) => void,
		label: string,
	) => (
		<Switch
			value={value}
			onValueChange={onValueChange}
			accessibilityLabel={label}
			trackColor={{ false: theme.backgroundSelected, true: theme.primary }}
			ios_backgroundColor={theme.backgroundSelected}
			thumbColor="#ffffff"
		/>
	);

	const sectionTitle = (title: string) => (
		<Text style={[styles.sectionTitle, { color: theme.textSecondary }]}>
			{title}
		</Text>
	);

	return (
		<SafeAreaView
			style={[styles.safeArea, { backgroundColor: theme.background }]}
			edges={["top"]}
		>
			{loading || loadingPrefs || loadingProfile ? (
				<View style={styles.centered}>
					<ActivityIndicator color={theme.primary} />
				</View>
			) : (
				<>
					<View
						style={[
							styles.header,
							{ borderBottomColor: theme.border ?? "transparent" },
						]}
					>
						<Text style={[styles.title, { color: theme.text }]}>
							Instellingen
						</Text>
					</View>
					<ScrollView
						showsVerticalScrollIndicator={false}
						contentContainerStyle={[
							styles.container,
							{ paddingBottom: Math.max(insets.bottom, 24) + 16 },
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
						<View style={styles.profile}>
							{avatarUrl ? (
								<Image source={{ uri: avatarUrl }} style={styles.avatar} />
							) : (
								<View
									style={[
										styles.avatar,
										styles.avatarPlaceholder,
										{ backgroundColor: theme.primary },
									]}
								>
									<Image
										source={require("@/assets/logo/primair-logo-wit.png")}
										style={styles.avatarLogo}
										resizeMode="contain"
									/>
								</View>
							)}
							<View style={styles.profileInfo}>
								<Text
									style={[styles.name, { color: theme.text }]}
									numberOfLines={1}
								>
									{effectiveName}
								</Text>
								{currentEmail ? (
									<Text
										style={[styles.editText, { color: theme.textSecondary }]}
										numberOfLines={1}
									>
										{currentEmail}
									</Text>
								) : null}
							</View>
						</View>

						{sectionTitle("Account")}
						<Row
							theme={theme}
							icon="person-outline"
							label="Profiel bewerken"
							onPress={() => router.push("/profile/edit")}
						/>
						<Row
							theme={theme}
							icon="key-outline"
							label="Inloggegevens"
							onPress={() => router.push("/profile/security")}
						/>

						{sectionTitle("Reservaties")}
						<Row
							theme={theme}
							icon="calendar-outline"
							label="Huidige reservaties"
							onPress={() => router.push("/profile/reservations/current")}
						/>
						<Row
							theme={theme}
							icon="time-outline"
							label="Verlopen reservaties"
							onPress={() => router.push("/profile/reservations/past")}
						/>
						<Row
							theme={theme}
							icon="close-circle-outline"
							label="Geannuleerde reservaties"
							onPress={() => router.push("/profile/reservations/cancelled")}
						/>

						{sectionTitle("Voorkeuren")}
						<Row
							theme={theme}
							icon="navigate-outline"
							label="Locatievoorzieningen"
							right={renderSwitch(
								prefs.locationEnabled,
								setLocationEnabled,
								"Locatievoorzieningen",
							)}
						/>

						{sectionTitle("Meldingen")}
						<Row
							theme={theme}
							icon="notifications-outline"
							label="Pushmeldingen"
							right={renderSwitch(
								summary?.notify_push ?? true,
								(v) => handleToggleNotification("notify_push", v),
								"Pushmeldingen",
							)}
						/>
						<Row
							theme={theme}
							icon="at-outline"
							label="E-mailmeldingen"
							right={renderSwitch(
								summary?.notify_email ?? false,
								(v) => handleToggleNotification("notify_email", v),
								"E-mailmeldingen",
							)}
						/>
						<Row
							theme={theme}
							icon="megaphone-outline"
							label="Aankondigingen"
							right={renderSwitch(
								summary?.notify_announcements ?? true,
								(v) => handleToggleNotification("notify_announcements", v),
								"Aankondigingen",
							)}
						/>

						<View style={styles.signOut}>
							<Row
								theme={theme}
								icon="log-out-outline"
								iconColor={theme.destructive}
								label="Uitloggen"
								onPress={confirmSignOut}
								disabled={signingOut}
								right={
									signingOut ? (
										<ActivityIndicator color={theme.mutedForeground} />
									) : (
										<View />
									)
								}
							/>
						</View>

						<View style={styles.footer}>
							<Text style={[styles.wordmark, { color: theme.mutedForeground }]}>
								{Constants.expoConfig?.name}
							</Text>
							{Constants.expoConfig?.version ? (
								<Text
									style={[styles.footerText, { color: theme.textSecondary }]}
								>
									Versie {Constants.expoConfig.version}
								</Text>
							) : null}
							{createdAt ? (
								<Text
									style={[styles.footerText, { color: theme.textSecondary }]}
								>
									Lid sinds {createdAt}
								</Text>
							) : null}
						</View>
					</ScrollView>
				</>
			)}
		</SafeAreaView>
	);
}

const styles = StyleSheet.create({
	safeArea: { flex: 1 },
	centered: {
		flex: 1,
		justifyContent: "center",
		alignItems: "center",
		padding: Spacing.four,
	},
	header: {
		width: "100%",
		maxWidth: MaxContentWidth,
		alignSelf: "center",
		paddingHorizontal: Spacing.two,
		borderBottomWidth: StyleSheet.hairlineWidth,
	},
	container: {
		paddingHorizontal: Spacing.two,
		width: "100%",
		maxWidth: MaxContentWidth,
		alignSelf: "center",
	},
	title: {
		fontSize: 17,
		fontWeight: "600",
		textAlign: "center",
		paddingVertical: Spacing.three,
	},
	profile: {
		flexDirection: "row",
		alignItems: "center",
		gap: Spacing.three,
		padding: 12,
		marginBottom: Spacing.one,
		borderRadius: Radius.base,
	},
	avatar: {
		width: 48,
		height: 48,
		borderRadius: 24,
		justifyContent: "center",
		alignItems: "center",
	},
	avatarPlaceholder: {
		padding: 8,
	},
	avatarLogo: {
		width: "100%",
		height: "100%",
		tintColor: "#ffffff",
	},
	profileInfo: { flex: 1, gap: Spacing.half },
	name: { fontSize: 18, fontWeight: "600" },
	editRow: { flexDirection: "row", alignItems: "center", gap: Spacing.half },
	editText: { fontSize: 15 },
	row: {
		flexDirection: "row",
		alignItems: "center",
		minHeight: 46,
		paddingHorizontal: 12,
		borderRadius: Radius.base,
	},
	icon: { width: 24, marginRight: 14, opacity: 0.6 },
	rowLabel: { flex: 1, fontSize: 17, fontWeight: "500" },
	rowValue: {
		maxWidth: "40%",
		fontSize: 15,
		marginLeft: Spacing.two,
		marginRight: Spacing.one,
	},
	chevron: { opacity: 0.7 },
	sectionTitle: {
		fontSize: 14,
		paddingHorizontal: 12,
		marginTop: Spacing.four,
		marginBottom: Spacing.two,
	},
	signOut: { marginTop: Spacing.five },
	footer: { alignItems: "center", gap: Spacing.two, marginTop: Spacing.five },
	wordmark: {
		fontSize: 26,
		fontWeight: "800",
		letterSpacing: -0.5,
		opacity: 0.45,
	},
	footerText: { fontSize: 13 },
});
