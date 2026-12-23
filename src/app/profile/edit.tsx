import { useCallback, useEffect, useMemo, useState } from "react";
import {
	ActivityIndicator,
	Alert,
	FlatList,
	Image,
	Modal,
	Pressable,
	StyleSheet,
	Text,
	TextInput,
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

interface SchoolRecord {
	id: string;
	name: string;
	address: string | null;
	longitude: number | null;
	latitude: number | null;
}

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
	const [refreshing, setRefreshing] = useState(false);
	const [saving, setSaving] = useState(false);
	const [uploadingAvatar, setUploadingAvatar] = useState(false);

	const [displayName, setDisplayName] = useState("");
	const [selectedSchool, setSelectedSchool] = useState<SchoolRecord | null>(
		null,
	);
	const [schoolQuery, setSchoolQuery] = useState("");
	const [schoolResults, setSchoolResults] = useState<SchoolRecord[]>([]);
	const [searchingSchools, setSearchingSchools] = useState(false);
	const [schoolError, setSchoolError] = useState<string | null>(null);
	const [drawerOpen, setDrawerOpen] = useState(false);

	const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
	const [pendingLocalUri, setPendingLocalUri] = useState<string | null>(null);
	const [pendingAsset, setPendingAsset] = useState<Awaited<
		ReturnType<typeof pickAvatarAsset>
	> | null>(null);
	const [removeAvatarOnSave, setRemoveAvatarOnSave] = useState(false);

	const [savedSnapshot, setSavedSnapshot] = useState({
		displayName: "",
		schoolId: null as string | null,
		schoolName: "",
		avatarUrl: null as string | null,
	});

	const fetchProfile = useCallback(
		async ({ isInitial = false }: { isInitial?: boolean } = {}) => {
			if (!userId) {
				setLoading(false);
				return;
			}
			if (isInitial) {
				setLoading(true);
			}

			const { data, error } = await supabase
				.from("profiles")
				.select(
					"display_name, school, school_id, avatar_url, schools:school_id (id, name, address, longitude, latitude)",
				)
				.eq("id", userId)
				.single();

			if (!error && data) {
				const name = data.display_name ?? "Gebruiker";
				const avatar = data.avatar_url ?? null;
				const linkedSchool = Array.isArray(data.schools)
					? (data.schools[0] as SchoolRecord | undefined)
					: (data.schools as SchoolRecord | null | undefined);

				const schoolId = linkedSchool?.id ?? data.school_id ?? null;
				const schoolName = linkedSchool?.name ?? data.school ?? "";

				setDisplayName(name);
				setSelectedSchool(
					schoolId
						? {
								id: schoolId,
								name: schoolName,
								address: linkedSchool?.address ?? null,
								longitude: linkedSchool?.longitude ?? null,
								latitude: linkedSchool?.latitude ?? null,
							}
						: null,
				);
				setDrawerOpen(false);
				setAvatarUrl(avatar);
				setPendingAsset(null);
				setPendingLocalUri(null);
				setRemoveAvatarOnSave(false);
				setSavedSnapshot({
					displayName: name,
					schoolId,
					schoolName,
					avatarUrl: avatar,
				});
			}
			setLoading(false);
		},
		[userId],
	);

	useEffect(() => {
		let active = true;
		(async () => {
			if (!active) return;
			await fetchProfile({ isInitial: true });
		})();

		return () => {
			active = false;
		};
	}, [fetchProfile]);

	useEffect(() => {
		if (!drawerOpen) return;

		let active = true;
		const timer = setTimeout(async () => {
			setSearchingSchools(true);
			setSchoolError(null);

			const trimmed = schoolQuery.trim();
			let request = supabase
				.from("schools")
				.select("id, name, address, longitude, latitude")
				.order("name", { ascending: true })
				.limit(50);

			if (trimmed.length > 0) {
				const escaped = trimmed.replace(/[%_,]/g, "");
				request = request.or(
					`name.ilike.%${escaped}%,address.ilike.%${escaped}%`,
				);
			}

			const { data, error } = await request;
			if (!active) return;

			if (error) {
				setSchoolError(error.message || "Kon scholen niet ophalen.");
				setSchoolResults([]);
			} else {
				setSchoolResults((data as SchoolRecord[]) ?? []);
			}
			setSearchingSchools(false);
		}, 150);

		return () => {
			active = false;
			clearTimeout(timer);
		};
	}, [drawerOpen, schoolQuery]);

	const handleRefresh = useCallback(async () => {
		if (!userId) return;
		setRefreshing(true);
		try {
			await Promise.all([
				fetchProfile({ isInitial: false }),
				supabase.auth.getUser().catch(() => undefined),
			]);
		} finally {
			setRefreshing(false);
		}
	}, [userId, fetchProfile]);

	const isDirty = useMemo(
		() =>
			displayName.trim() !== savedSnapshot.displayName ||
			(selectedSchool?.id ?? null) !== savedSnapshot.schoolId ||
			(selectedSchool?.name ?? "") !== savedSnapshot.schoolName ||
			pendingAsset !== null ||
			removeAvatarOnSave,
		[
			displayName,
			selectedSchool,
			savedSnapshot,
			pendingAsset,
			removeAvatarOnSave,
		],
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

	const handleOpenDrawer = useCallback(() => {
		setSchoolQuery("");
		setSchoolError(null);
		setDrawerOpen(true);
	}, []);

	const handleSelectSchool = useCallback((school: SchoolRecord) => {
		setSelectedSchool(school);
		setDrawerOpen(false);
	}, []);

	const handleClearSchool = useCallback(() => {
		setSelectedSchool(null);
		setDrawerOpen(false);
	}, []);

	const handleSave = useCallback(async () => {
		if (!userId || saving) return;
		const trimmedName = displayName.trim();
		const nextSchoolId = selectedSchool?.id ?? null;
		const nextSchoolName = selectedSchool?.name.trim() ?? "";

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
					school_id: nextSchoolId,
					school: nextSchoolName || null,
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
				await removeAvatarByUrl(previousAvatarUrl).catch(() => {});
			}

			setAvatarUrl(nextAvatarUrl);
			setPendingAsset(null);
			setPendingLocalUri(null);
			setRemoveAvatarOnSave(false);
			setDisplayName(trimmedName);
			setSavedSnapshot({
				displayName: trimmedName,
				schoolId: nextSchoolId,
				schoolName: nextSchoolName,
				avatarUrl: nextAvatarUrl,
			});
		} catch (err) {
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
		selectedSchool,
		avatarUrl,
		savedSnapshot.avatarUrl,
		pendingAsset,
		removeAvatarOnSave,
	]);

	const previewUri = removeAvatarOnSave ? null : (pendingLocalUri ?? avatarUrl);

	return (
		<View style={{ flex: 1 }}>
			<SettingsScreen refreshing={refreshing} onRefresh={handleRefresh}>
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

						<Pressable
							onPress={handleOpenDrawer}
							style={[
								styles.schoolRow,
								{ backgroundColor: theme.backgroundElement },
							]}
						>
							<Ionicons
								name="school-outline"
								size={20}
								color={theme.mutedForeground}
							/>
							<View style={styles.schoolTextWrap}>
								<Text
									numberOfLines={1}
									style={[styles.schoolValue, { color: theme.text }]}
								>
									{selectedSchool?.name || "Kies een school"}
								</Text>
							</View>
						</Pressable>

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

			<Modal
				visible={drawerOpen}
				animationType="slide"
				presentationStyle="fullScreen"
				onRequestClose={() => setDrawerOpen(false)}
			>
				<View
					style={[
						styles.drawer,
						{
							backgroundColor: theme.background,
							paddingTop: Math.max(insets.top, Spacing.three),
							paddingBottom: Math.max(insets.bottom, Spacing.three),
						},
					]}
				>
					<View style={styles.drawerHeader}>
						<Text style={[styles.drawerTitle, { color: theme.text }]}>
							Kies een school
						</Text>
						<Pressable
							onPress={() => setDrawerOpen(false)}
							hitSlop={10}
							accessibilityLabel="Sluiten"
						>
							<Ionicons name="close" size={24} color={theme.text} />
						</Pressable>
					</View>

					<TextInput
						value={schoolQuery}
						onChangeText={setSchoolQuery}
						placeholder="Zoek op naam of stad..."
						placeholderTextColor="#71717a"
						autoFocus
						style={[
							styles.drawerSearch,
							{
								backgroundColor: theme.backgroundElement,
								color: theme.text,
							},
						]}
					/>

					{searchingSchools ? (
						<ActivityIndicator
							color={theme.primary}
							style={styles.drawerStatus}
						/>
					) : schoolError ? (
						<Text style={styles.errorText}>{schoolError}</Text>
					) : (
						<FlatList
							data={schoolResults}
							showsVerticalScrollIndicator={false}
							keyExtractor={(item) => item.id}
							keyboardShouldPersistTaps="handled"
							contentContainerStyle={styles.drawerList}
							ListEmptyComponent={
								<Text style={styles.hintText}>Geen scholen gevonden.</Text>
							}
							renderItem={({ item }) => {
								const isSelected = selectedSchool?.id === item.id;
								return (
									<Pressable
										onPress={() => handleSelectSchool(item)}
										style={[
											styles.itemRow,
											{ backgroundColor: theme.backgroundElement },
											isSelected && styles.itemRowSelected,
										]}
									>
										<View style={styles.itemText}>
											<Text style={[styles.itemName, { color: theme.text }]}>
												{item.name}
											</Text>
											{item.address ? (
												<Text style={styles.itemAddress}>{item.address}</Text>
											) : null}
										</View>
										{isSelected ? (
											<Ionicons
												name="checkmark"
												size={20}
												color={theme.primary}
											/>
										) : null}
									</Pressable>
								);
							}}
						/>
					)}
				</View>
			</Modal>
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
	schoolRow: {
		flexDirection: "row",
		alignItems: "center",
		gap: Spacing.two,
		marginTop: Spacing.two,
		paddingHorizontal: 14,
		paddingVertical: 12,
		borderRadius: Radius.base,
	},
	schoolTextWrap: {
		flex: 1,
		gap: 2,
	},
	schoolValue: {
		fontSize: 16,
		fontWeight: "500",
	},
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
	drawer: {
		flex: 1,
		paddingHorizontal: 20,
		gap: Spacing.two,
	},
	drawerHeader: {
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "space-between",
	},
	drawerTitle: {
		fontSize: 20,
		fontWeight: "700",
	},
	drawerSearch: {
		paddingHorizontal: 14,
		paddingVertical: 12,
		borderRadius: Radius.base,
		fontSize: 16,
	},
	clearBtn: {
		alignSelf: "flex-start",
		paddingVertical: 4,
	},
	drawerStatus: {
		paddingVertical: 24,
	},
	drawerList: {
		gap: Spacing.two,
		paddingBottom: Spacing.four,
	},
	itemRow: {
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "space-between",
		paddingHorizontal: 14,
		paddingVertical: 12,
		borderRadius: Radius.base,
	},
	itemRowSelected: {
		borderWidth: 1,
		borderColor: "rgba(59,130,246,0.6)",
	},
	itemText: {
		flex: 1,
		gap: 2,
	},
	itemName: {
		fontSize: 15,
		fontWeight: "600",
	},
	itemAddress: {
		fontSize: 12,
		color: "#71717a",
	},
	hintText: {
		fontSize: 14,
		color: "#71717a",
		paddingVertical: 12,
	},
	errorText: {
		fontSize: 14,
		color: "#dc2626",
		paddingVertical: 12,
	},
});
