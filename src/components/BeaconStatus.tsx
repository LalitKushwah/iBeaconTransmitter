/**
 * BeaconStatus - Component for displaying beacon transmission status
 */

import React from 'react';
import {View, Text, StyleSheet, TouchableOpacity} from 'react-native';
import type {
  BeaconConfig,
  PermissionStatus,
  BluetoothState,
} from '../types/beacon.types';

interface BeaconStatusProps {
  isTransmitting: boolean;
  config: BeaconConfig;
  permissions: PermissionStatus | null;
  bluetoothState: BluetoothState | null;
  error: string | null;
  onRequestPermission?: () => void;
}

export const BeaconStatus: React.FC<BeaconStatusProps> = ({
  isTransmitting,
  config,
  permissions,
  bluetoothState,
  error,
  onRequestPermission,
}) => {
  const getStatusColor = () => {
    if (error) return '#FF3B30';
    if (isTransmitting) return '#34C759';
    return '#8E8E93';
  };

  const getStatusText = () => {
    if (error) return 'Error';
    if (isTransmitting) return 'Transmitting';
    return 'Idle';
  };

  const getBluetoothStatusText = () => {
    if (!bluetoothState) return 'Unknown';
    switch (bluetoothState) {
      case 'poweredOn':
        return 'Powered On';
      case 'poweredOff':
        return 'Powered Off';
      case 'unauthorized':
        return 'Unauthorized';
      case 'unsupported':
        return 'Not Supported';
      default:
        return bluetoothState;
    }
  };

  const getLocationStatusText = () => {
    if (!permissions?.locationStatus) return 'Unknown';
    switch (permissions.locationStatus) {
      case 'authorizedAlways':
        return 'Always Authorized';
      case 'authorizedWhenInUse':
        return 'When In Use';
      case 'denied':
        return 'Denied';
      case 'notDetermined':
        return 'Not Requested';
      default:
        return permissions.locationStatus;
    }
  };

  const needsLocationPermission =
    permissions?.locationStatus === 'notDetermined' ||
    permissions?.locationStatus === 'denied';

  return (
    <View style={styles.container}>
      {/* Status Header */}
      <View style={styles.header}>
        <View style={styles.statusRow}>
          <View
            style={[styles.statusIndicator, {backgroundColor: getStatusColor()}]}
          />
          <Text style={styles.statusText}>{getStatusText()}</Text>
        </View>
        {isTransmitting && (
          <View style={styles.badge}>
            <Text style={styles.badgeText}>LIVE</Text>
          </View>
        )}
      </View>

      {/* Error Display */}
      {error && (
        <View style={styles.errorContainer}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      )}

      {/* Current Configuration */}
      {isTransmitting && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Active Configuration</Text>
          <View style={styles.configRow}>
            <Text style={styles.configLabel}>UUID:</Text>
            <Text style={styles.configValue}>{config.uuid}</Text>
          </View>
          <View style={styles.configRow}>
            <Text style={styles.configLabel}>Major:</Text>
            <Text style={styles.configValue}>{config.major}</Text>
          </View>
          <View style={styles.configRow}>
            <Text style={styles.configLabel}>Minor:</Text>
            <Text style={styles.configValue}>{config.minor}</Text>
          </View>
          <View style={styles.configRow}>
            <Text style={styles.configLabel}>Power:</Text>
            <Text style={styles.configValue}>{config.measuredPower} dBm</Text>
          </View>
        </View>
      )}

      {/* Permissions Status */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Permissions & Status</Text>

        <View style={styles.permissionRow}>
          <Text style={styles.permissionLabel}>Bluetooth:</Text>
          <View
            style={[
              styles.permissionBadge,
              permissions?.bluetooth
                ? styles.permissionGranted
                : styles.permissionDenied,
            ]}>
            <Text
              style={[
                styles.permissionBadgeText,
                permissions?.bluetooth
                  ? styles.permissionGrantedText
                  : styles.permissionDeniedText,
              ]}>
              {getBluetoothStatusText()}
            </Text>
          </View>
        </View>

        <View style={styles.permissionRow}>
          <Text style={styles.permissionLabel}>Location:</Text>
          <View
            style={[
              styles.permissionBadge,
              permissions?.location
                ? styles.permissionGranted
                : styles.permissionDenied,
            ]}>
            <Text
              style={[
                styles.permissionBadgeText,
                permissions?.location
                  ? styles.permissionGrantedText
                  : styles.permissionDeniedText,
              ]}>
              {getLocationStatusText()}
            </Text>
          </View>
        </View>

        {needsLocationPermission && onRequestPermission && (
          <TouchableOpacity
            style={styles.permissionButton}
            onPress={onRequestPermission}>
            <Text style={styles.permissionButtonText}>
              Request Location Permission
            </Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Background Mode Warning */}
      {isTransmitting && (
        <View style={styles.warningContainer}>
          <Text style={styles.warningTitle}>Background Mode Active</Text>
          <Text style={styles.warningText}>
            • Beacon will continue transmitting in background{'\n'}
            • May increase battery usage (~20-30% per day){'\n'}
            • iOS may modify advertising interval in background{'\n'}
            • Keep app open for best performance
          </Text>
        </View>
      )}

      {/* Info Section */}
      <View style={styles.infoContainer}>
        <Text style={styles.infoTitle}>How to Test:</Text>
        <Text style={styles.infoText}>
          1. Install a beacon scanner app (e.g., "Locate Beacon"){'\n'}
          2. Start transmitting from this app{'\n'}
          3. Open the scanner app to detect this beacon{'\n'}
          4. Test background mode by pressing home button
        </Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    padding: 20,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: {width: 0, height: 2},
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  statusIndicator: {
    width: 12,
    height: 12,
    borderRadius: 6,
    marginRight: 8,
  },
  statusText: {
    fontSize: 20,
    fontWeight: '700',
    color: '#1A1A1A',
  },
  badge: {
    backgroundColor: '#34C759',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
  },
  badgeText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  errorContainer: {
    backgroundColor: '#FFEBEE',
    padding: 12,
    borderRadius: 8,
    marginBottom: 16,
    borderLeftWidth: 4,
    borderLeftColor: '#FF3B30',
  },
  errorText: {
    color: '#C62828',
    fontSize: 14,
    fontWeight: '500',
  },
  section: {
    marginBottom: 20,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1A1A1A',
    marginBottom: 12,
  },
  configRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: '#F0F0F0',
  },
  configLabel: {
    fontSize: 14,
    color: '#555555',
    fontWeight: '500',
  },
  configValue: {
    fontSize: 14,
    color: '#1A1A1A',
    fontFamily: 'Courier',
  },
  permissionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
  },
  permissionLabel: {
    fontSize: 14,
    color: '#555555',
    fontWeight: '500',
  },
  permissionBadge: {
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
  },
  permissionGranted: {
    backgroundColor: '#E8F5E9',
  },
  permissionDenied: {
    backgroundColor: '#FFEBEE',
  },
  permissionBadgeText: {
    fontSize: 12,
    fontWeight: '600',
  },
  permissionGrantedText: {
    color: '#2E7D32',
  },
  permissionDeniedText: {
    color: '#C62828',
  },
  permissionButton: {
    backgroundColor: '#007AFF',
    padding: 12,
    borderRadius: 8,
    alignItems: 'center',
    marginTop: 12,
  },
  permissionButtonText: {
    color: '#FFFFFF',
    fontWeight: '600',
    fontSize: 14,
  },
  warningContainer: {
    backgroundColor: '#FFF3E0',
    padding: 12,
    borderRadius: 8,
    marginBottom: 16,
    borderLeftWidth: 4,
    borderLeftColor: '#FF9800',
  },
  warningTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#E65100',
    marginBottom: 8,
  },
  warningText: {
    fontSize: 12,
    color: '#E65100',
    lineHeight: 18,
  },
  infoContainer: {
    backgroundColor: '#E3F2FD',
    padding: 12,
    borderRadius: 8,
    borderLeftWidth: 4,
    borderLeftColor: '#2196F3',
  },
  infoTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#1565C0',
    marginBottom: 8,
  },
  infoText: {
    fontSize: 12,
    color: '#1565C0',
    lineHeight: 18,
  },
});

export default BeaconStatus;
