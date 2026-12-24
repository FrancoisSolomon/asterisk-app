import "@/global.css";

import { Platform } from "react-native";

export const Colors = {
	light: {
		text: "#252525",
		background: "#f5f5f5",
		backgroundElement: "#ececec",
		backgroundSelected: "#e0e0e0",
		textSecondary: "#6b6b6b",
		card: "#f5f5f5",
		cardForeground: "#252525",
		popover: "#f5f5f5",
		popoverForeground: "#252525",
		primary: "#193CB8",
		primaryForeground: "#eef2ff",
		secondary: "#e8ebf2",
		secondaryForeground: "#1e2433",
		muted: "#ececec",
		mutedForeground: "#6b6b6b",
		accent: "#e3e8f8",
		accentForeground: "#193CB8",
		destructive: "#c62828",
		border: "#dcdcdc",
		input: "#dcdcdc",
		ring: "#193CB8",
		chart1: "#93c5fd",
		chart2: "#3b82f6",
		chart3: "#2563eb",
		chart4: "#193CB8",
		chart5: "#122c8a",
		sidebar: "#efefef",
		sidebarForeground: "#252525",
		sidebarPrimary: "#193CB8",
		sidebarPrimaryForeground: "#eef2ff",
		sidebarAccent: "#e3e8f8",
		sidebarAccentForeground: "#193CB8",
		sidebarBorder: "#dcdcdc",
		sidebarRing: "#193CB8",
	},
	dark: {
		text: "#ececec",
		background: "#121212",
		backgroundElement: "#1c1c1c",
		backgroundSelected: "#2a2a2a",
		textSecondary: "#a1a1a1",
		card: "#171717",
		cardForeground: "#ececec",
		popover: "#191919",
		popoverForeground: "#ececec",
		primary: "#60a5fa",
		primaryForeground: "#111622",
		secondary: "#1e2636",
		secondaryForeground: "#dce4f2",
		muted: "#1c1c1c",
		mutedForeground: "#a1a1a1",
		accent: "#1b2848",
		accentForeground: "#dbeafe",
		destructive: "#e05252",
		border: "#2c2c2c",
		input: "#2c2c2c",
		ring: "#60a5fa",
		chart1: "#93c5fd",
		chart2: "#60a5fa",
		chart3: "#3b82f6",
		chart4: "#2563eb",
		chart5: "#193CB8",
		sidebar: "#151518",
		sidebarForeground: "#ececec",
		sidebarPrimary: "#60a5fa",
		sidebarPrimaryForeground: "#111622",
		sidebarAccent: "#1b2848",
		sidebarAccentForeground: "#dbeafe",
		sidebarBorder: "#2c2c2c",
		sidebarRing: "#60a5fa",
	},
} as const;

export type ThemeColor = keyof typeof Colors.light & keyof typeof Colors.dark;

export const Fonts = Platform.select({
	ios: {
		sans: "system-ui",
		serif: "ui-serif",
		rounded: "ui-rounded",
		mono: "ui-monospace",
	},
	default: {
		sans: "normal",
		serif: "serif",
		rounded: "normal",
		mono: "monospace",
	},
	web: {
		sans: "var(--font-display)",
		serif: "var(--font-serif)",
		rounded: "var(--font-rounded)",
		mono: "var(--font-mono)",
	},
});

export const Radius = {
	base: 10,
} as const;

export const Spacing = {
	half: 2,
	one: 4,
	two: 8,
	three: 16,
	four: 24,
	five: 32,
	six: 64,
} as const;

export const BottomTabInset = Platform.select({ ios: 50, android: 80 }) ?? 0;
export const MaxContentWidth = 800;
