import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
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

import { SchoolDrawer, type SchoolOption } from "@/components/school-drawer";
import { Colors, MaxContentWidth, Radius, Spacing } from "@/constants/theme";
import { supabase } from "@/lib/supabase";

const LOGO_LIGHT = require("./primair-logo-blauw.png");
const LOGO_DARK = require("./primair-logo-wit.png");

function isEmail(value: string): boolean {
	return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

export default function RegisterStepAccount() {
	const insets = useSafeAreaInsets();
	const isDark = useColorScheme() === "dark";
	const theme = isDark ? Colors.dark : Colors.light;

	const [displayName, setDisplayName] = useState("");
	const [email, setEmail] = useState("");
	const [password, setPassword] = useState("");
	const [confirm, setConfirm] = useState("");
	const [school, setSchool] = useState<SchoolOption | null>(null);
	const [drawerOpen, setDrawerOpen] = useState(false);
	const [showPassword, setShowPassword] = useState(false);
	const [showConfirm, setShowConfirm] = useState(false);
	const [error, setError] = useState("");
	const [submitting, setSubmitting] = useState(false);

	const submit = async () => {
		const cleanName = displayName.trim();
		const cleanEmail = email.trim();

		if (!cleanName) return setError("Vul je volledige naam in.");
		if (!school) return setError("Selecteer een school.");
		if (!isEmail(cleanEmail)) return setError("Vul een geldig e-mailadres in.");
		if (password.length < 8)
			return setError("Kies een wachtwoord van minstens 8 tekens.");
		if (password !== confirm)
			return setError("De wachtwoorden komen niet overeen.");

		setError("");
		setSubmitting(true);

		try {
			const { data, error: signUpError } = await supabase.auth.signUp({
				email: cleanEmail,
				password,
				options: {
					data: {
						full_name: cleanName,
						school_id: school.id,
						school_name: school.name,
					},
				},
			});

			if (signUpError) {
				setError(signUpError.message);
				return;
			}

			if (data.user && data.session) {
				const { error: profileError } = await supabase.from("profiles").upsert(
					{
						id: data.user.id,
						display_name: cleanName,
						school: school.name,
						school_id: school.id,
					},
					{ onConflict: "id" },
				);

				if (profileError) {
					setError(profileError.message);
					return;
				}
			}

			router.replace("/(auth)/onboarding/preferences");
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
							<Text style={[styles.stepLabel, { color: theme.primary }]}>
								Stap 1 van 3
							</Text>
							<Text style={[styles.heading, { color: theme.text }]}>
								Account & school
							</Text>
							<Text style={[styles.subtitle, { color: theme.textSecondary }]}>
								Vul je basisgegevens in en kies je school.
							</Text>
						</View>

						<Text style={[styles.sectionTitle, { color: theme.textSecondary }]}>
							Profiel
						</Text>
						<View style={styles.fieldGroup}>
							<View
								style={[
									styles.inputRow,
									{
										backgroundColor: theme.backgroundElement,
										borderColor: theme.border,
									},
								]}
							>
								<Ionicons
									name="person-outline"
									size={22}
									color={theme.mutedForeground}
									style={styles.icon}
								/>
								<TextInput
									value={displayName}
									onChangeText={setDisplayName}
									placeholder="Volledige naam"
									placeholderTextColor={theme.textSecondary}
									autoCapitalize="words"
									style={[styles.input, { color: theme.text }]}
								/>
							</View>

							<Pressable
								onPress={() => setDrawerOpen(true)}
								accessibilityRole="button"
								style={[
									styles.inputRow,
									{
										backgroundColor: theme.backgroundElement,
										borderColor: theme.border,
									},
								]}
							>
								<Ionicons
									name="school-outline"
									size={22}
									color={theme.mutedForeground}
									style={styles.icon}
								/>
								<Text
									style={[
										styles.pickerText,
										{
											color: school ? theme.text : theme.textSecondary,
										},
									]}
									numberOfLines={1}
								>
									{school ? school.name : "Selecteer een school"}
								</Text>
								<Ionicons
									name="chevron-down"
									size={20}
									color={theme.mutedForeground}
								/>
							</Pressable>
						</View>

						<Text style={[styles.sectionTitle, { color: theme.textSecondary }]}>
							Inloggegevens
						</Text>
						<View style={styles.fieldGroup}>
							<View
								style={[
									styles.inputRow,
									{
										backgroundColor: theme.backgroundElement,
										borderColor: theme.border,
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
									onChangeText={setEmail}
									placeholder="E-mailadres"
									placeholderTextColor={theme.textSecondary}
									keyboardType="email-address"
									autoCapitalize="none"
									autoComplete="email"
									style={[styles.input, { color: theme.text }]}
								/>
							</View>

							<View
								style={[
									styles.inputRow,
									{
										backgroundColor: theme.backgroundElement,
										borderColor: theme.border,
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
									onChangeText={setPassword}
									placeholder="Wachtwoord (min. 8 tekens)"
									placeholderTextColor={theme.textSecondary}
									secureTextEntry={!showPassword}
									autoCapitalize="none"
									autoComplete="new-password"
									style={[styles.input, { color: theme.text }]}
								/>
								<Pressable
									onPress={() => setShowPassword((p) => !p)}
									hitSlop={10}
								>
									<Ionicons
										name={showPassword ? "eye-off-outline" : "eye-outline"}
										size={20}
										color={theme.mutedForeground}
									/>
								</Pressable>
							</View>

							<View
								style={[
									styles.inputRow,
									{
										backgroundColor: theme.backgroundElement,
										borderColor: theme.border,
									},
								]}
							>
								<Ionicons
									name="shield-checkmark-outline"
									size={22}
									color={theme.mutedForeground}
									style={styles.icon}
								/>
								<TextInput
									value={confirm}
									onChangeText={setConfirm}
									placeholder="Bevestig wachtwoord"
									placeholderTextColor={theme.textSecondary}
									secureTextEntry={!showConfirm}
									autoCapitalize="none"
									autoComplete="new-password"
									onSubmitEditing={submit}
									style={[styles.input, { color: theme.text }]}
								/>
								<Pressable
									onPress={() => setShowConfirm((p) => !p)}
									hitSlop={10}
								>
									<Ionicons
										name={showConfirm ? "eye-off-outline" : "eye-outline"}
										size={20}
										color={theme.mutedForeground}
									/>
								</Pressable>
							</View>
						</View>

						{error ? (
							<View
								style={[
									styles.errorBox,
									{ backgroundColor: theme.backgroundElement },
								]}
							>
								<Ionicons
									name="alert-circle-outline"
									size={20}
									color={theme.destructive}
									style={styles.errorIcon}
								/>
								<Text style={[styles.errorText, { color: theme.destructive }]}>
									{error}
								</Text>
							</View>
						) : null}

						<Pressable
							onPress={submit}
							disabled={submitting}
							style={({ pressed }) => [
								styles.primaryButton,
								{ backgroundColor: theme.primary },
								(pressed || submitting) && styles.pressed,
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
									Volgende stap
								</Text>
							)}
						</Pressable>

						<View style={styles.footerLinkRow}>
							<Text
								style={[styles.footerPrompt, { color: theme.textSecondary }]}
							>
								Al een account?
							</Text>
							<Pressable onPress={() => router.dismissTo("/login")}>
								<Text style={[styles.linkText, { color: theme.primary }]}>
									Inloggen
								</Text>
							</Pressable>
						</View>
					</View>
				</ScrollView>
			</KeyboardAvoidingView>

			<SchoolDrawer
				visible={drawerOpen}
				selectedId={school?.id ?? null}
				onClose={() => setDrawerOpen(false)}
				onSelect={setSchool}
			/>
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
	container: { width: "100%", maxWidth: MaxContentWidth, alignSelf: "center" },
	hero: {
		alignItems: "center",
		paddingBottom: Spacing.two,
		paddingHorizontal: Spacing.three,
		gap: Spacing.one,
	},
	logo: { width: 148, height: 52, marginBottom: Spacing.one },
	stepLabel: { fontSize: 13, fontWeight: "700" },
	heading: { fontSize: 22, fontWeight: "700", textAlign: "center" },
	subtitle: { fontSize: 15, textAlign: "center", lineHeight: 21 },
	sectionTitle: {
		fontSize: 14,
		paddingHorizontal: 12,
		marginTop: Spacing.four,
		marginBottom: Spacing.two,
	},
	fieldGroup: { gap: Spacing.two },
	inputRow: {
		flexDirection: "row",
		alignItems: "center",
		minHeight: 50,
		paddingHorizontal: 12,
		borderRadius: Radius.base,
		borderWidth: StyleSheet.hairlineWidth,
	},
	icon: { width: 24, marginRight: 14, opacity: 0.6 },
	input: { flex: 1, fontSize: 17, fontWeight: "500", paddingVertical: 12 },
	pickerText: { flex: 1, fontSize: 17, fontWeight: "500" },
	errorBox: {
		flexDirection: "row",
		alignItems: "center",
		marginTop: Spacing.three,
		paddingHorizontal: 12,
		paddingVertical: Spacing.three,
		borderRadius: Radius.base,
	},
	errorIcon: { marginRight: 10 },
	errorText: { flex: 1, fontSize: 14, fontWeight: "500" },
	primaryButton: {
		marginTop: Spacing.four,
		minHeight: 50,
		borderRadius: Radius.base,
		justifyContent: "center",
		alignItems: "center",
	},
	pressed: { opacity: 0.85 },
	primaryButtonText: { fontSize: 17, fontWeight: "600" },
	footerLinkRow: {
		flexDirection: "row",
		justifyContent: "center",
		gap: Spacing.one,
		marginTop: Spacing.four,
	},
	footerPrompt: { fontSize: 15 },
	linkText: { fontSize: 15, fontWeight: "600" },
});
