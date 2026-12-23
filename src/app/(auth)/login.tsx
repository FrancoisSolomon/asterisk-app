import { Ionicons } from "@expo/vector-icons";
import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { Pressable, Text, View } from "react-native";

import {
	AuthScreen,
	ErrorText,
	Field,
	isEmail,
	PrimaryButton,
	TextLink,
} from "@/components/auth-ui";
import { useAuthTheme } from "@/hooks/use-auth-theme";
import { supabase } from "@/lib/supabase";

export default function Login() {
	const { c, font, space } = useAuthTheme();
	const { location } = useLocalSearchParams<{ location?: string }>();
	const [email, setEmail] = useState("");
	const [password, setPassword] = useState("");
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

			// Als je auth-provider op onAuthStateChange luistert, stuurt je root-guard je automatisch door;
			// anders kun je hier ook direct router.replace("/(tabs)") doen.
			router.replace("/(tabs)");
		} catch {
			setError("Inloggen is mislukt. Probeer het opnieuw.");
		} finally {
			setSubmitting(false);
		}
	};

	return (
		<AuthScreen title="Welkom terug!">
			{location ? (
				<Text style={{ color: c.mutedForeground, fontFamily: font }}>
					Log in om te reserveren bij: {location}
				</Text>
			) : null}
			<Field
				label="E-mail"
				value={email}
				onChangeText={setEmail}
				keyboardType="email-address"
				autoComplete="email"
			/>
			<Field
				label="Wachtwoord"
				secure
				value={password}
				onChangeText={setPassword}
				autoComplete="current-password"
				onSubmitEditing={submit}
			/>
			<View
				style={{
					flexDirection: "row",
					flexWrap: "wrap",
					justifyContent: "space-between",
					gap: space.sm,
				}}
			>
				<Pressable
					onPress={() => setRemember(!remember)}
					hitSlop={12}
					accessibilityRole="checkbox"
					accessibilityState={{ checked: remember }}
					accessibilityLabel="Onthoud mij"
					style={{ flexDirection: "row", alignItems: "center", gap: space.sm }}
				>
					<Ionicons
						name={remember ? "checkbox" : "square-outline"}
						size={20}
						color={remember ? c.primary : c.mutedForeground}
					/>
					<Text style={{ color: c.foreground, fontFamily: font }}>
						Onthoud mij
					</Text>
				</Pressable>
				<TextLink
					label="Wachtwoord vergeten?"
					onPress={() => router.push("/forgot-password")}
				/>
			</View>
			<ErrorText message={error} />
			<PrimaryButton
				label={submitting ? "Bezig met inloggen..." : "Inloggen"}
				onPress={submit}
				disabled={submitting}
			/>
			<TextLink
				prefix="Nog geen account?"
				label="Registreren"
				onPress={() => router.push("/register")}
			/>
		</AuthScreen>
	);
}
