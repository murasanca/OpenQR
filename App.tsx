import { CameraView, type BarcodeType, useCameraPermissions } from 'expo-camera';
import * as NavigationBar from 'expo-navigation-bar';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Animated,
  AppState,
  type AppStateStatus,
  Linking,
  Platform,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';

const qrOnly = { barcodeTypes: ['qr'] as BarcodeType[] };
const scheme = /^[a-z][a-z0-9+.-]*:/i;
const domain = /^((www\.)?([a-z0-9-]+\.)+[a-z]{2,})([/:?#][^\s]*)?$/i;
const scanHints = [
  'Point At A QR',
  'Keep The QR Visible',
  'Scan QR Instantly',
  'OpenQR Opens It',
];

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

function ScanHints({ visible }: { visible: boolean }) {
  const { height, width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [current, setCurrent] = useState(0);
  const opacity = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (!visible) {
      return;
    }

    let cancelled = false;
    let timeout: ReturnType<typeof setTimeout> | undefined;
    let animation: Animated.CompositeAnimation | undefined;

    const animate = () => {
      timeout = setTimeout(() => {
        animation = Animated.timing(opacity, {
          duration: 250,
          toValue: 0,
          useNativeDriver: true,
        });
        animation.start(({ finished }) => {
          if (!finished || cancelled) {
            return;
          }

          setCurrent((index) => (index + 1) % scanHints.length);
          animation = Animated.timing(opacity, {
            duration: 250,
            toValue: 1,
            useNativeDriver: true,
          });
          animation.start(({ finished: fadedIn }) => {
            if (fadedIn && !cancelled) {
              animate();
            }
          });
        });
      }, 1750);
    };

    animate();

    return () => {
      cancelled = true;
      if (timeout) {
        clearTimeout(timeout);
      }
      animation?.stop();
      opacity.setValue(1);
    };
  }, [opacity, visible]);

  if (!visible) {
    return null;
  }

  const shortSide = Math.min(width, height);
  const hintWidth = Math.min(shortSide * 0.8, 420);
  const hintHeight = 96;
  const safeCenterMin = insets.top + hintHeight / 2;
  const safeCenterMax = height - insets.bottom - hintHeight / 2;
  const centerY = Math.min(Math.max(height * 0.25, safeCenterMin), safeCenterMax);

  return (
    <View
      pointerEvents="none"
      style={[
        styles.hintContainer,
        {
          height: hintHeight,
          left: (width - hintWidth) / 2,
          top: centerY - hintHeight / 2,
          width: hintWidth,
        },
      ]}
    >
      <Animated.Text
        accessibilityElementsHidden
        style={[styles.hint, { opacity }]}
      >
        {scanHints[current]}
      </Animated.Text>
    </View>
  );
}

function CameraScreen() {
  const [permission, requestPermission] = useCameraPermissions();
  const [appState, setAppState] = useState<AppStateStatus>(AppState.currentState);
  const [hasCompletedFirstScan, setHasCompletedFirstScan] = useState(false);
  const active = useRef(AppState.currentState);
  const opening = useRef(false);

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
      opening.current = false;

      if (state === 'active' && Platform.OS === 'android') {
        NavigationBar.NavigationBar.setHidden(true);
      }
    });

    return () => subscription.remove();
  }, []);

  const open = useCallback(({ data }: { data: string }) => {
    if (opening.current || active.current !== 'active') {
      return;
    }

    const urls = targets(data);
    if (urls.length === 0) {
      return;
    }

    opening.current = true;
    setHasCompletedFirstScan(true);
    openFirst(urls).finally(() => {
      opening.current = false;
    });
  }, []);

  const cameraActive = permission?.granted && appState === 'active';

  if (!permission?.granted) {
    return <View style={styles.fill} />;
  }

  return (
    <>
      <StatusBar hidden />
      <CameraView
        active={cameraActive}
        animateShutter={false}
        barcodeScannerSettings={qrOnly}
        facing="back"
        onBarcodeScanned={cameraActive ? open : undefined}
        style={styles.fill}
      />
      <ScanHints visible={!hasCompletedFirstScan} />
    </>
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
  fill: {
    backgroundColor: 'black',
    flex: 1,
  },
  hint: {
    color: 'rgba(255, 255, 255, 0.5)',
    fontSize: 22,
    fontWeight: '600',
    left: 0,
    lineHeight: 28,
    position: 'absolute',
    right: 0,
    textAlign: 'center',
    textShadowColor: 'rgba(0, 0, 0, 0.5)',
    textShadowOffset: { height: 1, width: 0 },
    textShadowRadius: 5,
  },
  hintContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    position: 'absolute',
  },
});
