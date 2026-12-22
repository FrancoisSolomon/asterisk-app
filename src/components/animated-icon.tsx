import * as SplashScreen from "expo-splash-screen";
import { useEffect, useState } from "react";
import { StyleSheet, View, useColorScheme } from "react-native";
import Animated, {
	Easing,
	Keyframe,
	runOnJS,
	useAnimatedProps,
	useSharedValue,
	withTiming,
} from "react-native-reanimated";
import Svg, { Circle, ClipPath, Defs, Path } from "react-native-svg";

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

const ASTERISK_PATH =
	"M 406 630 L 400 622 L 392 614 L 382 607 L 370 601 L 363 596 L 352 591 L 350 589 L 339 584 L 328 577 L 282 554 L 273 551 L 270 551 L 265 549 L 261 549 L 260 548 L 255 548 L 254 547 L 229 546 L 228 547 L 220 547 L 219 548 L 208 549 L 207 550 L 200 551 L 185 556 L 159 569 L 142 580 L 121 591 L 116 595 L 113 596 L 101 604 L 92 608 L 87 612 L 66 624 L 44 642 L 33 654 L 19 674 L 14 684 L 14 686 L 11 691 L 11 693 L 9 696 L 6 705 L 6 708 L 4 713 L 3 723 L 2 724 L 2 754 L 3 755 L 3 760 L 4 761 L 4 765 L 6 770 L 6 774 L 9 780 L 11 788 L 17 801 L 21 806 L 26 815 L 33 824 L 44 835 L 65 850 L 82 858 L 88 860 L 91 860 L 98 863 L 108 864 L 109 865 L 116 865 L 117 866 L 140 866 L 141 865 L 148 865 L 149 864 L 158 863 L 180 856 L 206 843 L 229 827 L 238 822 L 253 811 L 259 808 L 268 801 L 271 800 L 282 792 L 285 791 L 288 788 L 294 785 L 297 782 L 300 781 L 305 777 L 308 776 L 311 773 L 323 766 L 341 753 L 344 752 L 361 740 L 364 739 L 383 725 L 396 712 L 401 704 L 404 701 L 410 689 L 413 680 L 413 676 L 414 675 L 414 652 L 413 651 L 413 646 L 411 640 Z M 909 234 L 897 228 L 893 225 L 891 225 L 876 218 L 873 218 L 872 217 L 869 217 L 868 216 L 865 216 L 856 213 L 852 213 L 851 212 L 844 212 L 843 211 L 820 211 L 819 212 L 804 213 L 803 214 L 788 217 L 779 220 L 776 222 L 774 222 L 751 234 L 736 244 L 733 247 L 730 248 L 721 255 L 699 269 L 696 272 L 671 288 L 668 291 L 652 301 L 649 304 L 627 318 L 624 321 L 605 333 L 602 336 L 577 352 L 574 355 L 552 369 L 535 383 L 524 394 L 514 406 L 505 419 L 495 439 L 492 448 L 491 455 L 490 456 L 489 467 L 488 468 L 488 480 L 489 481 L 489 487 L 490 488 L 491 495 L 494 504 L 503 519 L 515 532 L 524 539 L 548 555 L 556 559 L 576 573 L 590 581 L 604 591 L 607 592 L 624 604 L 635 610 L 636 612 L 630 616 L 608 627 L 606 629 L 597 633 L 595 635 L 588 638 L 586 640 L 556 656 L 554 658 L 545 662 L 536 668 L 525 673 L 523 675 L 498 688 L 491 693 L 484 696 L 472 704 L 467 706 L 455 714 L 441 721 L 436 725 L 417 736 L 392 756 L 376 772 L 367 783 L 355 801 L 342 829 L 341 835 L 338 843 L 338 846 L 337 847 L 337 850 L 336 851 L 336 855 L 335 856 L 334 874 L 333 875 L 333 893 L 332 894 L 332 907 L 333 908 L 333 920 L 334 921 L 334 926 L 335 927 L 336 934 L 342 952 L 355 976 L 370 995 L 371 995 L 385 1009 L 398 1018 L 415 1027 L 417 1027 L 425 1031 L 431 1032 L 439 1035 L 447 1036 L 448 1037 L 457 1037 L 458 1038 L 477 1038 L 478 1037 L 487 1037 L 488 1036 L 497 1035 L 498 1034 L 501 1034 L 502 1033 L 505 1033 L 511 1031 L 535 1020 L 553 1008 L 573 989 L 582 977 L 591 962 L 591 960 L 596 951 L 597 946 L 599 943 L 599 940 L 602 932 L 603 923 L 604 922 L 604 916 L 605 915 L 605 769 L 604 768 L 605 767 L 618 774 L 629 782 L 632 783 L 656 799 L 667 805 L 678 813 L 683 815 L 688 819 L 702 827 L 705 830 L 713 834 L 721 840 L 724 841 L 729 845 L 744 853 L 746 855 L 770 865 L 773 865 L 782 868 L 786 868 L 787 869 L 791 869 L 792 870 L 799 870 L 800 871 L 826 871 L 827 870 L 833 870 L 834 869 L 844 868 L 845 867 L 852 866 L 867 861 L 888 851 L 899 844 L 914 832 L 930 815 L 941 799 L 950 780 L 955 765 L 956 758 L 957 757 L 958 745 L 959 744 L 959 717 L 958 716 L 958 709 L 957 708 L 957 704 L 953 692 L 953 689 L 951 686 L 947 674 L 944 670 L 939 659 L 927 643 L 915 631 L 914 631 L 908 625 L 890 613 L 864 600 L 862 598 L 838 586 L 836 584 L 825 579 L 823 577 L 808 570 L 806 568 L 793 562 L 791 560 L 778 554 L 776 552 L 771 550 L 768 547 L 770 545 L 772 545 L 798 532 L 800 530 L 806 528 L 822 520 L 824 518 L 828 517 L 834 513 L 842 509 L 844 509 L 846 507 L 895 483 L 897 481 L 912 473 L 931 458 L 942 446 L 954 429 L 961 416 L 961 414 L 964 409 L 965 404 L 967 401 L 967 398 L 970 392 L 972 379 L 973 378 L 973 372 L 974 371 L 974 338 L 973 337 L 973 332 L 972 331 L 970 318 L 965 303 L 961 296 L 961 294 L 955 282 L 939 260 L 925 246 Z M 603 59 L 583 37 L 571 27 L 557 18 L 545 12 L 543 12 L 538 9 L 529 6 L 526 6 L 517 3 L 513 3 L 512 2 L 499 1 L 498 0 L 481 0 L 480 1 L 463 2 L 462 3 L 458 3 L 457 4 L 454 4 L 453 5 L 450 5 L 446 7 L 443 7 L 437 9 L 418 18 L 413 22 L 404 27 L 393 36 L 373 57 L 360 77 L 352 93 L 349 104 L 347 107 L 344 121 L 343 122 L 342 132 L 341 133 L 341 140 L 340 141 L 340 296 L 338 301 L 330 297 L 318 289 L 313 287 L 306 282 L 301 280 L 294 275 L 289 273 L 282 268 L 277 266 L 272 262 L 260 256 L 253 251 L 246 248 L 229 237 L 215 230 L 213 228 L 209 227 L 202 223 L 190 219 L 183 218 L 182 217 L 178 217 L 172 215 L 165 215 L 164 214 L 140 214 L 139 215 L 126 216 L 125 217 L 112 219 L 100 223 L 90 228 L 88 228 L 68 239 L 47 255 L 47 256 L 32 271 L 26 281 L 23 284 L 17 296 L 15 298 L 11 307 L 11 309 L 9 312 L 9 314 L 7 317 L 6 323 L 4 327 L 4 331 L 3 332 L 2 341 L 1 342 L 1 349 L 0 350 L 0 370 L 1 371 L 2 384 L 3 385 L 3 389 L 4 390 L 4 393 L 6 397 L 7 403 L 9 406 L 11 413 L 16 422 L 16 424 L 21 431 L 22 434 L 35 452 L 56 472 L 84 490 L 93 494 L 114 507 L 136 518 L 138 518 L 141 520 L 150 523 L 158 524 L 159 525 L 164 525 L 165 526 L 194 526 L 195 525 L 205 524 L 206 523 L 209 523 L 210 522 L 213 522 L 222 519 L 250 505 L 274 490 L 295 479 L 314 467 L 321 464 L 328 459 L 345 450 L 355 443 L 362 440 L 367 436 L 372 434 L 384 426 L 396 420 L 401 416 L 415 409 L 432 398 L 441 394 L 465 379 L 472 376 L 484 368 L 500 360 L 512 352 L 526 345 L 533 340 L 540 337 L 545 333 L 565 322 L 589 304 L 603 289 L 605 285 L 608 282 L 615 269 L 617 267 L 622 256 L 628 238 L 630 225 L 631 224 L 632 207 L 633 206 L 633 145 L 632 144 L 631 127 L 630 126 L 628 113 L 620 89 L 614 77 L 612 75 Z";

// Totale duur: 1250ms reveal + 650ms hold + 700ms fade = 2600ms
const TOTAL_DURATION = 2600;

const fadeOutKeyframe = new Keyframe({
	0: { opacity: 1 },
	73: { opacity: 1 }, // ~1900ms (1250ms + 650ms)
	100: {
		opacity: 0,
		easing: Easing.inOut(Easing.quad),
	},
});

const iconScaleKeyframe = new Keyframe({
	0: { transform: [{ scale: 0.88 }] },
	38.5: {
		transform: [{ scale: 1 }], // ~1000ms
		easing: Easing.out(Easing.back(1.5)),
	},
	100: { transform: [{ scale: 1 }] },
});

export function AnimatedSplashOverlay() {
	const colorScheme = useColorScheme();
	const [animate, setAnimate] = useState(false);
	const [visible, setVisible] = useState(true);

	const radius = useSharedValue(0);

	useEffect(() => {
		if (!animate) return;

		radius.value = withTiming(760, {
			duration: 1250,
			easing: Easing.inOut(Easing.cubic),
		});
	}, [animate, radius]);

	const animatedCircleProps = useAnimatedProps(() => ({
		r: radius.value,
	}));

	if (!visible) return null;

	const backgroundColor = colorScheme === "dark" ? "#0a0a0a" : "#ffffff";
	const fillColor = colorScheme === "dark" ? "#4f7cff" : "#193cb8";

	const asteriskSvg = (
		<Svg width={144} height={153} viewBox="0 0 975 1039" fill="none">
			<Defs>
				<ClipPath id="asterisk-reveal">
					<AnimatedCircle
						cx="487.5"
						cy="519.5"
						animatedProps={animatedCircleProps}
					/>
				</ClipPath>
			</Defs>
			<Path
				clipPath="url(#asterisk-reveal)"
				d={ASTERISK_PATH}
				fill={fillColor}
				fillRule="evenodd"
			/>
		</Svg>
	);

	return animate ? (
		<Animated.View
			entering={fadeOutKeyframe
				.duration(TOTAL_DURATION)
				.withCallback((finished) => {
					"worklet";
					if (finished) {
						runOnJS(setVisible)(false);
					}
				})}
			style={[styles.splashOverlay, { backgroundColor }]}
			accessibilityLabel="Asterisk wordt geladen"
			accessibilityRole="progressbar"
		>
			<Animated.View entering={iconScaleKeyframe.duration(TOTAL_DURATION)}>
				{asteriskSvg}
			</Animated.View>
		</Animated.View>
	) : (
		<View
			onLayout={() => {
				SplashScreen.hideAsync().finally(() => {
					setAnimate(true);
				});
			}}
			style={[styles.splashOverlay, { backgroundColor }]}
		>
			{asteriskSvg}
		</View>
	);
}

interface AnimatedIconProps {
	size?: number;
	color?: string;
}

export function AnimatedIcon({ size = 128, color }: AnimatedIconProps) {
	const colorScheme = useColorScheme();
	const fillColor = color ?? (colorScheme === "dark" ? "#4f7cff" : "#193cb8");
	const height = size * (1039 / 975);

	return (
		<View style={[styles.iconContainer, { width: size, height }]}>
			<Svg width={size} height={height} viewBox="0 0 975 1039" fill="none">
				<Path d={ASTERISK_PATH} fill={fillColor} fillRule="evenodd" />
			</Svg>
		</View>
	);
}

const styles = StyleSheet.create({
	iconContainer: {
		justifyContent: "center",
		alignItems: "center",
	},
	splashOverlay: {
		...StyleSheet.absoluteFill,
		alignItems: "center",
		justifyContent: "center",
		zIndex: 99999,
	},
});
