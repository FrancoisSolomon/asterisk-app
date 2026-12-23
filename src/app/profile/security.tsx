import { useCallback, useEffect, useMemo, useState } from "react";
import { Alert, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import {
	Field,
	PrimaryButton,
	SettingsScreen,
	useTheme,
} from "@/components/settings-ui";
import { MaxContentWidth, Spacing } from "@/constants/theme";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/providers/auth-provider";

export default function AccountSecurityScreen() {
	const router = useRouter();
	const insets = useSafeAreaInsets();
	const theme = useTheme();
	const { session } = useAuth();

	const currentEmail = session?.user?.email ?? "";
	const [newEmail, setNewEmail] = useState(currentEmail);

	const [newPassword, setNewPassword] = useState("");
	const [confirmPassword, setConfirmPassword] = useState("");

	const [saving, setSaving] = useState(false);
	const [refreshing, setRefreshing] = useState(false);

	useEffect(() => {
		setNewEmail(currentEmail);
	}, [currentEmail]);

	const handleRefresh = useCallback(async () => {
		setRefreshing(true);
		try {
			const { data } = await supabase.auth.getUser();
			setNewEmail(data.user?.email ?? currentEmail);
			setNewPassword("");
			setConfirmPassword("");
		} finally {
			setRefreshing(false);
		}
	}, [currentEmail]);

	const emailChanged = useMemo(
		() => newEmail.trim().toLowerCase() !== currentEmail.toLowerCase(),
		[newEmail, currentEmail],
	);

	const passwordStarted = useMemo(
		() => newPassword.length > 0 || confirmPassword.length > 0,
		[newPassword, confirmPassword],
	);

	const canSave = emailChanged || passwordStarted;

	const handleSave = useCallback(async () => {
		if (saving || !canSave) return;

		const trimmedEmail = newEmail.trim().toLowerCase();

		if (emailChanged && (!trimmedEmail || !trimmedEmail.includes("@"))) {
			Alert.alert("Ongeldig e-mailadres", "Vul een geldig e-mailadres in.");
			return;
		}

		if (passwordStarted) {
			if (newPassword.length < 8) {
				Alert.alert(
					"Te kort wachtwoord",
					"Gebruik minimaal 8 tekens voor je nieuwe wachtwoord.",
				);
				return;
			}
			if (newPassword !== confirmPassword) {
				Alert.alert(
					"Wachtwoorden komen niet overeen",
					"Controleer beide wachtwoordvelden.",
				);
				return;
			}
		}

		setSaving(true);
		let emailUpdated = false;
		let passwordUpdated = false;

		try {
			if (emailChanged) {
				const { error } = await supabase.auth.updateUser({
					email: trimmedEmail,
				});
				if (error) throw new Error(`E-mail wijzigen mislukt: ${error.message}`);
				emailUpdated = true;
			}

			if (passwordStarted) {
				const { error } = await supabase.auth.updateUser({
					password: newPassword,
				});
				if (error) {
					throw new Error(`Wachtwoord wijzigen mislukt: ${error.message}`);
				}
				passwordUpdated = true;
			}

			setNewPassword("");
			setConfirmPassword("");

			if (emailUpdated && passwordUpdated) {
				Alert.alert(
					"Bijgewerkt",
					"Je wachtwoord is gewijzigd en er is een bevestiging verzonden voor je nieuwe e-mailadres.",
				);
			} else if (emailUpdated) {
				Alert.alert(
					"Bevestiging verzonden",
					"Controleer je inbox om het nieuwe e-mailadres te bevestigen.",
				);
			} else if (passwordUpdated) {
				Alert.alert("Bijgewerkt", "Je wachtwoord is gewijzigd.");
			}

			router.back();
		} catch (err) {
			const message =
				err instanceof Error ? err.message : "Kon wijzigingen niet opslaan.";
			Alert.alert("Opslaan mislukt", message);
		} finally {
			setSaving(false);
		}
	}, [
		saving,
		canSave,
		newEmail,
		emailChanged,
		passwordStarted,
		newPassword,
		confirmPassword,
		router,
	]);

	return (
		<View style={{ flex: 1 }}>
			<SettingsScreen refreshing={refreshing} onRefresh={handleRefresh}>
				<Text style={[styles.sectionTitle, { color: theme.textSecondary }]}>
					E-mailadres
				</Text>
				<Field
					icon="mail-outline"
					label="Nieuw e-mailadres"
					value={newEmail}
					onChangeText={setNewEmail}
					autoCapitalize="none"
					autoCorrect={false}
					keyboardType="email-address"
				/>

				<Text style={[styles.sectionTitle, { color: theme.textSecondary }]}>
					Wachtwoord
				</Text>
				<Field
					icon="lock-closed-outline"
					label="Nieuw wachtwoord (min. 8 tekens)"
					value={newPassword}
					onChangeText={setNewPassword}
					secureTextEntry
					autoCapitalize="none"
				/>
				<Field
					icon="lock-closed-outline"
					label="Bevestig nieuw wachtwoord"
					value={confirmPassword}
					onChangeText={setConfirmPassword}
					secureTextEntry
					autoCapitalize="none"
				/>

				<View style={{ height: 96 }} />
			</SettingsScreen>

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
						disabled={saving || !canSave}
					/>
				</View>
			</View>
		</View>
	);
}

const styles = StyleSheet.create({
	sectionTitle: {
		fontSize: 14,
		paddingHorizontal: Spacing.one,
		marginTop: Spacing.two,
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
});
