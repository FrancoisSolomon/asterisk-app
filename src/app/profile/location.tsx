import { useCallback, useEffect, useState } from "react";
import { Alert } from "react-native";
import { useRouter } from "expo-router";

import { useDevicePreferences } from "@/hooks/use-device-preferences";
import { Field, PrimaryButton, SettingsScreen } from "@/components/settings-ui";

export default function LocationSettingsScreen() {
	const router = useRouter();
	const { prefs, setPreferredLocation } = useDevicePreferences();
	const [value, setValue] = useState(prefs.preferredLocation);

	useEffect(() => {
		setValue(prefs.preferredLocation);
	}, [prefs.preferredLocation]);

	const handleSave = useCallback(async () => {
		await setPreferredLocation(value.trim() || "Brugge");
		Alert.alert("Opgeslagen", "Locatievoorkeur opgeslagen op dit apparaat.");
		router.back();
	}, [value, setPreferredLocation, router]);

	return (
		<SettingsScreen>
			<Field
				icon="location-outline"
				label="Voorkeurscampus of stad"
				value={value}
				onChangeText={setValue}
				placeholder="bv. Brugge"
			/>
			<PrimaryButton title="Locatie opslaan" onPress={handleSave} />
		</SettingsScreen>
	);
}
