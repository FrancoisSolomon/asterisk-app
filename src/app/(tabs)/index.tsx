import { useState } from "react";
import { Alert, Platform, Pressable, StyleSheet } from "react-native";
import * as Device from "expo-device";
import { SafeAreaView } from "react-native-safe-area-context";

import { AnimatedIcon } from "@/components/animated-icon";
import { HintRow } from "@/components/hint-row";
import { ThemedText } from "@/components/themed-text";
import { ThemedView } from "@/components/themed-view";
import { WebBadge } from "@/components/web-badge";
import { BottomTabInset, MaxContentWidth, Spacing } from "@/constants/theme";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/providers/auth-provider";

function getDevMenuHint() {
	if (Platform.OS === "web") {
		return <ThemedText type="small">use browser devtools</ThemedText>;
	}
	if (Device.isDevice) {
		return (
			<ThemedText type="small">
				shake device or press <ThemedText type="code">m</ThemedText> in terminal
			</ThemedText>
		);
	}
	const shortcut = Platform.OS === "android" ? "cmd+m (or ctrl+m)" : "cmd+d";
	return (
		<ThemedText type="small">
			press <ThemedText type="code">{shortcut}</ThemedText>
		</ThemedText>
	);
}

export default function HomeScreen() {
	const { session, profile } = useAuth();
	const [signingOut, setSigningOut] = useState(false);

	async function handleSignOut() {
		setSigningOut(true);
		const { error } = await supabase.auth.signOut();
		setSigningOut(false);
		if (error) Alert.alert("Uitloggen mislukt", error.message);
	}

	return (
		<ThemedView style={styles.container}>
			<SafeAreaView style={styles.safeArea}>
				<ThemedView style={styles.heroSection}>
					<AnimatedIcon />
					<ThemedText type="title" style={styles.title}>
						{profile?.display_name ? `Hoi, ${profile.display_name}` : "Home"}
					</ThemedText>
				</ThemedView>

				<ThemedView type="backgroundElement" style={styles.stepContainer}>
					<HintRow
						title="Account"
						hint={
							<ThemedText type="code">{session?.user.email ?? "-"}</ThemedText>
						}
					/>
					<HintRow
						title="Rol"
						hint={
							<ThemedText type="code">{profile?.role ?? "student"}</ThemedText>
						}
					/>
					<HintRow
						title="Faculteit"
						hint={
							<ThemedText type="code">{profile?.faculty ?? "geen"}</ThemedText>
						}
					/>
					<HintRow title="Dev tools" hint={getDevMenuHint()} />

					<Pressable
						style={[styles.logoutButton, signingOut && styles.disabled]}
						disabled={signingOut}
						onPress={handleSignOut}
					>
						<ThemedText style={styles.logoutText}>
							{signingOut ? "Bezig..." : "Uitloggen"}
						</ThemedText>
					</Pressable>
				</ThemedView>

				{Platform.OS === "web" && <WebBadge />}
			</SafeAreaView>
		</ThemedView>
	);
}

const styles = StyleSheet.create({
	container: { flex: 1, justifyContent: "center", flexDirection: "row" },
	safeArea: {
		flex: 1,
		paddingHorizontal: Spacing.four,
		alignItems: "center",
		gap: Spacing.three,
		paddingBottom: BottomTabInset + Spacing.three,
		maxWidth: MaxContentWidth,
	},
	heroSection: {
		alignItems: "center",
		justifyContent: "center",
		flex: 1,
		paddingHorizontal: Spacing.four,
		gap: Spacing.four,
	},
	title: { textAlign: "center" },
	stepContainer: {
		gap: Spacing.three,
		alignSelf: "stretch",
		paddingHorizontal: Spacing.three,
		paddingVertical: Spacing.four,
		borderRadius: Spacing.four,
	},
	logoutButton: {
		borderWidth: 1,
		borderColor: "#666",
		paddingVertical: 12,
		borderRadius: 10,
		alignItems: "center",
		marginTop: 4,
	},
	logoutText: { fontWeight: "600" },
	disabled: { opacity: 0.6 },
});
