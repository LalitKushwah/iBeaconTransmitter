/**
 * iBeacon Transmitter App
 * Transmits iBeacon signals with background support
 */

import React from 'react';
import {
  SafeAreaView,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  View,
  Platform,
  Alert,
} from 'react-native';
import {useBeacon} from './src/hooks/useBeacon';
import BeaconControls from './src/components/BeaconControls';
import BeaconStatus from './src/components/BeaconStatus';

function App(): React.JSX.Element {
  const {
    isTransmitting,
    config,
    permissions,
    bluetoothState,
    error,
    isLoading,
    startTransmitting,
    stopTransmitting,
    updateConfig,
    requestLocationPermission,
  } = useBeacon();

  // Check platform support
  React.useEffect(() => {
    if (Platform.OS !== 'ios') {
      Alert.alert(
        'Platform Not Supported',
        'iBeacon transmission is currently only supported on iOS devices. Android support coming soon!',
      );
    }
  }, []);

  const handleStart = async (newConfig: any) => {
    try {
      await startTransmitting(newConfig);
    } catch (err) {
      Alert.alert(
        'Failed to Start',
        err instanceof Error ? err.message : 'Unknown error occurred',
      );
    }
  };

  const handleStop = async () => {
    try {
      await stopTransmitting();
    } catch (err) {
      Alert.alert(
        'Failed to Stop',
        err instanceof Error ? err.message : 'Unknown error occurred',
      );
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="dark-content" backgroundColor="#F5F5F5" />

      <View style={styles.header}>
        <Text style={styles.headerTitle}>iBeacon Transmitter</Text>
        <Text style={styles.headerSubtitle}>
          Broadcast iBeacon signals with background support
        </Text>
      </View>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.contentContainer}>
        {/* Beacon Status */}
        <BeaconStatus
          isTransmitting={isTransmitting}
          config={config}
          permissions={permissions}
          bluetoothState={bluetoothState}
          error={error}
          onRequestPermission={requestLocationPermission}
        />

        {/* Beacon Controls */}
        <BeaconControls
          config={config}
          isTransmitting={isTransmitting}
          isLoading={isLoading}
          onStart={handleStart}
          onStop={handleStop}
          onConfigChange={updateConfig}
        />

        {/* Footer Info */}
        <View style={styles.footer}>
          <Text style={styles.footerTitle}>About Background Transmission</Text>
          <Text style={styles.footerText}>
            This app uses multiple iOS techniques for robust background beacon
            transmission:{'\n\n'}
            • CoreBluetooth state restoration{'\n'}
            • Location-based background wake-ups{'\n'}
            • Background task scheduling{'\n'}
            • Automatic state persistence{'\n\n'}
            Note: iOS may modify advertising behavior when backgrounded due to
            system restrictions. For best results, keep the app in foreground.
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#F5F5F5',
  },
  header: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#E0E0E0',
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: '800',
    color: '#1A1A1A',
    marginBottom: 4,
  },
  headerSubtitle: {
    fontSize: 14,
    color: '#666666',
  },
  scrollView: {
    flex: 1,
  },
  contentContainer: {
    padding: 16,
    paddingBottom: 32,
  },
  footer: {
    backgroundColor: '#FFFFFF',
    padding: 20,
    borderRadius: 12,
    marginTop: 8,
    shadowColor: '#000',
    shadowOffset: {width: 0, height: 2},
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  footerTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1A1A1A',
    marginBottom: 12,
  },
  footerText: {
    fontSize: 13,
    color: '#555555',
    lineHeight: 20,
  },
});

export default App;
