import { useCallback, useEffect, useState } from "react";
import { Alert, StyleSheet, View } from "react-native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Field, PrimaryButton, SettingsScreen } from "@/components/settings-ui";
import { MaxContentWidth, Spacing } from "@/constants/theme";
import { useDevicePreferences } from "@/hooks/use-device-preferences";

export default function LocationSettingsScreen() {
	const router = useRouter();
	const insets = useSafeAreaInsets();
	const { prefs, setPreferredLocation } = useDevicePreferences();
	const [value, setValue] = useState(prefs.preferredLocation);
	const [refreshing, setRefreshing] = useState(false);

	useEffect(() => {
		setValue(prefs.preferredLocation);
	}, [prefs.preferredLocation]);

	const handleRefresh = useCallback(async () => {
		setRefreshing(true);
		try {
			setValue(prefs.preferredLocation);
		} finally {
			setRefreshing(false);
		}
	}, [prefs.preferredLocation]);

	const handleSave = useCallback(async () => {
		await setPreferredLocation(value.trim() || "Brugge");
		Alert.alert("Opgeslagen", "Locatievoorkeur opgeslagen op dit apparaat.");
		router.back();
	}, [value, setPreferredLocation, router]);

	return (
		<View style={{ flex: 1 }}>
			<SettingsScreen refreshing={refreshing} onRefresh={handleRefresh}>
				<Field
					icon="location-outline"
					label="Voorkeurscampus of stad"
					value={value}
					onChangeText={setValue}
					placeholder="bv. Brugge"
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
					<PrimaryButton title="Locatie opslaan" onPress={handleSave} />
				</View>
			</View>
		</View>
	);
}

const styles = StyleSheet.create({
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
