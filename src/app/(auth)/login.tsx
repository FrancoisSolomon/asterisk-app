import { Ionicons } from "@expo/vector-icons";
import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import {
	ActivityIndicator,
	Image,
	KeyboardAvoidingView,
	Platform,
	Pressable,
	ScrollView,
	StyleSheet,
	Text,
	TextInput,
	useColorScheme,
	View,
} from "react-native";
import {
	SafeAreaView,
	useSafeAreaInsets,
} from "react-native-safe-area-context";

const LOGO_LIGHT = require("./primair-logo-blauw.png");
const LOGO_DARK = require("./primair-logo-wit.png");
import { Colors, MaxContentWidth, Radius, Spacing } from "@/constants/theme";
import { supabase } from "@/lib/supabase";

function isEmail(value: string): boolean {
	return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

export default function Login() {
	const insets = useSafeAreaInsets();
	const colorScheme = useColorScheme();
	const isDark = colorScheme === "dark";
	const theme = isDark ? Colors.dark : Colors.light;
	const { location } = useLocalSearchParams<{ location?: string }>();

	const [email, setEmail] = useState("");
	const [password, setPassword] = useState("");
	const [showPassword, setShowPassword] = useState(false);
	const [remember, setRemember] = useState(false);
	const [error, setError] = useState("");
	const [submitting, setSubmitting] = useState(false);

	const submit = async () => {
		const cleanEmail = email.trim();
		if (!isEmail(cleanEmail)) {
			return setError("Vul een geldig e-mailadres in.");
		}
		if (!password) {
			return setError("Vul je wachtwoord in.");
		}

		setError("");
		setSubmitting(true);

		try {
			const { error: authError } = await supabase.auth.signInWithPassword({
				email: cleanEmail,
				password,
			});

			if (authError) {
				setError(authError.message);
				return;
			}

			router.replace("/(tabs)");
		} catch {
			setError("Inloggen is mislukt. Probeer het opnieuw.");
		} finally {
			setSubmitting(false);
		}
	};

	return (
		<SafeAreaView
			style={[styles.safeArea, { backgroundColor: theme.background }]}
			edges={["top", "bottom"]}
		>
			<KeyboardAvoidingView
				style={styles.flex}
				behavior={Platform.OS === "ios" ? "padding" : undefined}
			>
				<ScrollView
					showsVerticalScrollIndicator={false}
					keyboardShouldPersistTaps="handled"
					contentContainerStyle={[
						styles.scrollContent,
						{
							paddingTop: Math.max(insets.top, Spacing.four),
							paddingBottom: Math.max(insets.bottom, 24) + 16,
						},
					]}
				>
					<View style={styles.container}>
						<View style={styles.hero}>
							<Image
								source={isDark ? LOGO_DARK : LOGO_LIGHT}
								style={styles.logo}
								resizeMode="contain"
								accessibilityLabel="Logo"
							/>
							<Text style={[styles.heading, { color: theme.text }]}>
								Welkom terug!
							</Text>
							<Text style={[styles.subtitle, { color: theme.textSecondary }]}>
								{location
									? `Log in om te reserveren bij: ${location}`
									: "Log in met je account om verder te gaan."}
							</Text>
						</View>

						<Text style={[styles.sectionTitle, { color: theme.textSecondary }]}>
							Accountgegevens
						</Text>

						<View style={styles.fieldGroup}>
							<View
								style={[
									styles.inputRow,
									{
										backgroundColor: theme.backgroundElement,
										borderColor: theme.border ?? "transparent",
									},
								]}
							>
								<Ionicons
									name="mail-outline"
									size={22}
									color={theme.mutedForeground}
									style={styles.icon}
								/>
								<TextInput
									value={email}
									onChangeText={(v) => {
										setEmail(v);
										if (error) setError("");
									}}
									placeholder="E-mailadres"
									placeholderTextColor={theme.textSecondary}
									keyboardType="email-address"
									autoCapitalize="none"
									autoCorrect={false}
									autoComplete="email"
									returnKeyType="next"
									style={[styles.input, { color: theme.text }]}
								/>
							</View>

							<View
								style={[
									styles.inputRow,
									{
										backgroundColor: theme.backgroundElement,
										borderColor: theme.border ?? "transparent",
									},
								]}
							>
								<Ionicons
									name="key-outline"
									size={22}
									color={theme.mutedForeground}
									style={styles.icon}
								/>
								<TextInput
									value={password}
									onChangeText={(v) => {
										setPassword(v);
										if (error) setError("");
									}}
									placeholder="Wachtwoord"
									placeholderTextColor={theme.textSecondary}
									secureTextEntry={!showPassword}
									autoCapitalize="none"
									autoCorrect={false}
									autoComplete="current-password"
									returnKeyType="go"
									onSubmitEditing={submit}
									style={[styles.input, { color: theme.text }]}
								/>
								<Pressable
									onPress={() => setShowPassword((prev) => !prev)}
									hitSlop={10}
									accessibilityRole="button"
									accessibilityLabel={
										showPassword ? "Wachtwoord verbergen" : "Wachtwoord tonen"
									}
									style={styles.trailingBtn}
								>
									<Ionicons
										name={showPassword ? "eye-off-outline" : "eye-outline"}
										size={20}
										color={theme.mutedForeground}
									/>
								</Pressable>
							</View>
						</View>

						<View style={styles.optionsRow}>
							<Pressable
								onPress={() => setRemember((prev) => !prev)}
								hitSlop={12}
								accessibilityRole="checkbox"
								accessibilityState={{ checked: remember }}
								accessibilityLabel="Onthoud mij"
								style={({ pressed }) => [
									styles.rememberRow,
									pressed && { backgroundColor: theme.backgroundElement },
								]}
							>
								<Ionicons
									name={remember ? "checkbox" : "square-outline"}
									size={22}
									color={remember ? theme.primary : theme.mutedForeground}
									style={styles.rememberIcon}
								/>
								<Text style={[styles.rememberText, { color: theme.text }]}>
									Onthoud mij
								</Text>
							</Pressable>

							<Pressable
								onPress={() => router.push("/forgot-password")}
								hitSlop={8}
								accessibilityRole="link"
								style={({ pressed }) => [
									styles.linkBtn,
									pressed && { opacity: 0.7 },
								]}
							>
								<Text style={[styles.linkText, { color: theme.primary }]}>
									Wachtwoord vergeten?
								</Text>
							</Pressable>
						</View>

						{error ? (
							<View
								style={[
									styles.errorBox,
									{ backgroundColor: theme.backgroundElement },
								]}
								accessibilityLiveRegion="polite"
							>
								<Ionicons
									name="alert-circle-outline"
									size={20}
									color={theme.destructive ?? "#dc2626"}
									style={styles.errorIcon}
								/>
								<Text
									style={[
										styles.errorText,
										{ color: theme.destructive ?? "#dc2626" },
									]}
								>
									{error}
								</Text>
							</View>
						) : null}

						<Pressable
							onPress={submit}
							disabled={submitting}
							accessibilityRole="button"
							style={({ pressed }) => [
								styles.primaryButton,
								{ backgroundColor: theme.primary },
								(pressed || submitting) && styles.primaryButtonPressed,
							]}
						>
							{submitting ? (
								<ActivityIndicator color={theme.primaryForeground} />
							) : (
								<Text
									style={[
										styles.primaryButtonText,
										{ color: theme.primaryForeground },
									]}
								>
									Inloggen
								</Text>
							)}
						</Pressable>

						<View style={styles.footerLinkRow}>
							<Text
								style={[styles.footerPrompt, { color: theme.textSecondary }]}
							>
								Nog geen account?
							</Text>
							<Pressable
								onPress={() => router.push("/register")}
								hitSlop={8}
								accessibilityRole="link"
								style={({ pressed }) => pressed && { opacity: 0.7 }}
							>
								<Text style={[styles.linkText, { color: theme.primary }]}>
									Registreren
								</Text>
							</Pressable>
						</View>
					</View>
				</ScrollView>
			</KeyboardAvoidingView>
		</SafeAreaView>
	);
}

const styles = StyleSheet.create({
	flex: { flex: 1 },
	safeArea: { flex: 1 },
	scrollContent: {
		flexGrow: 1,
		justifyContent: "center",
		paddingHorizontal: Spacing.two,
	},
	container: {
		width: "100%",
		maxWidth: MaxContentWidth,
		alignSelf: "center",
	},
	hero: {
		alignItems: "center",
		paddingBottom: Spacing.two,
		paddingHorizontal: Spacing.three,
		gap: Spacing.two,
	},
	logo: {
		width: 148,
		height: 52,
		marginBottom: Spacing.one,
	},
	heading: {
		fontSize: 22,
		fontWeight: "700",
		textAlign: "center",
	},
	subtitle: {
		fontSize: 15,
		textAlign: "center",
		lineHeight: 21,
	},
	sectionTitle: {
		fontSize: 14,
		paddingHorizontal: 12,
		marginTop: Spacing.four,
		marginBottom: Spacing.two,
	},
	fieldGroup: {
		gap: Spacing.two,
	},
	inputRow: {
		flexDirection: "row",
		alignItems: "center",
		minHeight: 50,
		paddingHorizontal: 12,
		borderRadius: Radius.base,
		borderWidth: StyleSheet.hairlineWidth,
	},
	icon: {
		width: 24,
		marginRight: 14,
		opacity: 0.6,
	},
	input: {
		flex: 1,
		fontSize: 17,
		fontWeight: "500",
		paddingVertical: 12,
	},
	trailingBtn: {
		paddingLeft: Spacing.two,
	},
	optionsRow: {
		flexDirection: "row",
		flexWrap: "wrap",
		alignItems: "center",
		justifyContent: "space-between",
		marginTop: Spacing.three,
		gap: Spacing.two,
	},
	rememberRow: {
		flexDirection: "row",
		alignItems: "center",
		minHeight: 42,
		paddingHorizontal: 12,
		borderRadius: Radius.base,
	},
	rememberIcon: {
		width: 24,
		marginRight: 14,
		opacity: 0.85,
	},
	rememberText: {
		fontSize: 15,
		fontWeight: "500",
	},
	linkBtn: {
		paddingHorizontal: 12,
		paddingVertical: Spacing.two,
	},
	linkText: {
		fontSize: 15,
		fontWeight: "600",
	},
	errorBox: {
		flexDirection: "row",
		alignItems: "center",
		marginTop: Spacing.three,
		paddingHorizontal: 12,
		paddingVertical: Spacing.three,
		borderRadius: Radius.base,
	},
	errorIcon: {
		marginRight: 10,
	},
	errorText: {
		flex: 1,
		fontSize: 14,
		fontWeight: "500",
	},
	primaryButton: {
		marginTop: Spacing.four,
		minHeight: 50,
		borderRadius: Radius.base,
		justifyContent: "center",
		alignItems: "center",
		paddingHorizontal: Spacing.four,
	},
	primaryButtonPressed: {
		opacity: 0.85,
	},
	primaryButtonText: {
		fontSize: 17,
		fontWeight: "600",
	},
	footerLinkRow: {
		flexDirection: "row",
		justifyContent: "center",
		alignItems: "center",
		gap: Spacing.one,
		marginTop: Spacing.four,
	},
	footerPrompt: {
		fontSize: 15,
	},
});
