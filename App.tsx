import { Ionicons } from '@expo/vector-icons';
import { BlurTargetView, BlurView } from 'expo-blur';
import {
  CameraView,
  useCameraPermissions,
  type BarcodeType,
  type CameraType,
} from 'expo-camera';
import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import * as NavigationBar from 'expo-navigation-bar';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import {
  Animated,
  AppState,
  Keyboard,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
  type AppStateStatus,
} from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';

const allBarcodeTypes = {
  barcodeTypes: [
    'aztec',
    'ean13',
    'ean8',
    'qr',
    'pdf417',
    'upc_e',
    'datamatrix',
    'code39',
    'code93',
    'itf14',
    'codabar',
    'code128',
    'upc_a',
  ] as BarcodeType[],
};
const scheme = /^[a-z][a-z0-9+.-]*:/i;
const domain = /^((www\.)?([a-z0-9-]+\.)+[a-z]{2,})([/:?#][^\s]*)?$/i;
const SCAN_SIZE = 256;
const CONTROL_SIZE = 64;

type Action = 'copy' | 'link' | 'search' | 'share';

const actions: { icon: keyof typeof Ionicons.glyphMap; value: Action }[] = [
  { icon: 'copy-outline', value: 'copy' },
  { icon: 'link-outline', value: 'link' },
  { icon: 'search-outline', value: 'search' },
  { icon: 'share-outline', value: 'share' },
];
const ACTION_WIDTH = CONTROL_SIZE * actions.length;

function clean(value: string) {
  return value.trim().replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '');
}

function search(value: string) {
  return `https://www.google.com/search?q=${encodeURIComponent(value)}`;
}

function targets(value: string) {
  const data = clean(value);

  if (!data) {
    return [];
  }

  if (scheme.test(data)) {
    const separator = data.indexOf(':');
    return [data, `${data.slice(0, separator).toLowerCase()}${data.slice(separator)}`, search(data)];
  }

  if (domain.test(data)) {
    return [`https://${data}`, search(data)];
  }

  return [search(data)];
}

async function openFirst(urls: string[]) {
  let lastError: unknown;

  for (const url of [...new Set(urls)]) {
    try {
      await Linking.openURL(url);
      return;
    } catch (error) {
      lastError = error;
    }
  }

  throw lastError;
}

function GlassButton({
  icon,
  blurTarget,
  chrome = true,
  disabled = false,
  onPress,
  selected = false,
  size = CONTROL_SIZE,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  blurTarget: RefObject<View | null>;
  chrome?: boolean;
  disabled?: boolean;
  onPress: () => void;
  selected?: boolean;
  size?: number;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      onPressIn={() => {
        void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      }}
      style={({ pressed }) => [
        chrome ? styles.glassButton : styles.iconButton,
        {
          borderRadius: size / 2,
          height: size,
          opacity: disabled ? 0.4 : 1,
          width: size,
        },
        chrome && pressed && styles.glassButtonPressed,
        !chrome && pressed && styles.iconButtonPressed,
        chrome && selected && styles.glassButtonSelected,
      ]}
    >
      {chrome ? (
        <BlurView
          blurMethod="dimezisBlurView"
          blurTarget={blurTarget}
          intensity={selected ? 70 : 45}
          style={StyleSheet.absoluteFill}
          tint="systemChromeMaterialDark"
        />
      ) : null}
      <Ionicons color="white" name={icon} size={size * 0.46} />
    </Pressable>
  );
}

function ActionControl({
  blurTarget,
  onCommit,
  selectedAction,
}: {
  blurTarget: RefObject<View | null>;
  onCommit: (action: Action) => void;
  selectedAction: Action;
}) {
  const selectedIndex = actions.findIndex((action) => action.value === selectedAction);
  const thumbX = useRef(new Animated.Value(selectedIndex * CONTROL_SIZE)).current;

  useEffect(() => {
    Animated.spring(thumbX, {
      damping: 18,
      mass: 0.45,
      stiffness: 260,
      toValue: selectedIndex * CONTROL_SIZE,
      useNativeDriver: true,
    }).start();
  }, [selectedAction, selectedIndex, thumbX]);

  return (
    <View style={styles.actionShell}>
      <BlurView
        blurMethod="dimezisBlurView"
        blurTarget={blurTarget}
        intensity={55}
        style={StyleSheet.absoluteFill}
        tint="systemChromeMaterialDark"
      />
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
          onPress={() => {
            void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            onCommit(action.value);
          }}
          style={({ pressed }) => [styles.actionItem, pressed && styles.actionItemPressed]}
        >
          <Ionicons color="white" name={action.icon} size={25} />
        </Pressable>
      ))}
    </View>
  );
}

function Scanner({
  data,
  blurTarget,
}: {
  blurTarget: RefObject<View | null>;
  data: string | null;
}) {
  const opacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (data) {
      opacity.stopAnimation();
      opacity.setValue(0.5);
      return;
    }

    const animation = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, { duration: 900, toValue: 0.5, useNativeDriver: true }),
        Animated.timing(opacity, { duration: 900, toValue: 0, useNativeDriver: true }),
      ]),
    );
    animation.start();
    return () => animation.stop();
  }, [data, opacity]);

  if (!data) {
    return (
      <Animated.View pointerEvents="none" style={{ opacity }}>
        <Ionicons color="white" name="scan-outline" size={SCAN_SIZE} />
      </Animated.View>
    );
  }

  return (
    <View style={styles.resultFrame}>
      <BlurView
        blurMethod="dimezisBlurView"
        blurTarget={blurTarget}
        intensity={55}
        style={StyleSheet.absoluteFill}
        tint="systemChromeMaterialDark"
      />
      <ScrollView
        contentContainerStyle={styles.resultContent}
        keyboardShouldPersistTaps="always"
        persistentScrollbar
        showsVerticalScrollIndicator
      >
        <Text selectable style={styles.resultText}>
          {data}
        </Text>
      </ScrollView>
    </View>
  );
}

function CameraScreen() {
  const [permission, requestPermission] = useCameraPermissions();
  const [appState, setAppState] = useState<AppStateStatus>(AppState.currentState);
  const [selectedAction, setSelectedAction] = useState<Action>('copy');
  const [scannedData, setScannedData] = useState<string | null>(null);
  const [recentData, setRecentData] = useState<string[]>([]);
  const [facing, setFacing] = useState<CameraType>('back');
  const [torch, setTorch] = useState(false);
  const [cameraReady, setCameraReady] = useState(false);
  const [cameraSwitchAvailable, setCameraSwitchAvailable] = useState(true);
  const active = useRef(AppState.currentState);
  const handling = useRef(false);
  const blurTarget = useRef<View>(null);
  const insets = useSafeAreaInsets();

  useEffect(() => {
    requestPermission();
  }, [requestPermission]);

  useEffect(() => {
    if (Platform.OS === 'android') {
      NavigationBar.NavigationBar.setHidden(true);
    }
  }, []);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      active.current = state;
      setAppState(state);
      handling.current = false;
      Keyboard.dismiss();

      if (state !== 'active') {
        setTorch(false);
      } else if (Platform.OS === 'android') {
        NavigationBar.NavigationBar.setHidden(true);
      }
    });

    return () => subscription.remove();
  }, []);

  const remember = useCallback((data: string) => {
    setRecentData((values) => [data, ...values.filter((value) => value !== data)].slice(0, 5));
  }, []);

  const runAction = useCallback(async (action: Action, rawData: string) => {
    const data = clean(rawData);
    if (!data) {
      return;
    }

    if (action === 'copy') {
      Keyboard.dismiss();
      await Clipboard.setStringAsync(data);
      return;
    }

    Keyboard.dismiss();

    if (action === 'search') {
      await Linking.openURL(search(data));
      return;
    }

    if (action === 'share') {
      await Share.share({ message: data, url: scheme.test(data) || domain.test(data) ? data : undefined });
      return;
    }

    await openFirst(targets(data));
  }, []);

  const commitData = useCallback(
    (data: string, action = selectedAction) => {
      const cleaned = clean(data);
      if (!cleaned) {
        return;
      }

      handling.current = true;
      remember(cleaned);
      setScannedData(cleaned);
      setTorch(false);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      runAction(action, cleaned).finally(() => {
        handling.current = false;
      });
    },
    [remember, runAction, selectedAction],
  );

  const scan = useCallback(
    ({ data }: { data: string }) => {
      if (handling.current || active.current !== 'active' || scannedData) {
        return;
      }

      const cleaned = clean(data);
      if (!cleaned) {
        return;
      }

      commitData(cleaned);
    },
    [commitData, scannedData],
  );

  const recall = useCallback(() => {
    if (handling.current || recentData.length === 0) {
      return;
    }

    const index = scannedData ? recentData.indexOf(scannedData) : -1;
    const next = recentData[(index + 1) % recentData.length];
    if (next) {
      commitData(next);
    }
  }, [commitData, recentData, scannedData]);

  const chooseAction = useCallback(
    (action: Action) => {
      setSelectedAction(action);
      if (scannedData && !handling.current) {
        handling.current = true;
        runAction(action, scannedData).finally(() => {
          handling.current = false;
        });
      }
    },
    [runAction, scannedData],
  );
  const reset = useCallback(() => {
    handling.current = false;
    setScannedData(null);
    Keyboard.dismiss();
    setFacing('back');
    setTorch(false);
  }, []);

  const switchCamera = useCallback(() => {
    setTorch(false);
    setFacing((value) => (value === 'back' ? 'front' : 'back'));
  }, []);

  const cameraActive = permission?.granted && appState === 'active';
  const flashAvailable = cameraReady && facing === 'back';

  if (!permission?.granted) {
    return <View style={styles.fill} />;
  }

  return (
    <View style={styles.fill}>
      <StatusBar hidden />
      <BlurTargetView ref={blurTarget} style={StyleSheet.absoluteFill}>
        <CameraView
          active={cameraActive}
          animateShutter={false}
          barcodeScannerSettings={allBarcodeTypes}
          enableTorch={cameraActive && facing === 'back' && torch}
          facing={facing}
          onBarcodeScanned={cameraActive && !scannedData ? scan : undefined}
          onCameraReady={() => setCameraReady(true)}
          onMountError={() => {
            setCameraReady(false);
            setTorch(false);
            if (facing === 'front') {
              setCameraSwitchAvailable(false);
              setFacing('back');
            }
          }}
          style={StyleSheet.absoluteFill}
        />
      </BlurTargetView>

      {scannedData ? <Pressable onPress={reset} style={StyleSheet.absoluteFill} /> : null}

      <View
        pointerEvents="box-none"
        style={[
          styles.safeOverlay,
          {
            paddingBottom: Math.max(insets.bottom, 16),
            paddingLeft: Math.max(insets.left, 16),
            paddingRight: Math.max(insets.right, 16),
            paddingTop: Math.max(insets.top, 16),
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
            {recentData.length > 0 ? (
              <GlassButton blurTarget={blurTarget} icon="time-outline" onPress={recall} />
            ) : null}
          </View>
          <View style={styles.topSlot}>
            <GlassButton
              blurTarget={blurTarget}
              disabled={!cameraSwitchAvailable}
              icon="camera-reverse-outline"
              onPress={switchCamera}
            />
          </View>
        </View>

        <View pointerEvents="box-none" style={styles.center}>
          <Scanner blurTarget={blurTarget} data={scannedData} />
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

export default function App() {
  return (
    <SafeAreaProvider>
      <CameraScreen />
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  actionItem: {
    alignItems: 'center',
    height: CONTROL_SIZE,
    justifyContent: 'center',
    width: CONTROL_SIZE,
    zIndex: 1,
  },
  actionItemPressed: {
    opacity: 0.65,
  },
  actionShell: {
    borderColor: 'rgba(255, 255, 255, 0.3)',
    borderRadius: CONTROL_SIZE / 2,
    borderWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    height: CONTROL_SIZE,
    overflow: 'hidden',
    width: ACTION_WIDTH,
  },
  actionThumb: {
    backgroundColor: 'rgba(255, 255, 255, 0.24)',
    borderColor: 'rgba(255, 255, 255, 0.8)',
    borderRadius: CONTROL_SIZE / 2,
    borderWidth: 1.5,
    height: CONTROL_SIZE,
    left: 0,
    position: 'absolute',
    top: 0,
    width: CONTROL_SIZE,
  },
  bottomControls: {
    alignItems: 'center',
  },
  center: {
    alignItems: 'center',
    bottom: 0,
    justifyContent: 'center',
    left: 0,
    position: 'absolute',
    right: 0,
    top: 0,
  },
  controlPlaceholder: {
    height: 54,
    width: 54,
  },
  fill: {
    backgroundColor: 'black',
    flex: 1,
  },
  glassButton: {
    alignItems: 'center',
    borderColor: 'rgba(255, 255, 255, 0.3)',
    borderWidth: StyleSheet.hairlineWidth,
    justifyContent: 'center',
    overflow: 'hidden',
  },
  glassButtonPressed: {
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
  },
  glassButtonSelected: {
    backgroundColor: 'rgba(255, 255, 255, 0.24)',
    borderColor: 'rgba(255, 255, 255, 0.8)',
    borderWidth: 1.5,
  },
  iconButton: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconButtonPressed: {
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
  },
  resultContent: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: 18,
  },
  resultFrame: {
    borderColor: 'rgba(255, 255, 255, 0.6)',
    borderRadius: 28,
    borderWidth: 1,
    height: SCAN_SIZE,
    overflow: 'hidden',
    width: SCAN_SIZE,
  },
  resultText: {
    color: 'white',
    fontSize: 16,
    lineHeight: 22,
    textAlign: 'center',
    textShadowColor: 'rgba(0, 0, 0, 0.7)',
    textShadowOffset: { height: 1, width: 0 },
    textShadowRadius: 4,
  },
  safeOverlay: {
    flex: 1,
    justifyContent: 'space-between',
  },
  topControls: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    zIndex: 1,
  },
  topSlot: {
    alignItems: 'center',
    height: CONTROL_SIZE,
    justifyContent: 'center',
    width: CONTROL_SIZE,
  },
});
