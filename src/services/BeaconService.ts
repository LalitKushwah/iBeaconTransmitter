/**
 * BeaconService - JavaScript wrapper for native BeaconTransmitter module
 */

import {NativeModules, NativeEventEmitter, Platform} from 'react-native';
import type {
  BeaconConfig,
  BeaconStatus,
  PermissionStatus,
  NativeResponse,
  IsTransmittingResponse,
  BeaconTransmitterEvents,
  BeaconEventListener,
} from '../types/beacon.types';
import {validateBeaconConfig, DEFAULT_BEACON_CONFIG} from '../types/beacon.types';

// Type definition for the native module
interface BeaconTransmitterNativeModule {
  startTransmitting(
    uuid: string,
    major: number,
    minor: number,
    identifier: string,
    measuredPower: number,
  ): Promise<NativeResponse>;
  stopTransmitting(): Promise<NativeResponse>;
  isTransmittingBeacon(): Promise<IsTransmittingResponse>;
  checkPermissions(): Promise<PermissionStatus>;
  requestLocationPermission(): Promise<NativeResponse>;
  getBeaconConfiguration(): Promise<BeaconConfig>;
}

const noopNative: BeaconTransmitterNativeModule = {
  startTransmitting: () => Promise.resolve({success: false, message: 'Not supported on simulator'}),
  stopTransmitting: () => Promise.resolve({success: false, message: 'Not supported on simulator'}),
  isTransmittingBeacon: () => Promise.resolve({isTransmitting: false}),
  checkPermissions: () => Promise.resolve({bluetooth: false, location: false, locationStatus: 'notDetermined'}),
  requestLocationPermission: () => Promise.resolve({success: false, message: 'Not supported on simulator'}),
  getBeaconConfiguration: () => Promise.resolve(DEFAULT_BEACON_CONFIG),
};

const BeaconTransmitterNative: BeaconTransmitterNativeModule =
  NativeModules.BeaconTransmitter ?? noopNative;

const eventEmitter = NativeModules.BeaconTransmitter
  ? new NativeEventEmitter(NativeModules.BeaconTransmitter)
  : null;

/**
 * BeaconService - Main API for beacon transmission
 */
class BeaconServiceClass {
  private listeners: Map<string, any> = new Map();

  /**
   * Start transmitting iBeacon signal
   */
  async startTransmitting(config: BeaconConfig): Promise<NativeResponse> {
    // Validate configuration
    const validationError = validateBeaconConfig(config);
    if (validationError) {
      throw new Error(validationError);
    }

    try {
      const response = await BeaconTransmitterNative.startTransmitting(
        config.uuid,
        config.major,
        config.minor,
        config.identifier,
        config.measuredPower,
      );
      return response;
    } catch (error) {
      console.error('[BeaconService] Failed to start transmitting:', error);
      throw error;
    }
  }

  /**
   * Stop transmitting iBeacon signal
   */
  async stopTransmitting(): Promise<NativeResponse> {
    try {
      const response = await BeaconTransmitterNative.stopTransmitting();
      return response;
    } catch (error) {
      console.error('[BeaconService] Failed to stop transmitting:', error);
      throw error;
    }
  }

  /**
   * Check if currently transmitting
   */
  async isTransmitting(): Promise<boolean> {
    try {
      const response = await BeaconTransmitterNative.isTransmittingBeacon();
      return response.isTransmitting;
    } catch (error) {
      console.error('[BeaconService] Failed to check transmission status:', error);
      return false;
    }
  }

  /**
   * Get current beacon status including configuration
   */
  async getStatus(): Promise<BeaconStatus> {
    try {
      const [isTransmitting, config] = await Promise.all([
        this.isTransmitting(),
        this.getConfiguration(),
      ]);

      return {
        isTransmitting,
        config: isTransmitting ? config : undefined,
      };
    } catch (error) {
      console.error('[BeaconService] Failed to get beacon status:', error);
      return {isTransmitting: false};
    }
  }

  /**
   * Get current beacon configuration
   */
  async getConfiguration(): Promise<BeaconConfig> {
    try {
      const config = await BeaconTransmitterNative.getBeaconConfiguration();
      return config;
    } catch (error) {
      console.error('[BeaconService] Failed to get configuration:', error);
      return DEFAULT_BEACON_CONFIG;
    }
  }

  /**
   * Check permission status
   */
  async checkPermissions(): Promise<PermissionStatus> {
    try {
      const permissions = await BeaconTransmitterNative.checkPermissions();
      return permissions;
    } catch (error) {
      console.error('[BeaconService] Failed to check permissions:', error);
      return {
        bluetooth: false,
        location: false,
        locationStatus: 'notDetermined',
      };
    }
  }

  /**
   * Request location permission
   */
  async requestLocationPermission(): Promise<NativeResponse> {
    try {
      const response = await BeaconTransmitterNative.requestLocationPermission();
      return response;
    } catch (error) {
      console.error('[BeaconService] Failed to request location permission:', error);
      throw error;
    }
  }

  /**
   * Add event listener
   */
  addEventListener<T extends keyof BeaconTransmitterEvents>(
    eventName: T,
    listener: BeaconEventListener<T>,
  ): void {
    if (!eventEmitter) {return;}
    const subscription = eventEmitter.addListener(eventName, listener);
    this.listeners.set(eventName, subscription);
  }

  /**
   * Remove event listener
   */
  removeEventListener(eventName: keyof BeaconTransmitterEvents): void {
    const subscription = this.listeners.get(eventName);
    if (subscription) {
      subscription.remove();
      this.listeners.delete(eventName);
    }
  }

  /**
   * Remove all event listeners
   */
  removeAllListeners(): void {
    this.listeners.forEach(subscription => subscription.remove());
    this.listeners.clear();
  }

  /**
   * Helper: Start transmitting with default configuration
   */
  async startWithDefaults(): Promise<NativeResponse> {
    return this.startTransmitting(DEFAULT_BEACON_CONFIG);
  }

  /**
   * Helper: Generate a random UUID
   */
  generateUUID(): string {
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
      const r = (Math.random() * 16) | 0;
      const v = c === 'x' ? r : (r & 0x3) | 0x8;
      return v.toString(16).toUpperCase();
    });
  }

  /**
   * Helper: Check if platform supports beacon transmission
   */
  isPlatformSupported(): boolean {
    return Platform.OS === 'ios';
  }
}

// Export singleton instance
export const BeaconService = new BeaconServiceClass();

// Export class for testing
export {BeaconServiceClass};

// Default export
export default BeaconService;
