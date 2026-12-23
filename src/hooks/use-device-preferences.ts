import AsyncStorage from "@react-native-async-storage/async-storage";
import { useCallback, useEffect, useState } from "react";

export type ThemeMode = "light" | "dark" | "system";

export interface DevicePreferences {
	themeMode: ThemeMode;
	locationEnabled: boolean;
	preferredLocation: string;
}

const STORAGE_KEYS = {
	themeMode: "@app/theme_mode",
	locationEnabled: "@app/location_enabled",
	preferredLocation: "@app/preferred_location",
} as const;

const DEFAULT_PREFS: DevicePreferences = {
	themeMode: "system",
	locationEnabled: true,
	preferredLocation: "Brugge",
};

export function useDevicePreferences() {
	const [prefs, setPrefs] = useState<DevicePreferences>(DEFAULT_PREFS);
	const [loadingPrefs, setLoadingPrefs] = useState(true);

	useEffect(() => {
		let active = true;

		(async () => {
			try {
				const [themeRaw, locEnabledRaw, prefLocRaw] = await Promise.all([
					AsyncStorage.getItem(STORAGE_KEYS.themeMode),
					AsyncStorage.getItem(STORAGE_KEYS.locationEnabled),
					AsyncStorage.getItem(STORAGE_KEYS.preferredLocation),
				]);

				if (!active) return;

				const themeMode: ThemeMode =
					themeRaw === "light" || themeRaw === "dark" || themeRaw === "system"
						? themeRaw
						: DEFAULT_PREFS.themeMode;

				setPrefs({
					themeMode,
					locationEnabled:
						locEnabledRaw !== null
							? locEnabledRaw === "true"
							: DEFAULT_PREFS.locationEnabled,
					preferredLocation: prefLocRaw ?? DEFAULT_PREFS.preferredLocation,
				});
			} finally {
				if (active) setLoadingPrefs(false);
			}
		})();

		return () => {
			active = false;
		};
	}, []);

	const setThemeMode = useCallback(async (themeMode: ThemeMode) => {
		setPrefs((prev) => ({ ...prev, themeMode }));
		await AsyncStorage.setItem(STORAGE_KEYS.themeMode, themeMode);
	}, []);

	const setLocationEnabled = useCallback(async (locationEnabled: boolean) => {
		setPrefs((prev) => ({ ...prev, locationEnabled }));
		await AsyncStorage.setItem(
			STORAGE_KEYS.locationEnabled,
			String(locationEnabled),
		);
	}, []);

	const setPreferredLocation = useCallback(
		async (preferredLocation: string) => {
			setPrefs((prev) => ({ ...prev, preferredLocation }));
			await AsyncStorage.setItem(
				STORAGE_KEYS.preferredLocation,
				preferredLocation,
			);
		},
		[],
	);

	return {
		prefs,
		loadingPrefs,
		setThemeMode,
		setLocationEnabled,
		setPreferredLocation,
	};
}
