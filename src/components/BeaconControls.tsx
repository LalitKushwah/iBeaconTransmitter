/**
 * BeaconControls - Component for controlling beacon transmission
 */

import React, {useState} from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Alert,
} from 'react-native';
import type {BeaconConfig} from '../types/beacon.types';
import {TransmissionPower, validateBeaconConfig} from '../types/beacon.types';

interface BeaconControlsProps {
  config: BeaconConfig;
  isTransmitting: boolean;
  isLoading: boolean;
  onStart: (config: BeaconConfig) => void;
  onStop: () => void;
  onConfigChange: (config: BeaconConfig) => void;
}

export const BeaconControls: React.FC<BeaconControlsProps> = ({
  config,
  isTransmitting,
  isLoading,
  onStart,
  onStop,
  onConfigChange,
}) => {
  const [localConfig, setLocalConfig] = useState<BeaconConfig>(config);

  const updateField = <K extends keyof BeaconConfig>(
    field: K,
    value: BeaconConfig[K],
  ) => {
    const newConfig = {...localConfig, [field]: value};
    setLocalConfig(newConfig);
    onConfigChange(newConfig);
  };

  const handleStart = () => {
    const validationError = validateBeaconConfig(localConfig);
    if (validationError) {
      Alert.alert('Invalid Configuration', validationError);
      return;
    }
    onStart(localConfig);
  };

  const generateRandomUUID = () => {
    const uuid = 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
      const r = (Math.random() * 16) | 0;
      const v = c === 'x' ? r : (r & 0x3) | 0x8;
      return v.toString(16).toUpperCase();
    });
    updateField('uuid', uuid);
  };

  return (
    <View style={styles.container}>
      <Text style={styles.sectionTitle}>Beacon Configuration</Text>

      {/* UUID Input */}
      <View style={styles.inputGroup}>
        <Text style={styles.label}>UUID</Text>
        <View style={styles.uuidContainer}>
          <TextInput
            style={[styles.input, styles.uuidInput]}
            value={localConfig.uuid}
            onChangeText={text => updateField('uuid', text.toUpperCase())}
            placeholder="E2C56DB5-DFFB-48D2-B060-D0F5A71096E0"
            autoCapitalize="characters"
            editable={!isTransmitting}
          />
          <TouchableOpacity
            style={styles.generateButton}
            onPress={generateRandomUUID}
            disabled={isTransmitting}>
            <Text style={styles.generateButtonText}>Generate</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Major and Minor */}
      <View style={styles.row}>
        <View style={[styles.inputGroup, styles.halfWidth]}>
          <Text style={styles.label}>Major (0-65535)</Text>
          <TextInput
            style={styles.input}
            value={String(localConfig.major)}
            onChangeText={text =>
              updateField('major', parseInt(text, 10) || 0)
            }
            placeholder="1"
            keyboardType="number-pad"
            editable={!isTransmitting}
          />
        </View>

        <View style={[styles.inputGroup, styles.halfWidth]}>
          <Text style={styles.label}>Minor (0-65535)</Text>
          <TextInput
            style={styles.input}
            value={String(localConfig.minor)}
            onChangeText={text =>
              updateField('minor', parseInt(text, 10) || 0)
            }
            placeholder="1"
            keyboardType="number-pad"
            editable={!isTransmitting}
          />
        </View>
      </View>

      {/* Identifier */}
      <View style={styles.inputGroup}>
        <Text style={styles.label}>Identifier</Text>
        <TextInput
          style={styles.input}
          value={localConfig.identifier}
          onChangeText={text => updateField('identifier', text)}
          placeholder="com.ibeacontransmitter.region"
          editable={!isTransmitting}
        />
      </View>

      {/* Transmission Power */}
      <View style={styles.inputGroup}>
        <Text style={styles.label}>Transmission Power (dBm)</Text>
        <View style={styles.powerButtons}>
          {Object.entries(TransmissionPower)
            .filter(([key]) => isNaN(Number(key)))
            .map(([label, value]) => (
              <TouchableOpacity
                key={label}
                style={[
                  styles.powerButton,
                  localConfig.measuredPower === value &&
                    styles.powerButtonActive,
                ]}
                onPress={() =>
                  updateField('measuredPower', value as number)
                }
                disabled={isTransmitting}>
                <Text
                  style={[
                    styles.powerButtonText,
                    localConfig.measuredPower === value &&
                      styles.powerButtonTextActive,
                  ]}>
                  {label}
                </Text>
                <Text
                  style={[
                    styles.powerButtonValue,
                    localConfig.measuredPower === value &&
                      styles.powerButtonTextActive,
                  ]}>
                  {value} dBm
                </Text>
              </TouchableOpacity>
            ))}
        </View>
      </View>

      {/* Start/Stop Button */}
      <TouchableOpacity
        style={[
          styles.actionButton,
          isTransmitting ? styles.stopButton : styles.startButton,
          isLoading && styles.disabledButton,
        ]}
        onPress={isTransmitting ? onStop : handleStart}
        disabled={isLoading}>
        {isLoading ? (
          <ActivityIndicator color="#FFFFFF" />
        ) : (
          <Text style={styles.actionButtonText}>
            {isTransmitting ? 'Stop Transmitting' : 'Start Transmitting'}
          </Text>
        )}
      </TouchableOpacity>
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
  sectionTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#1A1A1A',
    marginBottom: 20,
  },
  inputGroup: {
    marginBottom: 16,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: '#555555',
    marginBottom: 8,
  },
  input: {
    borderWidth: 1,
    borderColor: '#DDDDDD',
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    color: '#1A1A1A',
    backgroundColor: '#F9F9F9',
  },
  uuidContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  uuidInput: {
    flex: 1,
    marginRight: 8,
  },
  generateButton: {
    backgroundColor: '#007AFF',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 8,
  },
  generateButtonText: {
    color: '#FFFFFF',
    fontWeight: '600',
    fontSize: 14,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  halfWidth: {
    width: '48%',
  },
  powerButtons: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  powerButton: {
    flex: 1,
    minWidth: '22%',
    backgroundColor: '#F0F0F0',
    padding: 12,
    borderRadius: 8,
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#E0E0E0',
  },
  powerButtonActive: {
    backgroundColor: '#007AFF',
    borderColor: '#007AFF',
  },
  powerButtonText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#555555',
  },
  powerButtonTextActive: {
    color: '#FFFFFF',
  },
  powerButtonValue: {
    fontSize: 10,
    color: '#888888',
    marginTop: 2,
  },
  actionButton: {
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 8,
  },
  startButton: {
    backgroundColor: '#34C759',
  },
  stopButton: {
    backgroundColor: '#FF3B30',
  },
  disabledButton: {
    opacity: 0.6,
  },
  actionButtonText: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '700',
  },
});

export default BeaconControls;
