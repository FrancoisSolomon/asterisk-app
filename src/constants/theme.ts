/**
 * Below are the colors that are used in the app. The colors are defined in the light and dark mode.
 * There are many other ways to style your app. For example, [Nativewind](https://www.nativewind.dev/), [Tamagui](https://tamagui.dev/), [unistyles](https://unistyl.es/), etc.
 */

import "@/global.css";

import { Platform } from "react-native";

export const Colors = {
	light: {
		text: "#252525", // --foreground: oklch(0.145 0 0)
		background: "#ffffff", // --background: oklch(1 0 0)
		backgroundElement: "#f5f5f5", // --muted / --secondary (~oklch 0.97)
		backgroundSelected: "#e6e6e6", // --border (~oklch 0.922)
		textSecondary: "#737373", // --muted-foreground (~oklch 0.556)
		card: "#ffffff",
		cardForeground: "#252525",
		popover: "#ffffff",
		popoverForeground: "#252525",
		primary: "#2563eb", // --primary (~oklch 0.488 0.243 264.376)
		primaryForeground: "#eff6ff", // --primary-foreground (~oklch 0.97 0.014 254.604)
		secondary: "#f4f4f5",
		secondaryForeground: "#27272a",
		muted: "#f5f5f5",
		mutedForeground: "#737373",
		accent: "#f5f5f5",
		accentForeground: "#262626",
		destructive: "#dc2626", // --destructive (~oklch 0.577 0.245 27.325)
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
		text: "#fafafa", // --foreground: oklch(0.985 0 0)
		background: "#252525", // --background: oklch(0.145 0 0)
		backgroundElement: "#343434", // --card / --muted (~oklch 0.205–0.269)
		backgroundSelected: "#454545", // --accent / --secondary
		textSecondary: "#a1a1a1", // --muted-foreground (~oklch 0.708)
		card: "#343434",
		cardForeground: "#fafafa",
		popover: "#343434",
		popoverForeground: "#fafafa",
		primary: "#193cb8", // --primary: #193cb8
		primaryForeground: "#eff6ff",
		secondary: "#3f3f46",
		secondaryForeground: "#fafafa",
		muted: "#404040",
		mutedForeground: "#a1a1a1",
		accent: "#404040",
		accentForeground: "#fafafa",
		destructive: "#ef4444", // --destructive (~oklch 0.704 0.191 22.216)
		border: "rgba(255, 255, 255, 0.10)",
		input: "rgba(255, 255, 255, 0.15)",
		ring: "#737373",
		chart1: "#93c5fd",
		chart2: "#3b82f6",
		chart3: "#2563eb",
		chart4: "#1d4ed8",
		chart5: "#1e40af",
		sidebar: "#343434",
		sidebarForeground: "#fafafa",
		sidebarPrimary: "#3b82f6",
		sidebarPrimaryForeground: "#eff6ff",
		sidebarAccent: "#404040",
		sidebarAccentForeground: "#fafafa",
		sidebarBorder: "rgba(255, 255, 255, 0.10)",
		sidebarRing: "#737373",
	},
} as const;

export type ThemeColor = keyof typeof Colors.light & keyof typeof Colors.dark;

export const Fonts = Platform.select({
	ios: {
		/** iOS `UIFontDescriptorSystemDesignDefault` */
		sans: "system-ui",
		/** iOS `UIFontDescriptorSystemDesignSerif` */
		serif: "ui-serif",
		/** iOS `UIFontDescriptorSystemDesignRounded` */
		rounded: "ui-rounded",
		/** iOS `UIFontDescriptorSystemDesignMonospaced` */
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
	base: 10, // --radius: 0.625rem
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
