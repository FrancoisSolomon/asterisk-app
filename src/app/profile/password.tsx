import { useCallback, useState } from "react";
import {
	Alert,
	Pressable,
	StyleSheet,
	Text,
	TextInput,
	useColorScheme,
	View,
} from "react-native";
import { useRouter } from "expo-router";
import {
	SafeAreaView,
	useSafeAreaInsets,
} from "react-native-safe-area-context";

import { Colors, Radius } from "@/constants/theme";
import { supabase } from "@/lib/supabase";

export default function PasswordSettingsScreen() {
	const router = useRouter();
	const insets = useSafeAreaInsets();
	const colorScheme = useColorScheme();
	const theme = colorScheme === "dark" ? Colors.dark : Colors.light;

	const [newPassword, setNewPassword] = useState("");
	const [confirmPassword, setConfirmPassword] = useState("");
	const [saving, setSaving] = useState(false);

	const handleUpdate = useCallback(async () => {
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

		setSaving(true);
		const { error } = await supabase.auth.updateUser({ password: newPassword });
		setSaving(false);

		if (error) {
			Alert.alert("Wachtwoord wijzigen mislukt", error.message);
		} else {
			setNewPassword("");
			setConfirmPassword("");
			Alert.alert("Bijgewerkt", "Je wachtwoord is gewijzigd.");
			router.back();
		}
	}, [newPassword, confirmPassword, router]);

	return (
		<SafeAreaView
			style={[styles.safeArea, { backgroundColor: theme.background }]}
			edges={["left", "right", "bottom"]}
		>
			<View
				style={[
					styles.container,
					{ paddingBottom: Math.max(insets.bottom, 20) },
				]}
			>
				<View
					style={[
						styles.card,
						{ backgroundColor: theme.card, borderColor: theme.border },
					]}
				>
					<TextInput
						value={newPassword}
						onChangeText={setNewPassword}
						secureTextEntry
						placeholder="Nieuw wachtwoord (min. 8 tekens)"
						placeholderTextColor={theme.mutedForeground}
						style={[
							styles.input,
							{
								color: theme.cardForeground,
								borderColor: theme.border,
								backgroundColor: theme.background,
							},
						]}
					/>
					<TextInput
						value={confirmPassword}
						onChangeText={setConfirmPassword}
						secureTextEntry
						placeholder="Bevestig nieuw wachtwoord"
						placeholderTextColor={theme.mutedForeground}
						style={[
							styles.input,
							{
								color: theme.cardForeground,
								borderColor: theme.border,
								backgroundColor: theme.background,
							},
						]}
					/>
					<Pressable
						onPress={handleUpdate}
						disabled={saving}
						style={({ pressed }) => [
							styles.button,
							{ backgroundColor: theme.primary },
							pressed && { opacity: 0.88 },
							saving && { opacity: 0.6 },
						]}
					>
						<Text
							style={[styles.buttonText, { color: theme.primaryForeground }]}
						>
							{saving ? "Bijwerken..." : "Wachtwoord bijwerken"}
						</Text>
					</Pressable>
				</View>
			</View>
		</SafeAreaView>
	);
}

const styles = StyleSheet.create({
	safeArea: { flex: 1 },
	container: { flex: 1, padding: 20 },
	card: { borderRadius: 16, padding: 16, gap: 12, borderWidth: 1 },
	input: {
		borderWidth: 1,
		borderRadius: 12,
		paddingHorizontal: 14,
		paddingVertical: 12,
		fontSize: 15,
	},
	button: {
		borderRadius: Radius.base + 6,
		paddingVertical: 13,
		alignItems: "center",
	},
	buttonText: { fontSize: 15, fontWeight: "700" },
});
