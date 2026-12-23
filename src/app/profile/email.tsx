import { useCallback, useEffect, useState } from "react";
import { Alert } from "react-native";
import { useRouter } from "expo-router";

import { supabase } from "@/lib/supabase";
import { useAuth } from "@/providers/auth-provider";
import { Field, PrimaryButton, SettingsScreen } from "@/components/settings-ui";

export default function EmailSettingsScreen() {
	const router = useRouter();
	const { session } = useAuth();

	const currentEmail = session?.user?.email ?? "";
	const [newEmail, setNewEmail] = useState(currentEmail);
	const [saving, setSaving] = useState(false);

	useEffect(() => {
		setNewEmail(currentEmail);
	}, [currentEmail]);

	const handleUpdate = useCallback(async () => {
		const trimmed = newEmail.trim().toLowerCase();
		if (!trimmed || !trimmed.includes("@")) {
			Alert.alert("Ongeldig e-mailadres", "Vul een geldig e-mailadres in.");
			return;
		}
		if (trimmed === currentEmail.toLowerCase()) {
			Alert.alert("Geen wijziging", "Dit is al je huidige e-mailadres.");
			return;
		}

		setSaving(true);
		const { error } = await supabase.auth.updateUser({ email: trimmed });
		setSaving(false);

		if (error) {
			Alert.alert("E-mail wijzigen mislukt", error.message);
		} else {
			Alert.alert(
				"Bevestiging verzonden",
				"Controleer je inbox om het nieuwe e-mailadres te bevestigen.",
			);
			router.back();
		}
	}, [newEmail, currentEmail, router]);

	return (
		<SettingsScreen>
			<Field
				icon="mail-outline"
				label="Nieuw e-mailadres"
				value={newEmail}
				onChangeText={setNewEmail}
				autoCapitalize="none"
				autoCorrect={false}
				keyboardType="email-address"
			/>
			<PrimaryButton
				title={saving ? "Versturen..." : "E-mailadres wijzigen"}
				onPress={handleUpdate}
				disabled={saving}
			/>
		</SettingsScreen>
	);
}
