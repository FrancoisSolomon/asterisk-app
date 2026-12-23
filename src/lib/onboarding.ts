import AsyncStorage from "@react-native-async-storage/async-storage";

const ONBOARDING_KEY = "study_spots_onboarding_completed_v1";

export async function hasCompletedOnboarding(): Promise<boolean> {
	try {
		const value = await AsyncStorage.getItem(ONBOARDING_KEY);
		return value === "true";
	} catch {
		return false;
	}
}

export async function setOnboardingCompleted(completed = true): Promise<void> {
	try {
		await AsyncStorage.setItem(ONBOARDING_KEY, completed ? "true" : "false");
	} catch {
	}
}
