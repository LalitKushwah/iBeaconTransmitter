/**
 * iBeacon Transmitter Type Definitions
 */

// Beacon configuration interface
export interface BeaconConfig {
  uuid: string;
  major: number;
  minor: number;
  identifier: string;
  measuredPower: number;
}

// Partial beacon configuration for updates
export type PartialBeaconConfig = Partial<BeaconConfig>;

// Beacon transmission status
export interface BeaconStatus {
  isTransmitting: boolean;
  config?: BeaconConfig;
}

// Permission status
export interface PermissionStatus {
  bluetooth: boolean;
  location: boolean;
  locationStatus: LocationAuthorizationStatus;
  bluetoothState?: BluetoothState;
}

// Location authorization status types
export type LocationAuthorizationStatus =
  | 'notDetermined'
  | 'restricted'
  | 'denied'
  | 'authorizedAlways'
  | 'authorizedWhenInUse'
  | 'unknown';

// Bluetooth state
export type BluetoothState =
  | 'unknown'
  | 'resetting'
  | 'unsupported'
  | 'unauthorized'
  | 'poweredOff'
  | 'poweredOn';

// Event types
export interface BeaconTransmitterEvents {
  BeaconTransmitterDidStart: {success: boolean};
  BeaconTransmitterDidStop: {success: boolean};
  BeaconTransmitterError: {error: string};
  BeaconTransmitterStateChange: {
    state?: BluetoothState;
    locationStatus?: LocationAuthorizationStatus;
  };
}

// Event listener types
export type BeaconEventListener<T extends keyof BeaconTransmitterEvents> = (
  event: BeaconTransmitterEvents[T],
) => void;

// Transmission power levels
export enum TransmissionPower {
  LOWEST = -30, // ~1 meter range
  LOW = -20, // ~3 meters range
  MEDIUM = -12, // ~10 meters range
  HIGH = -6, // ~30 meters range
}

// Default configuration
export const DEFAULT_BEACON_CONFIG: BeaconConfig = {
  uuid: 'E2C56DB5-DFFB-48D2-B060-D0F5A71096E0',
  major: 1,
  minor: 1,
  identifier: 'com.ibeacontransmitter.region',
  measuredPower: TransmissionPower.MEDIUM,
};

// Response types from native module
export interface NativeResponse {
  success: boolean;
  message?: string;
}

export interface IsTransmittingResponse {
  isTransmitting: boolean;
}

// Validation utilities
export const validateUUID = (uuid: string): boolean => {
  const uuidRegex =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  return uuidRegex.test(uuid);
};

export const validateMajor = (major: number): boolean => {
  return Number.isInteger(major) && major >= 0 && major <= 65535;
};

export const validateMinor = (minor: number): boolean => {
  return Number.isInteger(minor) && minor >= 0 && minor <= 65535;
};

export const validateMeasuredPower = (power: number): boolean => {
  return Number.isInteger(power) && power >= -100 && power <= 0;
};

export const validateBeaconConfig = (config: BeaconConfig): string | null => {
  if (!validateUUID(config.uuid)) {
    return 'Invalid UUID format. Must be in format: XXXXXXXX-XXXX-XXXX-XXXX-XXXXXXXXXXXX';
  }
  if (!validateMajor(config.major)) {
    return 'Invalid major value. Must be an integer between 0 and 65535';
  }
  if (!validateMinor(config.minor)) {
    return 'Invalid minor value. Must be an integer between 0 and 65535';
  }
  if (!validateMeasuredPower(config.measuredPower)) {
    return 'Invalid measured power. Must be an integer between -100 and 0';
  }
  if (!config.identifier || config.identifier.trim().length === 0) {
    return 'Invalid identifier. Cannot be empty';
  }
  return null;
};
