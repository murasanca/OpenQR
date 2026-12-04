import Ionicons from '@expo/vector-icons/Ionicons';
import { BlurTargetView, BlurView } from 'expo-blur';
import type { BarcodeType, CameraType } from 'expo-camera';
import {
	CameraView,
	useCameraPermissions,
} from 'expo-camera';
import * as Clipboard from 'expo-clipboard';
import {
	GlassView,
	isGlassEffectAPIAvailable,
	isLiquidGlassAvailable,
} from 'expo-glass-effect';
import * as Haptics from 'expo-haptics';
import * as NavigationBar from 'expo-navigation-bar';
import { StatusBar } from 'expo-status-bar';
import {
	type ComponentRef,
	type ReactNode,
	type RefObject,
	useCallback,
	useEffect,
	useMemo,
	useRef,
	useState,
} from 'react';
import type { ImageSourcePropType, StyleProp, ViewStyle } from 'react-native';
import {
	Animated,
	AppState,
	Image,
	Keyboard,
	Linking,
	Platform,
	Pressable,
	ScrollView,
	Share,
	StyleSheet,
	Text,
	useWindowDimensions,
	View,
} from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';

type Action = 'copy' | 'link' | 'look' | 'search' | 'share';

const actions: { icon: keyof typeof Ionicons.glyphMap; value: Action }[] = [
	{ icon: 'copy-outline', value: 'copy' },
	{ icon: 'link-outline', value: 'link' },
	{ icon: 'eye-outline', value: 'look' },
	{ icon: 'search-outline', value: 'search' },
	{ icon: 'share-outline', value: 'share' },
];
const allBarcodeTypes =
{
	barcodeTypes: [
		'aztec',
		'codabar',
		'code128',
		'code39',
		'code93',
		'datamatrix',
		'ean13',
		'ean8',
		'itf14',
		'pdf417',
		'qr',
		'upc_a',
		'upc_e',
	] as BarcodeType[],
};
const CONTROL_SIZE = 64;
const DEMO_DATA = 'QR.MURASANCA.COM';
const DEMO_IMAGE = require('./assets/images/icon.png') as ImageSourcePropType;
const domain = /^((www\.)?([a-z0-9-]+\.)+[a-z]{2,})([/:?#][^\s]*)?$/i;
const LIQUID_GLASS_AVAILABLE = liquidGlassAvailable();
const scheme = /^[a-z][a-z0-9+.-]*:/i;

function liquidGlassAvailable()
{
	try
	{
		return isGlassEffectAPIAvailable() && isLiquidGlassAvailable();
	}
	catch
	{
		return false;
	}
}

function clean(value: string)
{
	return value.trim().replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '');
}

function search(value: string)
{
	return `https://www.google.com/search?q=${encodeURIComponent(value)}`;
}

function targets(value: string)
{
	const data = clean(value);

	if (!data)
	{
		return [];
	}

	if (scheme.test(data))
	{
		const separator = data.indexOf(':');
		return [data, `${data.slice(0, separator).toLowerCase()}${data.slice(separator)}`, search(data)];
	}

	if (domain.test(data))
	{
		return [`https://${data}`, search(data)];
	}

	return [search(data)];
}

async function openFirst(urls: string[])
{
	let lastError: unknown;

	for (const url of [...new Set(urls)])
	{
		try
		{
			await Linking.openURL(url);
			return;
		} catch (error)
		{
			lastError = error;
		}
	}

	throw lastError;
}

function GlassSurface(
{
	blurTarget,
	children,
	interactive = false,
	style,
	tintColor,
}:
{
	blurTarget: RefObject<ComponentRef<typeof View> | null>;
	children: ReactNode;
	interactive?: boolean;
	style?: StyleProp<ViewStyle>;
	tintColor?: string;
})
{
	if (LIQUID_GLASS_AVAILABLE)
	{
		return (
			<GlassView
				colorScheme="dark"
				glassEffectStyle="regular"
				isInteractive={interactive}
				style={style}
				tintColor={tintColor}
			>
				{children}
			</GlassView>
		);
	}

	return (
		<BlurView
			blurMethod="dimezisBlurView"
			blurTarget={blurTarget}
			intensity={8}
			style={style}
			tint="systemChromeMaterialDark"
		>
			{tintColor ? (
				<View
					pointerEvents="none"
					style={[
						StyleSheet.absoluteFill,
						{
							backgroundColor: tintColor,
						},
					]}
				/>
			) : null}
			{children}
		</BlurView>
	);
}

function GlassButton(
{
	blurTarget,
	disabled = false,
	icon,
	onPress,
}:
{
	blurTarget: RefObject<ComponentRef<typeof View> | null>;
	disabled?: boolean;
	icon: keyof typeof Ionicons.glyphMap;
	onPress: () => void;
})
{
	return (
		<GlassSurface
			blurTarget={blurTarget}
			interactive={!disabled}
			style={styles.glassButton}
		>
			<Pressable
				accessibilityRole="button"
				disabled={disabled}
				onPress={onPress}
				onPressIn={() =>
				{
					void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
				}}
				style={({ pressed }) => [
					styles.glassButtonContent,
					{ opacity: disabled ? .4 : 1 },
					pressed && styles.glassButtonPressed,
				]}
			>
				<Ionicons color="white" name={icon} size={32} />
			</Pressable>
		</GlassSurface>
	);
}

function ActionControl(
{
	blurTarget,
	onCommit,
	selectedAction,
}:
{
	blurTarget: RefObject<ComponentRef<typeof View> | null>;
	onCommit: (action: Action) => void;
	selectedAction: Action;
})
{
	const selectedIndex = actions.findIndex((action) => action.value === selectedAction);
	const thumbX = useRef(new Animated.Value(CONTROL_SIZE * selectedIndex)).current;

	useEffect(() =>
	{
		Animated.spring(thumbX,
		{
			toValue: CONTROL_SIZE * selectedIndex,
			useNativeDriver: true,
		}).start();
	}, [selectedAction, selectedIndex, thumbX]);

	return (
		<GlassSurface
			blurTarget={blurTarget}
			interactive
			style={styles.actionShell}
			tintColor="rgba(255, 255, 255, 0)"
		>
			<Animated.View
				pointerEvents="none"
				style={[
					styles.actionThumb,
					{
						transform: [{ translateX: thumbX }],
					},
				]}
			/>
			{actions.map((action) => (
				<Pressable
					accessibilityRole="button"
					key={action.value}
					onPress={() =>
					{
						void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
						onCommit(action.value);
					}}
					style={({ pressed }) => [styles.actionItem, pressed && styles.actionItemPressed]}
				>
					<Ionicons color="white" name={action.icon} size={25} />
				</Pressable>
			))}
		</GlassSurface>
	);
}

function Result(
{
	blurTarget,
	data,
	demo = false,
	onDemoImageLoad,
	resultProgress,
}:
{
	blurTarget: RefObject<ComponentRef<typeof View> | null>;
	data: string;
	demo?: boolean;
	onDemoImageLoad?: () => void;
	resultProgress: Animated.Value;
})
{
	const { height, width } = useWindowDimensions();
	const portrait = height >= width;
	const scrollOffset = useRef(new Animated.Value(0)).current;
	const size = {
		height: !demo && portrait ? 309.12 : 192,
		width: !demo && !portrait ? 309.12 : 192,
	};
	const animation = { transform: [{ scale: resultProgress }] };
	const scrollAnimation = useMemo(() => ({
		scroll: Animated.event(
			[{ nativeEvent: { contentOffset: { y: scrollOffset } } }],
			{ useNativeDriver: true },
		),
		// Keep scaling around the window center, even when the content is scrolled.
		translateY: Animated.multiply(Animated.subtract(1, resultProgress), scrollOffset),
	}), [resultProgress, scrollOffset]);
	const text = (
		<Text selectable style={styles.resultText}>
			{data}
		</Text>
	);
	const content = Platform.OS === 'ios' ? (
		<Animated.ScrollView
			keyboardShouldPersistTaps="always"
			onScroll={scrollAnimation.scroll}
			scrollEventThrottle={16}
			showsHorizontalScrollIndicator={false}
			showsVerticalScrollIndicator={false}
		>
			<Animated.View
				style={[
					styles.resultContent,
					{
						minHeight: size.height,
						transform: [
							{ translateY: scrollAnimation.translateY },
							{ scale: resultProgress },
						],
						transformOrigin: ['50%', size.height / 2, 0],
					},
				]}
			>
				{text}
			</Animated.View>
		</Animated.ScrollView>
	) : (
		<ScrollView
			contentContainerStyle={styles.resultContent}
			keyboardShouldPersistTaps="always"
			showsHorizontalScrollIndicator={false}
			showsVerticalScrollIndicator={false}
		>
			{text}
		</ScrollView>
	);

	return (
		<View pointerEvents="box-none" style={size}>
			<Animated.View
				pointerEvents="none"
				style={[StyleSheet.absoluteFill, styles.resultFrame, animation]}
			>
				<GlassSurface blurTarget={blurTarget} interactive style={styles.resultGlass}>
					{demo ? (
						<Image
							fadeDuration={0}
							onLoad={onDemoImageLoad}
							resizeMode="cover"
							source={DEMO_IMAGE}
							style={styles.demoIcon}
						/>
					) : null}
				</GlassSurface>
			</Animated.View>
			<Animated.View
				collapsable={false}
				style={[
					StyleSheet.absoluteFill,
					styles.resultFrame,
					styles.resultForeground,
					Platform.OS !== 'ios' && animation,
				]}
			>
				{content}
			</Animated.View>
		</View>
	);
}

function DemoResult(
{
	blurTarget,
	resultProgress,
	visible,
}:
{
	blurTarget: RefObject<ComponentRef<typeof View> | null>;
	resultProgress: Animated.Value;
	visible: boolean;
})
{
	const [imageReady, setImageReady] = useState(false);
	const shown = visible && imageReady;

	return (
		<View
			accessibilityElementsHidden={!shown}
			importantForAccessibility={shown ? 'auto' : 'no-hide-descendants'}
			pointerEvents={shown ? 'box-none' : 'none'}
			style={[styles.center, !shown && styles.demoHidden]}
		>
			<Result
				blurTarget={blurTarget}
				data={DEMO_DATA}
				demo
				onDemoImageLoad={() => setImageReady(true)}
				resultProgress={resultProgress}
			/>
		</View>
	);
}

function Scanner(
{
	blurTarget,
	cameraPermissionGranted,
	data,
	demoVisible,
	onRequestCameraPermission,
	resultProgress,
}:
{
	blurTarget: RefObject<ComponentRef<typeof View> | null>;
	cameraPermissionGranted: boolean;
	data: string | null;
	demoVisible: boolean;
	onRequestCameraPermission: () => void;
	resultProgress: Animated.Value;
})
{
	const opacity = useRef(new Animated.Value(0)).current;

	useEffect(() =>
	{
		opacity.stopAnimation();
		opacity.setValue(0);

		if (data)
		{
			return;
		}

		const animation = Animated.loop(
			Animated.sequence([
				Animated.timing(opacity, { duration: 1024, toValue: .4, useNativeDriver: true }),
				Animated.timing(opacity, { duration: 1024, toValue: 0, useNativeDriver: true }),
			]),
		);
		animation.start();
		return () => animation.stop();
	}, [data, opacity]);

	if (demoVisible)
	{
		return null;
	}

	if (!data)
	{
		if (!cameraPermissionGranted)
		{
			return (
				<GlassSurface blurTarget={blurTarget} interactive style={styles.permissionSurface}>
					<Pressable
						accessibilityRole="button"
						onPress={() =>
						{
							void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
							onRequestCameraPermission();
						}}
						style={({ pressed }) => [
							styles.permissionButton,
							pressed && styles.glassButtonPressed,
						]}
					>
						<Ionicons color="white" name="camera-outline" size={64} />
					</Pressable>
				</GlassSurface>
			);
		}

		return (
			<Animated.View pointerEvents="none" style={{ opacity }}>
				<Ionicons color="white" name="scan-outline" size={192} />
			</Animated.View>
		);
	}

	return (
		<Result
			blurTarget={blurTarget}
			data={data}
			resultProgress={resultProgress}
		/>
	);
}

function CameraScreen()
{
	const active = useRef(AppState.currentState);
	const [appState, setAppState] = useState(AppState.currentState);
	const blurTarget = useRef<ComponentRef<typeof View>>(null);
	const [cameraReady, setCameraReady] = useState(false);
	const [cameraSwitchAvailable, setCameraSwitchAvailable] = useState(true);
	const closing = useRef(false);
	const [demoVisible, setDemoVisible] = useState(false);
	const [facing, setFacing] = useState<CameraType>('back');
	const handling = useRef(false);
	const insets = useSafeAreaInsets();
	const [permission, requestPermission] = useCameraPermissions();
	const permissionRequested = useRef(false);
	const [recentData, setRecentData] = useState<string[]>([]);
	const resultProgress = useRef(new Animated.Value(0)).current;
	const [scannedData, setScannedData] = useState<string | null>(null);
	const [selectedAction, setSelectedAction] = useState<Action>('look');
	const [torch, setTorch] = useState(false);

	useEffect(() =>
	{
		if (
			permissionRequested.current ||
			permission?.canAskAgain === false ||
			permission?.granted
		)
		{
			return;
		}

		permissionRequested.current = true;
		void requestPermission();
	}, [permission?.canAskAgain, permission?.granted, requestPermission]);

	useEffect(() =>
	{
		if (Platform.OS === 'android')
		{
			NavigationBar.NavigationBar.setHidden(true);
		}
	}, []);

	useEffect(() =>
	{
		const subscription = AppState.addEventListener('change', (state) =>
		{
			active.current = state;
			setAppState(state);
			handling.current = false;
			Keyboard.dismiss();

			if (state !== 'active')
			{
				setTorch(false);
			} else if (Platform.OS === 'android')
			{
				NavigationBar.NavigationBar.setHidden(true);
			}
		});

		return () => subscription.remove();
	}, []);

	useEffect(() =>
	{
		if (!scannedData)
		{
			return;
		}

		resultProgress.stopAnimation();
		resultProgress.setValue(0);
		Animated.timing(resultProgress,
		{
			duration: 256,
			toValue: 1,
			useNativeDriver: true,
		}).start();
	}, [demoVisible, resultProgress, scannedData]);

	const remember = useCallback((data: string) =>
	{
		setRecentData((values) => [data, ...values.filter((value) => value !== data)].slice(0, 8));
	}, []);

	const runAction = useCallback(async (action: Action, rawData: string) =>
	{
		const data = clean(rawData);
		if (!data)
		{
			return;
		}

		Keyboard.dismiss();

		if (action === 'copy')
		{
			await Clipboard.setStringAsync(data);
			return;
		}

		if (action === 'look')
		{
			return;
		}

		if (action === 'search')
		{
			await Linking.openURL(search(data));
			return;
		}

		if (action === 'share')
		{
			await Share.share({ message: data, url: domain.test(data) || scheme.test(data) ? data : undefined });
			return;
		}

		await openFirst(targets(data));
	}, []);

	const commitData = useCallback(
		(data: string, action = selectedAction) =>
		{
			const cleaned = clean(data);
			if (!cleaned)
			{
				return;
			}

			handling.current = true;
			remember(cleaned);
			setScannedData(cleaned);
			setTorch(false);
			void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
			runAction(action, cleaned).finally(() =>
			{
				handling.current = false;
			});
		},
		[remember, runAction, selectedAction],
	);

	const closeResult = useCallback(
		(onComplete: () => void) =>
		{
			closing.current = true;
			resultProgress.stopAnimation();
			Animated.timing(resultProgress,
			{
				duration: 256,
				toValue: 0,
				useNativeDriver: true,
			}).start(({ finished }) =>
			{
				if (!finished)
				{
					return;
				}

				closing.current = false;
				onComplete();
			});
		},
		[resultProgress],
	);

	const scan = useCallback(
		({ data }: { data: string }) =>
		{
			if (
				active.current !== 'active' ||
				closing.current ||
				handling.current ||
				(scannedData && !demoVisible)
			)
			{
				return;
			}

			const cleaned = clean(data);
			if (!cleaned)
			{
				return;
			}

			if (demoVisible)
			{
				handling.current = true;
				closeResult(() =>
				{
					setDemoVisible(false);
					commitData(cleaned);
				});
				return;
			}

			commitData(cleaned);
		},
		[closeResult, commitData, demoVisible, scannedData],
	);

	const recall = useCallback(() =>
	{
		if (handling.current || recentData.length === 0)
		{
			return;
		}

		const next = recentData[(1 + (scannedData ? recentData.indexOf(scannedData) : -1)) % recentData.length];
		if (next)
		{
			handling.current = true;
			setScannedData(next);
			setTorch(false);
			void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
			runAction(selectedAction, next).finally(() =>
			{
				handling.current = false;
			});
		}
	}, [recentData, runAction, scannedData, selectedAction]);

	const requestCamera = useCallback(() =>
	{
		if (permission?.canAskAgain === false)
		{
			void Linking.openSettings();
			return;
		}

		void requestPermission();
	}, [permission?.canAskAgain, requestPermission]);

	const chooseAction = useCallback(
		(action: Action) =>
		{
			setSelectedAction(action);
			if (scannedData && !handling.current)
			{
				handling.current = true;
				runAction(action, scannedData).finally(() =>
				{
					handling.current = false;
				});
			}
		},
		[runAction, scannedData],
	);

	const reset = useCallback(() =>
	{
		if (closing.current)
		{
			return;
		}

		const complete = () =>
		{
			handling.current = false;
			setDemoVisible(false);
			setScannedData(null);
			Keyboard.dismiss();
			setTorch(false);
		};

		if (scannedData)
		{
			handling.current = true;
			closeResult(complete);
			return;
		}

		complete();
	}, [closeResult, scannedData]);

	const toggleDemo = useCallback(() =>
	{
		if (demoVisible)
		{
			reset();
			return;
		}

		if (handling.current || scannedData)
		{
			return;
		}

		handling.current = true;
		setDemoVisible(true);
		setScannedData(DEMO_DATA);
		setTorch(false);
		void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
		runAction(selectedAction, DEMO_DATA).finally(() =>
		{
			handling.current = false;
		});
	}, [demoVisible, reset, runAction, scannedData, selectedAction]);

	const switchCamera = useCallback(() =>
	{
		setTorch(false);
		setFacing((value) => (value === 'back' ? 'front' : 'back'));
	}, []);

	const cameraActive = permission?.granted === true && appState === 'active';
	const flashAvailable = cameraActive && cameraReady && facing === 'back';

	return (
		<View style={styles.fill}>
			<StatusBar hidden />
			<BlurTargetView ref={blurTarget} style={StyleSheet.absoluteFill}>
				{permission?.granted ? (
					<CameraView
						active={cameraActive}
						animateShutter={false}
						barcodeScannerSettings={allBarcodeTypes}
						enableTorch={cameraActive && facing === 'back' && torch}
						facing={facing}
						onBarcodeScanned={cameraActive && (!scannedData || demoVisible) ? scan : undefined}
						onCameraReady={() => setCameraReady(true)}
						onMountError={() =>
						{
							setCameraReady(false);
							setTorch(false);
							if (facing === 'front')
							{
								setCameraSwitchAvailable(false);
								setFacing('back');
							}
						}}
						style={StyleSheet.absoluteFill}
					/>
				) : (
					<View style={StyleSheet.absoluteFill} />
				)}
			</BlurTargetView>

			{scannedData ? <Pressable onPress={reset} style={StyleSheet.absoluteFill} /> : null}

			<View
				pointerEvents="box-none"
				style={[
					styles.safeOverlay,
					{
						paddingBottom: Math.max(16, insets.bottom),
						paddingLeft: Math.max(16, insets.left),
						paddingRight: Math.max(16, insets.right),
						paddingTop: Math.max(16, insets.top),
					},
				]}
			>
				<View style={styles.topControls}>
					<View style={styles.topSlot}>
						<GlassButton
							blurTarget={blurTarget}
							disabled={!flashAvailable}
							icon={!flashAvailable ? 'flash-off-outline' : torch ? 'flash' : 'flash-outline'}
							onPress={() => setTorch((value) => !value)}
						/>
					</View>
					<View style={styles.topSlot}>
						{recentData.length === 0 ? (
							<GlassButton
								blurTarget={blurTarget}
								icon={demoVisible ? 'qr-code-sharp' : 'qr-code-outline'}
								onPress={toggleDemo}
							/>
						) : (
							<GlassButton blurTarget={blurTarget} icon="time-outline" onPress={recall} />
						)}
					</View>
					<View style={styles.topSlot}>
						<GlassButton
							blurTarget={blurTarget}
							disabled={!cameraSwitchAvailable || !permission?.granted}
							icon="camera-reverse-outline"
							onPress={switchCamera}
						/>
					</View>
				</View>

				<View pointerEvents="box-none" style={styles.center}>
					<DemoResult
						blurTarget={blurTarget}
						resultProgress={resultProgress}
						visible={demoVisible}
					/>
					<Scanner
						blurTarget={blurTarget}
						cameraPermissionGranted={permission?.granted === true}
						data={scannedData}
						demoVisible={demoVisible}
						onRequestCameraPermission={requestCamera}
						resultProgress={resultProgress}
					/>
				</View>

				<View style={styles.bottomControls}>
					<ActionControl
						blurTarget={blurTarget}
						onCommit={chooseAction}
						selectedAction={selectedAction}
					/>
				</View>
			</View>
		</View>
	);
}

export default function App()
{
	return (
		<SafeAreaProvider>
			<CameraScreen />
		</SafeAreaProvider>
	);
}

const styles = StyleSheet.create(
{
	actionItem:
	{
		alignItems: 'center',
		height: CONTROL_SIZE,
		justifyContent: 'center',
		width: CONTROL_SIZE,
		zIndex: 1,
	},
	actionItemPressed:
	{
		opacity: .8,
	},
	actionShell:
	{
		borderColor: 'rgba(255, 255, 255, .1)',
		borderRadius: 32,
		borderWidth: StyleSheet.hairlineWidth,
		flexDirection: 'row',
		height: CONTROL_SIZE,
		overflow: 'hidden',
		width: actions.length * CONTROL_SIZE,
	},
	actionThumb:
	{
		backgroundColor: 'rgba(255, 255, 255, .1)',
		borderColor: 'rgba(255, 255, 255, .1)',
		borderRadius: 32,
		borderWidth: 1,
		height: CONTROL_SIZE,
		position: 'absolute',
		width: CONTROL_SIZE,
	},
	bottomControls:
	{
		alignItems: 'center',
	},
	center:
	{
		alignItems: 'center',
		bottom: 0,
		justifyContent: 'center',
		left: 0,
		position: 'absolute',
		right: 0,
		top: 0,
	},
	controlPlaceholder:
	{
		height: 64,
		width: 64,
	},
	demoHidden:
	{
		opacity: 0,
	},
	demoIcon:
	{
		height: '100%',
		left: 0,
		opacity: .5,
		position: 'absolute',
		top: 0,
		width: '100%',
	},
	fill:
	{
		backgroundColor: 'black',
		flex: 1,
	},
	glassButton:
	{
		alignItems: 'center',
		borderColor: 'rgba(255, 255, 255, .2)',
		borderRadius: 32,
		borderWidth: StyleSheet.hairlineWidth,
		height: CONTROL_SIZE,
		justifyContent: 'center',
		overflow: 'hidden',
		width: CONTROL_SIZE,
	},
	glassButtonContent:
	{
		alignItems: 'center',
		borderRadius: 32,
		height: CONTROL_SIZE,
		justifyContent: 'center',
		width: CONTROL_SIZE,
	},
	glassButtonPressed:
	{
		backgroundColor: 'rgba(255, 255, 255, .1)',
	},
	permissionButton:
	{
		alignItems: 'center',
		height: 128,
		justifyContent: 'center',
		width: 128,
	},
	permissionSurface:
	{
		borderColor: 'rgba(255, 255, 255, .2)',
		borderRadius: 64,
		borderWidth: StyleSheet.hairlineWidth,
		height: 128,
		overflow: 'hidden',
		width: 128,
	},
	resultContent:
	{
		flexGrow: 1,
		justifyContent: 'center',
		padding: 8,
	},
	resultForeground:
	{
		zIndex: 1,
	},
	resultFrame:
	{
		borderRadius: 16,
		overflow: 'hidden',
	},
	resultGlass:
	{
		borderColor: 'rgba(255, 255, 255, .2)',
		borderRadius: 16,
		borderWidth: .1,
		flex: 1,
		overflow: 'hidden',
	},
	resultText:
	{
		color: 'white',
		fontSize: 16,
		lineHeight: 24,
		textAlign: 'center',
		textShadowColor: 'rgba(0, 0, 0, .8)',
		textShadowOffset: { height: 1, width: 0 },
		textShadowRadius: 4,
	},
	safeOverlay:
	{
		flex: 1,
		justifyContent: 'space-between',
	},
	topControls:
	{
		flexDirection: 'row',
		justifyContent: 'space-between',
		zIndex: 1,
	},
	topSlot:
	{
		alignItems: 'center',
		height: CONTROL_SIZE,
		justifyContent: 'center',
		width: CONTROL_SIZE,
	},
});
