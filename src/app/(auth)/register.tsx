import { router } from "expo-router";
import { useState } from "react";
import {
	AuthScreen,
	ErrorText,
	Field,
	isEmail,
	PrimaryButton,
	TextLink,
} from "@/components/auth-ui";

export default function Register() {
	const [name, setName] = useState("");
	const [email, setEmail] = useState("");
	const [password, setPassword] = useState("");
	const [confirm, setConfirm] = useState("");
	const [error, setError] = useState("");

	const submit = () => {
		if (!name.trim()) return setError("Vul je naam in.");
		if (!isEmail(email)) return setError("Vul een geldig e-mailadres in.");
		if (password.length < 8)
			return setError("Kies een wachtwoord van minstens 8 tekens.");
		if (password !== confirm)
			return setError("De wachtwoorden komen niet overeen.");
		setError("");
		// TODO: maak het account aan via je auth-provider.
	};

	return (
		<AuthScreen title="Registreer in enkele seconden.">
			<Field
				label="Naam of gebruikersnaam"
				value={name}
				onChangeText={setName}
				autoCapitalize="words"
				autoComplete="name"
			/>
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
				autoComplete="new-password"
			/>
			<Field
				label="Bevestig wachtwoord"
				secure
				value={confirm}
				onChangeText={setConfirm}
				autoComplete="new-password"
				onSubmitEditing={submit}
			/>
			<ErrorText message={error} />
			<PrimaryButton label="Registreren" onPress={submit} />
			<TextLink
				prefix="Al een account?"
				label="Inloggen"
				onPress={() => router.dismissTo("/login")}
			/>
		</AuthScreen>
	);
}
