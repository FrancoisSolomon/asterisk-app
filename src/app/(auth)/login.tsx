import { useState } from "react";
import { Alert, Pressable, StyleSheet, TextInput } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";

import { ThemedText } from "@/components/themed-text";
import { ThemedView } from "@/components/themed-view";
import { MaxContentWidth, Spacing } from "@/constants/theme";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/providers/auth-provider";

export default function LoginScreen() {
	const router = useRouter();
	const { refreshProfile } = useAuth();

	const [mode, setMode] = useState<"login" | "register">("login");
	const [email, setEmail] = useState("");
	const [password, setPassword] = useState("");
	const [displayName, setDisplayName] = useState("");
	const [faculty, setFaculty] = useState("");
	const [submitting, setSubmitting] = useState(false);

	async function handleLogin() {
		if (!email.trim() || !password) {
			Alert.alert("Velden ontbreken", "Vul je e-mailadres en wachtwoord in.");
			return;
		}

		setSubmitting(true);
		const { error } = await supabase.auth.signInWithPassword({
			email: email.trim(),
			password,
		});
		setSubmitting(false);

		if (error) {
			Alert.alert("Inloggen mislukt", error.message);
			return;
		}

		await refreshProfile();
		router.replace("/");
	}

	async function handleRegister() {
		if (!displayName.trim() || !email.trim() || !password) {
			Alert.alert(
				"Velden ontbreken",
				"Vul naam, e-mailadres en wachtwoord in.",
			);
			return;
		}

		setSubmitting(true);
		const { data, error } = await supabase.auth.signUp({
			email: email.trim(),
			password,
			options: {
				data: {
					display_name: displayName.trim(),
					faculty: faculty.trim() || null,
				},
			},
		});
		setSubmitting(false);

		if (error) {
			Alert.alert("Registreren mislukt", error.message);
			return;
		}

		if (data.session) {
			await refreshProfile();
			router.replace("/");
		} else {
			Alert.alert(
				"Bevestig je e-mail",
				"Controleer je inbox en log daarna in.",
			);
			setMode("login");
		}
	}

	return (
		<ThemedView style={styles.container}>
			<SafeAreaView style={styles.safeArea}>
				<ThemedText type="title" style={styles.title}>
					{mode === "login" ? "Inloggen" : "Account aanmaken"}
				</ThemedText>

				<ThemedView type="backgroundElement" style={styles.formCard}>
					{mode === "register" && (
						<>
							<TextInput
								placeholder="Weergavenaam (verplicht)"
								placeholderTextColor="#888"
								value={displayName}
								onChangeText={setDisplayName}
								style={styles.input}
							/>
							<TextInput
								placeholder="Faculteit (optioneel)"
								placeholderTextColor="#888"
								value={faculty}
								onChangeText={setFaculty}
								style={styles.input}
							/>
						</>
					)}

					<TextInput
						placeholder="E-mailadres"
						placeholderTextColor="#888"
						autoCapitalize="none"
						keyboardType="email-address"
						value={email}
						onChangeText={setEmail}
						style={styles.input}
					/>

					<TextInput
						placeholder="Wachtwoord"
						placeholderTextColor="#888"
						secureTextEntry
						value={password}
						onChangeText={setPassword}
						style={styles.input}
					/>

					<Pressable
						style={[styles.primaryButton, submitting && styles.disabled]}
						disabled={submitting}
						onPress={mode === "login" ? handleLogin : handleRegister}
					>
						<ThemedText style={styles.primaryButtonText}>
							{submitting
								? "Bezig..."
								: mode === "login"
									? "Inloggen"
									: "Registreren"}
						</ThemedText>
					</Pressable>

					<Pressable
						onPress={() => setMode(mode === "login" ? "register" : "login")}
					>
						<ThemedText type="small" style={styles.switchText}>
							{mode === "login"
								? "Nog geen account? Registreer hier"
								: "Al een account? Log in"}
						</ThemedText>
					</Pressable>
				</ThemedView>
			</SafeAreaView>
		</ThemedView>
	);
}

const styles = StyleSheet.create({
	container: { flex: 1, justifyContent: "center", flexDirection: "row" },
	safeArea: {
		flex: 1,
		justifyContent: "center",
		paddingHorizontal: Spacing.four,
		gap: Spacing.four,
		maxWidth: MaxContentWidth,
	},
	title: { textAlign: "center" },
	formCard: {
		width: "100%",
		gap: Spacing.three,
		paddingHorizontal: Spacing.three,
		paddingVertical: Spacing.four,
		borderRadius: Spacing.four,
	},
	input: {
		borderWidth: 1,
		borderColor: "#666",
		borderRadius: 10,
		paddingHorizontal: 12,
		paddingVertical: 10,
		color: "#fff",
	},
	primaryButton: {
		backgroundColor: "#111827",
		paddingVertical: 12,
		borderRadius: 10,
		alignItems: "center",
	},
	primaryButtonText: { color: "#fff", fontWeight: "600" },
	switchText: { textAlign: "center", opacity: 0.85 },
	disabled: { opacity: 0.6 },
});
