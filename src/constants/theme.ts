import "@/global.css";

import { Platform } from "react-native";

export const Colors = {
	light: {
		text: "#252525",
		background: "#ffffff",
		backgroundElement: "#f5f5f5",
		backgroundSelected: "#e6e6e6",
		textSecondary: "#737373",
		card: "#ffffff",
		cardForeground: "#252525",
		popover: "#ffffff",
		popoverForeground: "#252525",
		primary: "#2563eb",
		primaryForeground: "#eff6ff",
		secondary: "#f4f4f5",
		secondaryForeground: "#27272a",
		muted: "#f5f5f5",
		mutedForeground: "#737373",
		accent: "#f5f5f5",
		accentForeground: "#262626",
		destructive: "#dc2626",
		border: "#e6e6e6",
		input: "#e6e6e6",
		ring: "#a1a1a1",
		chart1: "#93c5fd",
		chart2: "#3b82f6",
		chart3: "#2563eb",
		chart4: "#1d4ed8",
		chart5: "#1e40af",
		sidebar: "#fafafa",
		sidebarForeground: "#252525",
		sidebarPrimary: "#2563eb",
		sidebarPrimaryForeground: "#eff6ff",
		sidebarAccent: "#f5f5f5",
		sidebarAccentForeground: "#262626",
		sidebarBorder: "#e6e6e6",
		sidebarRing: "#a1a1a1",
	},
	dark: {
		text: "#fafafa",
		background: "#0a0a0a",
		backgroundElement: "#171717",
		backgroundSelected: "#262626",
		textSecondary: "#a3a3a3",
		card: "#111111",
		cardForeground: "#fafafa",
		popover: "#141414",
		popoverForeground: "#fafafa",
		primary: "#60a5fa",
		primaryForeground: "#090d16",
		secondary: "#1e293b",
		secondaryForeground: "#e2e8f0",
		muted: "#171717",
		mutedForeground: "#a3a3a3",
		accent: "#172554",
		accentForeground: "#dbeafe",
		destructive: "#ef4444",
		border: "#262626",
		input: "#262626",
		ring: "#60a5fa",
		chart1: "#93c5fd",
		chart2: "#60a5fa",
		chart3: "#3b82f6",
		chart4: "#2563eb",
		chart5: "#1d4ed8",
		sidebar: "#0e0e10",
		sidebarForeground: "#fafafa",
		sidebarPrimary: "#60a5fa",
		sidebarPrimaryForeground: "#090d16",
		sidebarAccent: "#172554",
		sidebarAccentForeground: "#dbeafe",
		sidebarBorder: "#262626",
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
