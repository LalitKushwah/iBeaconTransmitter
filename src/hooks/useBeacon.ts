/**
 * useBeacon - React hook for beacon transmission management
 */

import {useState, useEffect, useCallback, useRef} from 'react';
import {AppState, AppStateStatus, Linking, Alert} from 'react-native';
import BeaconService from '../services/BeaconService';
import type {
  BeaconConfig,
  PermissionStatus,
  BluetoothState,
  LocationAuthorizationStatus,
} from '../types/beacon.types';
import {DEFAULT_BEACON_CONFIG} from '../types/beacon.types';

interface UseBeaconState {
  isTransmitting: boolean;
  config: BeaconConfig;
  permissions: PermissionStatus | null;
  bluetoothState: BluetoothState | null;
  error: string | null;
  isLoading: boolean;
}

interface UseBeaconActions {
  startTransmitting: (config?: BeaconConfig) => Promise<void>;
  stopTransmitting: () => Promise<void>;
  updateConfig: (config: BeaconConfig) => void;
  checkPermissions: () => Promise<void>;
  requestLocationPermission: () => Promise<void>;
  refresh: () => Promise<void>;
}

type UseBeaconReturn = UseBeaconState & UseBeaconActions;

/**
 * Custom hook for managing iBeacon transmission
 */
export function useBeacon(initialConfig?: BeaconConfig): UseBeaconReturn {
  const [isTransmitting, setIsTransmitting] = useState(false);
  const [config, setConfig] = useState<BeaconConfig>(
    initialConfig || DEFAULT_BEACON_CONFIG,
  );
  const [permissions, setPermissions] = useState<PermissionStatus | null>(null);
  const [bluetoothState, setBluetoothState] = useState<BluetoothState | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const appState = useRef<AppStateStatus>(AppState.currentState);

  /**
   * Check current transmission status
   */
  const refresh = useCallback(async () => {
    try {
      setIsLoading(true);
      const [transmitting, currentConfig] = await Promise.all([
        BeaconService.isTransmitting(),
        BeaconService.getConfiguration(),
      ]);

      setIsTransmitting(transmitting);
      if (transmitting && currentConfig) {
        setConfig(currentConfig);
      }
    } catch (err) {
      console.error('[useBeacon] Failed to refresh status:', err);
      setError(err instanceof Error ? err.message : 'Failed to refresh status');
    } finally {
      setIsLoading(false);
    }
  }, []);

  /**
   * Check permissions
   */
  const checkPermissions = useCallback(async () => {
    try {
      const perms = await BeaconService.checkPermissions();
      setPermissions(perms);
      // bluetoothState is piggy-backed on checkPermissions to avoid race conditions
      // with native events firing before JS listeners are registered
      if (perms.bluetoothState) {
        setBluetoothState(perms.bluetoothState);
      }
    } catch (err) {
      console.error('[useBeacon] Failed to check permissions:', err);
      setError(err instanceof Error ? err.message : 'Failed to check permissions');
    }
  }, []);

  /**
   * Request location permission
   */
  const requestLocationPermission = useCallback(async () => {
    try {
      const response = await BeaconService.requestLocationPermission() as any;
      if (response?.openSettings) {
        Alert.alert(
          'Location Permission Denied',
          'Please enable location access in Settings to use this app.',
          [
            {text: 'Cancel', style: 'cancel'},
            {text: 'Open Settings', onPress: () => Linking.openSettings()},
          ],
        );
      }
      // Recheck permissions after request
      setTimeout(checkPermissions, 1000);
    } catch (err) {
      console.error('[useBeacon] Failed to request permission:', err);
      setError(
        err instanceof Error ? err.message : 'Failed to request permission',
      );
    }
  }, [checkPermissions]);

  /**
   * Start transmitting beacon
   */
  const startTransmitting = useCallback(
    async (customConfig?: BeaconConfig) => {
      try {
        setIsLoading(true);
        setError(null);

        const configToUse = customConfig || config;

        const response = await BeaconService.startTransmitting(configToUse);

        if (response.success) {
          setIsTransmitting(true);
          setConfig(configToUse);
        } else {
          throw new Error(response.message || 'Failed to start transmission');
        }
      } catch (err) {
        console.error('[useBeacon] Failed to start transmitting:', err);
        setError(
          err instanceof Error ? err.message : 'Failed to start transmission',
        );
        setIsTransmitting(false);
      } finally {
        setIsLoading(false);
      }
    },
    [config],
  );

  /**
   * Stop transmitting beacon
   */
  const stopTransmitting = useCallback(async () => {
    try {
      setIsLoading(true);
      setError(null);

      const response = await BeaconService.stopTransmitting();

      if (response.success) {
        setIsTransmitting(false);
      } else {
        throw new Error(response.message || 'Failed to stop transmission');
      }
    } catch (err) {
      console.error('[useBeacon] Failed to stop transmitting:', err);
      setError(
        err instanceof Error ? err.message : 'Failed to stop transmission',
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  /**
   * Update beacon configuration
   */
  const updateConfig = useCallback((newConfig: BeaconConfig) => {
    setConfig(newConfig);
  }, []);

  /**
   * Set up event listeners
   */
  useEffect(() => {
    // Listen for transmission start
    BeaconService.addEventListener('BeaconTransmitterDidStart', event => {
      console.log('[useBeacon] Transmission started:', event);
      setIsTransmitting(true);
      setError(null);
    });

    // Listen for transmission stop
    BeaconService.addEventListener('BeaconTransmitterDidStop', event => {
      console.log('[useBeacon] Transmission stopped:', event);
      setIsTransmitting(false);
    });

    // Listen for errors
    BeaconService.addEventListener('BeaconTransmitterError', event => {
      console.error('[useBeacon] Error:', event.error);
      setError(event.error);
    });

    // Listen for state changes
    BeaconService.addEventListener('BeaconTransmitterStateChange', event => {
      console.log('[useBeacon] State change:', event);
      if (event.state) {
        setBluetoothState(event.state);
      }
      if (event.locationStatus) {
        setPermissions(prev =>
          prev
            ? {...prev, locationStatus: event.locationStatus!}
            : null,
        );
      }
    });

    // Cleanup
    return () => {
      BeaconService.removeAllListeners();
    };
  }, []);

  /**
   * Check permissions on mount
   */
  useEffect(() => {
    checkPermissions();
    refresh();
  }, [checkPermissions, refresh]);

  /**
   * Handle app state changes (background/foreground)
   */
  useEffect(() => {
    const subscription = AppState.addEventListener('change', nextAppState => {
      if (
        appState.current.match(/inactive|background/) &&
        nextAppState === 'active'
      ) {
        // App has come to foreground - refresh status
        console.log('[useBeacon] App came to foreground, refreshing status');
        refresh();
        checkPermissions();
      }

      appState.current = nextAppState;
    });

    return () => {
      subscription.remove();
    };
  }, [refresh, checkPermissions]);

  return {
    // State
    isTransmitting,
    config,
    permissions,
    bluetoothState,
    error,
    isLoading,

    // Actions
    startTransmitting,
    stopTransmitting,
    updateConfig,
    checkPermissions,
    requestLocationPermission,
    refresh,
  };
}

export default useBeacon;
