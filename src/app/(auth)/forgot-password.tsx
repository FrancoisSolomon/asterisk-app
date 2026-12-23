import { useState } from "react";
import { Text } from "react-native";
import {
	AuthScreen,
	ErrorText,
	Field,
	isEmail,
	PrimaryButton,
} from "@/components/auth-ui";
import { useAuthTheme } from "@/hooks/use-auth-theme";

export default function ForgotPassword() {
	const { c, font } = useAuthTheme();
	const [email, setEmail] = useState("");
	const [error, setError] = useState("");
	const [sent, setSent] = useState(false);

	const submit = () => {
		if (!isEmail(email)) return setError("Vul een geldig e-mailadres in.");
		setError("");
		// TODO: verstuur de resetmail via je auth-provider en zet `sent` pas na succes.
		setSent(true);
	};

	return (
		<AuthScreen title="Wachtwoord vergeten?">
			<Text
				accessibilityLiveRegion="polite"
				style={{ color: c.mutedForeground, fontFamily: font }}
			>
				{sent
					? "Als dit adres bij ons bekend is, ontvang je een resetlink."
					: "Vul je e-mailadres in om een resetlink te ontvangen."}
			</Text>
			<Field
				label="E-mail"
				value={email}
				onChangeText={setEmail}
				keyboardType="email-address"
				autoComplete="email"
				onSubmitEditing={submit}
			/>
			<ErrorText message={error} />
			<PrimaryButton label="Stuur resetlink" onPress={submit} />
		</AuthScreen>
	);
}
