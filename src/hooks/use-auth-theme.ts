import { Colors, Fonts, Radius, Spacing } from "@/constants/theme";
import { useColorScheme } from "@/hooks/use-color-scheme";

export function useAuthTheme() {
	const scheme = useColorScheme() === "dark" ? "dark" : "light";
	const withForeground = (colors: (typeof Colors)["light" | "dark"]) => ({
		...colors,
		foreground: colors.text,
	});

	return {
		c: withForeground(Colors[scheme]),
		dark: withForeground(Colors.dark),
		font: Fonts?.sans,
		radius: Radius,
		space: { sm: Spacing.two, md: Spacing.three, lg: Spacing.four },
	};
}
