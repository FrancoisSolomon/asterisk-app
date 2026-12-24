import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useCallback, useState } from "react";
import {
	ActivityIndicator,
	Alert,
	Image,
	KeyboardAvoidingView,
	Platform,
	Pressable,
	ScrollView,
	StyleSheet,
	Text,
	TextInput,
	useColorScheme,
	View,
} from "react-native";
import {
	SafeAreaView,
	useSafeAreaInsets,
} from "react-native-safe-area-context";

import { Colors, MaxContentWidth, Radius, Spacing } from "@/constants/theme";
import { pickAvatarAsset, removeAvatarByUrl, uploadAvatar } from "@/lib/avatar";
import { supabase } from "@/lib/supabase";

type ThemePref = "system" | "light" | "dark";
type AvatarAsset = Awaited<ReturnType<typeof pickAvatarAsset>>;

const THEME_OPTIONS: {
	value: ThemePref;
	label: string;
	icon: "phone-portrait-outline" | "sunny-outline" | "moon-outline";
}[] = [
	{ value: "system", label: "Systeem", icon: "phone-portrait-outline" },
	{ value: "light", label: "Licht", icon: "sunny-outline" },
	{ value: "dark", label: "Donker", icon: "moon-outline" },
];

function getInitials(email?: string | null, fullName?: string | null): string {
	const source = (fullName || email || "?").trim();
	const parts = source.split(/[\s@._-]+/).filter(Boolean);
	if (parts.length >= 2) {
		return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
	}
	return source.slice(0, 2).toUpperCase();
}

export default function OnboardingPreferences() {
	const insets = useSafeAreaInsets();
	const isDark = useColorScheme() === "dark";
	const theme = isDark ? Colors.dark : Colors.light;

	const [themePref, setThemePref] = useState<ThemePref>("system");

	const [pendingAsset, setPendingAsset] = useState<AvatarAsset | null>(null);
	const [pendingLocalUri, setPendingLocalUri] = useState<string | null>(null);
	const [uploadingAvatar, setUploadingAvatar] = useState(false);

	const [saving, setSaving] = useState(false);
	const [error, setError] = useState("");

	const handlePickAvatar = useCallback(async () => {
		try {
			const asset = await pickAvatarAsset();
			if (!asset) return;
			setPendingAsset(asset);
			setPendingLocalUri(asset.uri);
		} catch (err) {
			const message =
				err instanceof Error ? err.message : "Kon geen foto kiezen.";
			Alert.alert("Avatar kiezen mislukt", message);
		}
	}, []);

	const handleRemoveAvatar = useCallback(() => {
		setPendingAsset(null);
		setPendingLocalUri(null);
	}, []);

	const next = async () => {
		setError("");
		setSaving(true);
		let uploadedAvatarUrl: string | null = null;

		try {
			const {
				data: { session },
			} = await supabase.auth.getSession();

			const user = session?.user ?? null;
			const hasActiveSession = Boolean(session && user);

			if (user && hasActiveSession) {
				let avatarUrl: string | null = null;

				if (pendingAsset) {
					setUploadingAvatar(true);
					avatarUrl = await uploadAvatar(user.id, pendingAsset);
					uploadedAvatarUrl = avatarUrl;
					setUploadingAvatar(false);
				}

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
						avatar_url: avatarUrl,
						theme_preference: themePref,
					},
					{ onConflict: "id" },
				);

				if (dbError) {
					if (uploadedAvatarUrl) {
						await removeAvatarByUrl(uploadedAvatarUrl).catch(() => {});
					}
					setError(dbError.message);
					return;
				}

				await supabase.auth
					.updateUser({
						data: {
							theme_preference: themePref,
							...(avatarUrl ? { avatar_url: avatarUrl } : {}),
						},
					})
					.catch(() => {});
			}

			router.replace("/(auth)/onboarding/notifications");
		} catch (err) {
			if (uploadedAvatarUrl) {
				await removeAvatarByUrl(uploadedAvatarUrl).catch(() => {});
			}
			const message =
				err instanceof Error ? err.message : "Kon voorkeuren niet opslaan.";
			setError(message);
		} finally {
			setUploadingAvatar(false);
			setSaving(false);
		}
	};

	return (
		<SafeAreaView
			style={[styles.safeArea, { backgroundColor: theme.background }]}
			edges={["top", "bottom"]}
		>
			<KeyboardAvoidingView
				style={styles.flex}
				behavior={Platform.OS === "ios" ? "padding" : undefined}
			>
				<ScrollView
					showsVerticalScrollIndicator={false}
					keyboardShouldPersistTaps="handled"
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
								Stap 2 van 3
							</Text>
							<Text style={[styles.heading, { color: theme.text }]}>
								Voorkeuren
							</Text>
							<Text style={[styles.subtitle, { color: theme.textSecondary }]}>
								Kies je standaardstad, thema en optionele profielfoto.
							</Text>
						</View>

						<View style={styles.avatarSection}>
							<Pressable
								onPress={handlePickAvatar}
								accessibilityRole="button"
								accessibilityLabel="Profielfoto kiezen"
								style={styles.avatarButton}
							>
								{pendingLocalUri ? (
									<Image
										source={{ uri: pendingLocalUri }}
										style={styles.avatar}
									/>
								) : (
									<View
										style={[styles.avatar, { backgroundColor: theme.primary }]}
									>
										<Text
											style={[
												styles.avatarText,
												{ color: theme.primaryForeground },
											]}
										>
											BE
										</Text>
									</View>
								)}
								{uploadingAvatar ? (
									<View style={styles.avatarOverlay}>
										<ActivityIndicator color="#ffffff" />
									</View>
								) : (
									<View
										style={[
											styles.badge,
											{ backgroundColor: theme.backgroundElement },
										]}
									>
										<Ionicons
											name="camera-outline"
											size={16}
											color={theme.text}
										/>
									</View>
								)}
							</Pressable>

							<View style={styles.avatarActions}>
								<Pressable onPress={handlePickAvatar} style={styles.actionBtn}>
									<Text style={[styles.actionText, { color: theme.primary }]}>
										{pendingLocalUri ? "Foto wijzigen" : "Foto uploaden"}
									</Text>
								</Pressable>
								{pendingLocalUri ? (
									<Pressable
										onPress={handleRemoveAvatar}
										style={styles.actionBtn}
									>
										<Text
											style={[styles.removeText, { color: theme.destructive }]}
										>
											Verwijderen
										</Text>
									</Pressable>
								) : null}
							</View>
						</View>

						<Text style={[styles.sectionTitle, { color: theme.textSecondary }]}>
							Thema
						</Text>
						<View style={styles.segmentRow}>
							{THEME_OPTIONS.map((opt) => {
								const active = themePref === opt.value;
								return (
									<Pressable
										key={opt.value}
										onPress={() => setThemePref(opt.value)}
										style={[
											styles.segmentBtn,
											{
												backgroundColor: active
													? theme.accent
													: theme.backgroundElement,
												borderColor: active ? theme.primary : theme.border,
											},
										]}
									>
										<Ionicons
											name={opt.icon}
											size={20}
											color={active ? theme.primary : theme.mutedForeground}
										/>
										<Text
											style={[
												styles.segmentText,
												{
													color: active ? theme.accentForeground : theme.text,
												},
											]}
										>
											{opt.label}
										</Text>
									</Pressable>
								);
							})}
						</View>

						{error ? (
							<Text style={[styles.errorText, { color: theme.destructive }]}>
								{error}
							</Text>
						) : null}

						<Pressable
							onPress={next}
							disabled={saving}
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
									Volgende stap
								</Text>
							)}
						</Pressable>
					</View>
				</ScrollView>
			</KeyboardAvoidingView>
		</SafeAreaView>
	);
}

const styles = StyleSheet.create({
	flex: { flex: 1 },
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
	avatarSection: {
		alignItems: "center",
		gap: Spacing.two,
		paddingVertical: Spacing.three,
		marginTop: Spacing.two,
	},
	avatarButton: { position: "relative" },
	avatar: {
		width: 92,
		height: 92,
		borderRadius: 46,
		justifyContent: "center",
		alignItems: "center",
	},
	avatarText: { fontSize: 30, fontWeight: "700" },
	avatarOverlay: {
		position: "absolute",
		top: 0,
		right: 0,
		bottom: 0,
		left: 0,
		borderRadius: 46,
		backgroundColor: "rgba(0,0,0,0.45)",
		justifyContent: "center",
		alignItems: "center",
	},
	badge: {
		position: "absolute",
		right: 0,
		bottom: 0,
		width: 30,
		height: 30,
		borderRadius: 15,
		justifyContent: "center",
		alignItems: "center",
		borderWidth: 2,
		borderColor: "#ffffff",
	},
	avatarActions: { flexDirection: "row", gap: Spacing.four },
	actionBtn: { paddingVertical: 4, borderRadius: Radius.base },
	actionText: { fontSize: 15, fontWeight: "600" },
	removeText: { fontSize: 15, fontWeight: "500" },
	sectionTitle: {
		fontSize: 14,
		paddingHorizontal: 12,
		marginTop: Spacing.four,
		marginBottom: Spacing.two,
	},
	fieldGroup: { gap: Spacing.two },
	inputRow: {
		flexDirection: "row",
		alignItems: "center",
		minHeight: 50,
		paddingHorizontal: 12,
		borderRadius: Radius.base,
		borderWidth: StyleSheet.hairlineWidth,
	},
	icon: { width: 24, marginRight: 14, opacity: 0.6 },
	input: { flex: 1, fontSize: 17, fontWeight: "500", paddingVertical: 12 },
	segmentRow: { flexDirection: "row", gap: Spacing.two },
	segmentBtn: {
		flex: 1,
		minHeight: 52,
		borderRadius: Radius.base,
		borderWidth: StyleSheet.hairlineWidth,
		alignItems: "center",
		justifyContent: "center",
		gap: 4,
	},
	segmentText: { fontSize: 14, fontWeight: "600" },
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
