import { CameraView, type BarcodeType, useCameraPermissions } from 'expo-camera';
import * as NavigationBar from 'expo-navigation-bar';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, type AppStateStatus, Linking, Platform, StyleSheet, View } from 'react-native';

const qrOnly = { barcodeTypes: ['qr'] as BarcodeType[] };
const scheme = /^[a-z][a-z0-9+.-]*:/i;
const domain = /^((www\.)?([a-z0-9-]+\.)+[a-z]{2,})([/:?#][^\s]*)?$/i;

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

export default function App() {
  const [permission, requestPermission] = useCameraPermissions();
  const [appState, setAppState] = useState<AppStateStatus>(AppState.currentState);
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

    opening.current = true;
    openFirst(targets(data)).finally(() => {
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
    </>
  );
}

const styles = StyleSheet.create({
  fill: {
    backgroundColor: 'black',
    flex: 1,
  },
});
