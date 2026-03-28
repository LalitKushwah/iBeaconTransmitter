# iBeacon Transmitter

A React Native iOS app that transmits iBeacon signals with **robust background support**. This app uses multiple iOS techniques to maximize background reliability including CoreBluetooth state restoration, location-based wake-ups, and background task scheduling.

## Features

- **iBeacon Transmission**: Broadcast standard iBeacon signals with configurable UUID, major, minor, and power
- **Background Support**: Continues transmitting when app is backgrounded or even after termination
- **State Restoration**: Automatically resumes transmission if iOS relaunches the app
- **Location Wake-ups**: Uses significant location changes to keep app active in background
- **Permission Management**: Handles Bluetooth and Location permissions with clear UI
- **Real-time Status**: Live monitoring of transmission status, permissions, and errors
- **Configurable Power**: Adjust transmission power to balance battery life vs. range
- **Battery Awareness**: Clear warnings about battery impact

## iOS Background Strategies Implemented

This app uses ALL available iOS techniques for maximum background robustness:

1. **CoreBluetooth State Restoration** - App relaunches if terminated during Bluetooth activity
2. **Location Background Mode** - Significant location changes trigger wake-ups
3. **Background Task Scheduling** (iOS 13+) - Periodic verification of beacon status
4. **State Persistence** - Configuration saved and restored across launches

## Requirements

- **iOS Device**: Physical iPhone/iPad (simulator doesn't support Bluetooth LE peripheral mode)
- **iOS Version**: iOS 13.0 or later (iOS 14+ recommended)
- **Xcode**: Version 14.0 or later
- **Node.js**: Version 16.0 or later
- **CocoaPods**: Latest version

## Installation

### 1. Install Dependencies

```bash
# Install npm packages
npm install

# Install CocoaPods (if not already installed)
sudo gem install cocoapods

# Install iOS dependencies
cd ios
bundle install
bundle exec pod install
# Or if you have system CocoaPods:
# pod install
cd ..
```

### 2. Configure Xcode Project

Open `ios/iBeaconTransmitter.xcworkspace` in Xcode (NOT .xcodeproj):

```bash
open ios/iBeaconTransmitter.xcworkspace
```

#### Required Xcode Configuration:

1. **Team & Signing**:
   - Select your project in the navigator
   - Go to "Signing & Capabilities" tab
   - Select your development team
   - Ensure "Automatically manage signing" is checked

2. **Swift Bridging Header**:
   - Go to Build Settings
   - Search for "Objective-C Bridging Header"
   - Set to: `$(SRCROOT)/iBeaconTransmitter/iBeaconTransmitter-Bridging-Header.h`
   - Search for "Always Embed Swift Standard Libraries"
   - Set to: `YES`

3. **Background Modes** (should be auto-configured from Info.plist):
   - Go to "Signing & Capabilities" tab
   - Click "+ Capability"
   - Add "Background Modes"
   - Enable:
     - ✅ Location updates
     - ✅ Uses Bluetooth LE accessories
     - ✅ Background processing

### 3. Build and Run

```bash
# Run on connected iPhone
npx react-native run-ios --device

# Or open in Xcode and click Run
```

## Usage

### Starting Beacon Transmission

1. **Configure Beacon Parameters**:
   - **UUID**: Unique identifier for your beacon (can generate random)
   - **Major**: Group identifier (0-65535)
   - **Minor**: Individual beacon identifier (0-65535)
   - **Power**: Transmission power affecting range and battery

2. **Grant Permissions**:
   - Tap "Request Location Permission" when prompted
   - Allow "Always" for best background performance

3. **Start Transmitting**:
   - Tap "Start Transmitting" button
   - Beacon will start broadcasting immediately

### Testing Beacon Transmission

1. **Install a Beacon Scanner App**:
   - Download "Locate Beacon" or similar from App Store on a second device

2. **Scan for Beacon**:
   - Open scanner app
   - Your beacon should appear with the configured UUID/major/minor

3. **Test Background Mode**:
   - Press home button to background the app
   - Scanner should still detect beacon (may have longer intervals)
   - Move around to trigger location wake-ups

4. **Test State Restoration**:
   - Force-quit the app while transmitting
   - If iOS Bluetooth activity occurs, app may relaunch and resume

## Project Structure

```
iBeaconTransmitter/
├── ios/
│   ├── iBeaconTransmitter/
│   │   ├── Modules/
│   │   │   ├── BeaconTransmitter.swift      # Core native implementation
│   │   │   └── BeaconTransmitter.m          # React Native bridge
│   │   ├── AppDelegate.swift                # App lifecycle & background tasks
│   │   ├── Info.plist                       # Permissions & background modes
│   │   └── iBeaconTransmitter-Bridging-Header.h
│   └── Podfile
├── src/
│   ├── types/
│   │   └── beacon.types.ts                  # TypeScript definitions
│   ├── services/
│   │   └── BeaconService.ts                 # Native module wrapper
│   ├── hooks/
│   │   └── useBeacon.ts                     # React hook
│   └── components/
│       ├── BeaconControls.tsx               # Configuration UI
│       └── BeaconStatus.tsx                 # Status display
├── App.tsx                                  # Main app component
└── package.json
```

## Configuration Options

### Transmission Power Levels

- **LOWEST** (-30 dBm): ~1 meter range, best battery life
- **LOW** (-20 dBm): ~3 meters range, good battery life
- **MEDIUM** (-12 dBm): ~10 meters range, moderate battery usage
- **HIGH** (-6 dBm): ~30 meters range, highest battery usage

### Default Configuration

```typescript
UUID: E2C56DB5-DFFB-48D2-B060-D0F5A71096E0
Major: 1
Minor: 1
Identifier: com.ibeacontransmitter.region
Power: -12 dBm (MEDIUM)
```

## iOS Background Limitations

**IMPORTANT**: While this app uses all available techniques for background robustness, iOS still imposes limitations:

### What Works:
- ✅ Advertising continues when app is backgrounded
- ✅ App can be relaunched by iOS if terminated during Bluetooth activity
- ✅ Location changes trigger app wake-ups
- ✅ Configuration persists across launches

### Known Limitations:
- ⚠️ **Advertising Interval**: iOS extends intervals in background (100ms → several seconds)
- ⚠️ **Data Modification**: Advertisement packets may be truncated/modified
- ⚠️ **Detection Range**: Significantly reduced when backgrounded
- ⚠️ **No Guarantees**: iOS may still terminate app under memory pressure

### Best Practices:
- Keep app in foreground for critical use cases
- Test thoroughly in real-world conditions
- Monitor battery impact
- Consider server-side tracking as supplement

## Battery Impact

Expected battery usage when transmitting continuously:
- **Foreground**: ~15-25% per day
- **Background**: ~20-30% per day (due to location updates)
- **Low Power Mode**: Reduced but may affect reliability

## Troubleshooting

### Beacon Not Detected

1. **Check Bluetooth**: Ensure Bluetooth is powered on
2. **Check Permissions**: Location permission must be granted
3. **Check UUID**: Ensure scanner is looking for correct UUID
4. **Check Range**: Move scanner device closer
5. **Check Foreground**: Background advertising has limitations

### App Crashes on Launch

1. **Clean Build**:
   ```bash
   cd ios
   rm -rf Pods/ Podfile.lock
   pod install
   cd ..
   ```

2. **Check Bridging Header**: Verify path in Xcode build settings

3. **Check Code Signing**: Ensure valid development team selected

### Background Not Working

1. **Check Location Permission**: Must be "Always"
2. **Check Background Modes**: Verify in Xcode capabilities
3. **Move Device**: Location wake-ups require movement
4. **Check iOS Version**: iOS 13+ recommended

### CocoaPods Installation Issues

If `bundle install` fails with native extension errors:

```bash
# Install Xcode Command Line Tools
xcode-select --install

# Use system CocoaPods instead of bundler
cd ios
sudo gem install cocoapods
pod install
cd ..
```

## API Reference

### BeaconService

```typescript
// Start transmitting
await BeaconService.startTransmitting(config);

// Stop transmitting
await BeaconService.stopTransmitting();

// Check status
const isTransmitting = await BeaconService.isTransmitting();

// Check permissions
const permissions = await BeaconService.checkPermissions();

// Request location permission
await BeaconService.requestLocationPermission();
```

### useBeacon Hook

```typescript
const {
  isTransmitting,    // Current transmission status
  config,            // Current beacon configuration
  permissions,       // Permission status
  bluetoothState,    // Bluetooth state
  error,             // Current error if any
  isLoading,         // Loading state
  startTransmitting, // Start transmission function
  stopTransmitting,  // Stop transmission function
  updateConfig,      // Update configuration
} = useBeacon();
```

## Testing

### Manual Testing Checklist

- [ ] Beacon transmits in foreground
- [ ] Beacon detected by scanner app
- [ ] Beacon continues in background (reduced interval)
- [ ] App handles permissions correctly
- [ ] Configuration persists after restart
- [ ] Location updates trigger wake-ups
- [ ] Error states handled gracefully
- [ ] Battery impact is acceptable

### Equipment Needed

- 2 iOS devices (iPhone 8 or newer)
- Beacon scanner app
- Xcode with debugger

## Known Issues

1. **iOS Background Restrictions**: Cannot guarantee continuous advertising at full power in background
2. **Simulator Not Supported**: Must use physical device for Bluetooth LE peripheral mode
3. **Android Not Supported**: Currently iOS-only (Android uses different APIs)

## Future Enhancements

- [ ] Android support using Advertiser API
- [ ] Multiple beacon transmission
- [ ] Scheduled transmission
- [ ] Server-side tracking integration
- [ ] Battery usage statistics
- [ ] Beacon scanner functionality

## License

This project is provided as-is for educational and development purposes.

## Support

For issues or questions:
- Check troubleshooting section above
- Review Xcode console logs for errors
- Verify Info.plist permissions are configured
- Ensure running on physical iOS device (not simulator)

## References

- [Apple CoreBluetooth Documentation](https://developer.apple.com/documentation/corebluetooth)
- [Apple CoreLocation Documentation](https://developer.apple.com/documentation/corelocation)
- [iBeacon Specification](https://developer.apple.com/ibeacon/)
- [React Native Native Modules](https://reactnative.dev/docs/native-modules-ios)
