import { useCallback, useEffect, useMemo, useState } from "react";
import {
	ActivityIndicator,
	Alert,
	Image,
	Pressable,
	StyleSheet,
	Text,
	View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Stack } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { pickAvatarAsset, removeAvatarByUrl, uploadAvatar } from "@/lib/avatar";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/providers/auth-provider";
import {
	Field,
	PrimaryButton,
	SettingsScreen,
	useTheme,
} from "@/components/settings-ui";
import { MaxContentWidth, Radius, Spacing } from "@/constants/theme";

function getInitials(email?: string | null, fullName?: string | null): string {
	const source = (fullName || email || "?").trim();
	const parts = source.split(/[\s@._-]+/).filter(Boolean);
	if (parts.length >= 2) {
		return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
	}
	return source.slice(0, 2).toUpperCase();
}

export default function EditProfileScreen() {
	const { session } = useAuth();
	const theme = useTheme();
	const insets = useSafeAreaInsets();

	const userId = session?.user?.id;
	const email = session?.user?.email;

	const [loading, setLoading] = useState(true);
	const [saving, setSaving] = useState(false);
	const [uploadingAvatar, setUploadingAvatar] = useState(false);

	const [displayName, setDisplayName] = useState("");
	const [school, setSchool] = useState("");
	const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
	const [pendingLocalUri, setPendingLocalUri] = useState<string | null>(null);
	const [pendingAsset, setPendingAsset] = useState<Awaited<
		ReturnType<typeof pickAvatarAsset>
	> | null>(null);
	const [removeAvatarOnSave, setRemoveAvatarOnSave] = useState(false);

	const [savedSnapshot, setSavedSnapshot] = useState({
		displayName: "",
		school: "",
		avatarUrl: null as string | null,
	});

	useEffect(() => {
		if (!userId) {
			setLoading(false);
			return;
		}
		let active = true;

		(async () => {
			const { data } = await supabase
				.from("profiles")
				.select("display_name, school, avatar_url")
				.eq("id", userId)
				.single();

			if (!active) return;
			const name = data?.display_name ?? "Gebruiker";
			const fac = data?.school ?? "";
			const avatar = data?.avatar_url ?? null;

			setDisplayName(name);
			setSchool(fac);
			setAvatarUrl(avatar);
			setSavedSnapshot({ displayName: name, school: fac, avatarUrl: avatar });
			setLoading(false);
		})();

		return () => {
			active = false;
		};
	}, [userId]);

	const isDirty = useMemo(
		() =>
			displayName.trim() !== savedSnapshot.displayName ||
			school.trim() !== savedSnapshot.school ||
			pendingAsset !== null ||
			removeAvatarOnSave,
		[displayName, school, savedSnapshot, pendingAsset, removeAvatarOnSave],
	);

	const handlePickAvatar = useCallback(async () => {
		try {
			const asset = await pickAvatarAsset();
			if (!asset) return;
			setPendingAsset(asset);
			setPendingLocalUri(asset.uri);
			setRemoveAvatarOnSave(false);
		} catch (err) {
			const message =
				err instanceof Error ? err.message : "Kon geen foto kiezen.";
			Alert.alert("Avatar kiezen mislukt", message);
		}
	}, []);

	const handleRemoveAvatar = useCallback(() => {
		setPendingAsset(null);
		setPendingLocalUri(null);
		setRemoveAvatarOnSave(true);
	}, []);

	const handleSave = useCallback(async () => {
		if (!userId || saving) return;
		const trimmedName = displayName.trim();
		const trimmedSchool = school.trim();

		if (!trimmedName) {
			Alert.alert("Ongeldige naam", "Vul een naam in.");
			return;
		}

		setSaving(true);
		const previousAvatarUrl = savedSnapshot.avatarUrl ?? avatarUrl;
		let nextAvatarUrl = avatarUrl;
		let uploadedNewAvatarUrl: string | null = null;

		try {
			if (pendingAsset) {
				setUploadingAvatar(true);
				nextAvatarUrl = await uploadAvatar(userId, pendingAsset);
				uploadedNewAvatarUrl = nextAvatarUrl;
				setUploadingAvatar(false);
			} else if (removeAvatarOnSave) {
				nextAvatarUrl = null;
			}

			const { error } = await supabase
				.from("profiles")
				.update({
					display_name: trimmedName,
					school: trimmedSchool || null,
					avatar_url: nextAvatarUrl,
				})
				.eq("id", userId);
			if (error) throw error;

			await supabase.auth.updateUser({
				data: {
					full_name: trimmedName,
					avatar_url: nextAvatarUrl,
				},
			});

			if (
				previousAvatarUrl &&
				previousAvatarUrl !== nextAvatarUrl &&
				(pendingAsset || removeAvatarOnSave)
			) {
				await removeAvatarByUrl(previousAvatarUrl).catch(() => {
					// Niet blokkeren als het vorige bestand al verwijderd is
				});
			}

			setAvatarUrl(nextAvatarUrl);
			setPendingAsset(null);
			setPendingLocalUri(null);
			setRemoveAvatarOnSave(false);
			setDisplayName(trimmedName);
			setSchool(trimmedSchool);
			setSavedSnapshot({
				displayName: trimmedName,
				school: trimmedSchool,
				avatarUrl: nextAvatarUrl,
			});
		} catch (err) {
			// Voorkom verweesde upload als het opslaan van het profiel mislukte
			if (uploadedNewAvatarUrl) {
				await removeAvatarByUrl(uploadedNewAvatarUrl).catch(() => {});
			}
			const message =
				err instanceof Error ? err.message : "Kon profiel niet opslaan.";
			Alert.alert("Opslaan mislukt", message);
		} finally {
			setUploadingAvatar(false);
			setSaving(false);
		}
	}, [
		userId,
		saving,
		displayName,
		school,
		avatarUrl,
		savedSnapshot.avatarUrl,
		pendingAsset,
		removeAvatarOnSave,
	]);

	const previewUri = removeAvatarOnSave ? null : (pendingLocalUri ?? avatarUrl);

	return (
		<View style={{ flex: 1 }}>
			<SettingsScreen>
				<Stack.Screen options={{ headerRight: undefined }} />

				{loading ? (
					<ActivityIndicator color={theme.primary} />
				) : (
					<>
						<View style={styles.avatarSection}>
							<Pressable
								onPress={handlePickAvatar}
								accessibilityRole="button"
								accessibilityLabel="Avatar wijzigen"
								style={styles.avatarButton}
							>
								{previewUri ? (
									<Image source={{ uri: previewUri }} style={styles.avatar} />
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
											{getInitials(email, displayName)}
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
										{previewUri ? "Foto wijzigen" : "Foto uploaden"}
									</Text>
								</Pressable>
								{previewUri ? (
									<Pressable
										onPress={handleRemoveAvatar}
										style={styles.actionBtn}
									>
										<Text style={styles.removeText}>Verwijderen</Text>
									</Pressable>
								) : null}
							</View>
						</View>

						<Field
							icon="person-outline"
							label="Naam"
							value={displayName}
							onChangeText={setDisplayName}
						/>
						<Field
							icon="school-outline"
							label="Faculteit"
							value={school}
							onChangeText={setSchool}
						/>
						<View style={{ height: 96 }} />
					</>
				)}
			</SettingsScreen>

			{!loading ? (
				<View
					pointerEvents="box-none"
					style={[
						styles.floatingBar,
						{ paddingBottom: Math.max(insets.bottom, Spacing.two) },
					]}
				>
					<View style={styles.floatingInner}>
						<PrimaryButton
							title={saving ? "Opslaan..." : "Opslaan"}
							onPress={handleSave}
							disabled={saving || !isDirty}
						/>
					</View>
				</View>
			) : null}
		</View>
	);
}

const styles = StyleSheet.create({
	avatarSection: {
		alignItems: "center",
		gap: Spacing.two,
		paddingVertical: Spacing.three,
		marginBottom: Spacing.two,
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
	removeText: { fontSize: 15, fontWeight: "500", color: "#dc2626" },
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
