import Foundation
import CoreBluetooth
import CoreLocation
import UIKit
import AVFoundation
import React

@objc(BeaconTransmitter)
class BeaconTransmitter: RCTEventEmitter, CBPeripheralManagerDelegate, CLLocationManagerDelegate {

  // MARK: - Properties

  private var peripheralManager: CBPeripheralManager?
  private var locationManager: CLLocationManager?
  private var beaconRegion: CLBeaconRegion?

  private var isTransmitting: Bool = false
  private var shouldRestartAdvertising: Bool = false
  private var backgroundTaskID = UIBackgroundTaskIdentifier.invalid

  // Silent audio engine — keeps iOS from increasing BLE advertising interval in background
  private var audioEngine: AVAudioEngine?
  private var audioPlayerNode: AVAudioPlayerNode?

  // Beacon configuration
  private var beaconUUID: String = ""
  private var beaconMajor: UInt16 = 1
  private var beaconMinor: UInt16 = 1
  private var beaconIdentifier: String = "com.ibeacontransmitter.region"
  private var measuredPower: NSNumber = -59

  // Configuration keys for UserDefaults
  private let kBeaconConfigKey = "BeaconConfiguration"
  private let kIsTransmittingKey = "IsTransmitting"

  // MARK: - Initialization

  override init() {
    super.init()

    // Initialize location manager — do NOT set allowsBackgroundLocationUpdates
    // here as it requires location permission to already be granted
    locationManager = CLLocationManager()
    locationManager?.delegate = self
    locationManager?.pausesLocationUpdatesAutomatically = false

    // Initialize peripheral manager on the main queue (nil).
    // bluetooth-peripheral background mode keeps the main run loop alive specifically
    // so CBPeripheralManagerDelegate callbacks can fire; a custom queue has no such guarantee.
    peripheralManager = CBPeripheralManager(
      delegate: self,
      queue: nil,
      options: [
        CBPeripheralManagerOptionShowPowerAlertKey: true,
        CBPeripheralManagerOptionRestoreIdentifierKey: "com.ibeacontransmitter.beacon"
      ]
    )

    // Restore beacon state if app was relaunched
    restoreBeaconState()

    NotificationCenter.default.addObserver(
      self,
      selector: #selector(handleAppDidEnterBackground),
      name: UIApplication.didEnterBackgroundNotification,
      object: nil
    )
    NotificationCenter.default.addObserver(
      self,
      selector: #selector(handleAppWillEnterForeground),
      name: UIApplication.willEnterForegroundNotification,
      object: nil
    )
  }

  @objc private func handleAppDidEnterBackground() {
    guard isTransmitting, let pm = peripheralManager, pm.state == .poweredOn else { return }

    NSLog("[BeaconTransmitter] App entering background — isAdvertising: \(pm.isAdvertising)")

    // Start silent audio: prevents iOS from increasing the BLE advertising interval in
    // background. Without this, iOS raises the interval from ~100 ms to 5–10 s and Android
    // receivers lose the beacon. Audio mixes with other apps and produces no audible sound.
    startSilentAudio()

    // If already advertising, bluetooth-peripheral background mode maintains it automatically.
    // Do NOT stop/restart — that gap causes Android receivers to declare the beacon lost.
    if pm.isAdvertising {
      NSLog("[BeaconTransmitter] Advertising active, bluetooth-peripheral mode will maintain it")
      return
    }

    // Advertising stopped unexpectedly — restart it with a background task guard.
    NSLog("[BeaconTransmitter] Advertising not active, starting for background")
    if backgroundTaskID != .invalid {
      UIApplication.shared.endBackgroundTask(backgroundTaskID)
    }
    backgroundTaskID = UIApplication.shared.beginBackgroundTask(withName: "BeaconAdvertising") {
      UIApplication.shared.endBackgroundTask(self.backgroundTaskID)
      self.backgroundTaskID = .invalid
    }
    if self.isTransmitting {
      self.startAdvertising()
      NSLog("[BeaconTransmitter] Advertisement started for background")
    }
    UIApplication.shared.endBackgroundTask(self.backgroundTaskID)
    self.backgroundTaskID = .invalid
  }

  @objc private func handleAppWillEnterForeground() {
    NSLog("[BeaconTransmitter] App returning to foreground — stopping silent audio")
    stopSilentAudio()
  }

  // MARK: - React Native Bridge Setup

  override static func requiresMainQueueSetup() -> Bool {
    return true
  }

  override func supportedEvents() -> [String]! {
    return [
      "BeaconTransmitterDidStart",
      "BeaconTransmitterDidStop",
      "BeaconTransmitterError",
      "BeaconTransmitterStateChange"
    ]
  }

  // MARK: - Public Methods (Called from React Native)

  @objc func startTransmitting(
    _ uuid: String,
    major: NSNumber,
    minor: NSNumber,
    identifier: String,
    measuredPower: NSNumber,
    resolver: @escaping RCTPromiseResolveBlock,
    rejecter: @escaping RCTPromiseRejectBlock
  ) {
    // Validate UUID
    guard let validUUID = UUID(uuidString: uuid) else {
      rejecter("INVALID_UUID", "The provided UUID is not valid", nil)
      return
    }

    // Store configuration
    beaconUUID = uuid
    beaconMajor = major.uint16Value
    beaconMinor = minor.uint16Value
    beaconIdentifier = identifier.isEmpty ? "com.ibeacontransmitter.region" : identifier
    self.measuredPower = measuredPower

    // Save configuration for restoration
    saveBeaconConfiguration()

    // Create beacon region
    beaconRegion = CLBeaconRegion(
      uuid: validUUID,
      major: beaconMajor,
      minor: beaconMinor,
      identifier: beaconIdentifier
    )

    // Start advertising immediately if Bluetooth is powered on, otherwise wait
    if peripheralManager!.state == .poweredOn {
      startAdvertising()
      resolver(["success": true, "message": "Beacon transmission started"])
    } else {
      shouldRestartAdvertising = true
      resolver(["success": true, "message": "Waiting for Bluetooth to power on"])
    }

    // Start location updates for background wake-ups
    startLocationUpdates()
  }

  @objc func stopTransmitting(
    _ resolver: @escaping RCTPromiseResolveBlock,
    rejecter: @escaping RCTPromiseRejectBlock
  ) {
    stopAdvertising()
    stopLocationUpdates()
    stopSilentAudio()

    isTransmitting = false
    shouldRestartAdvertising = false
    saveTransmittingState(false)

    resolver(["success": true, "message": "Beacon transmission stopped"])
  }

  @objc func isTransmittingBeacon(
    _ resolver: @escaping RCTPromiseResolveBlock,
    rejecter: @escaping RCTPromiseRejectBlock
  ) {
    resolver(["isTransmitting": isTransmitting])
  }

  @objc func checkPermissions(
    _ resolver: @escaping RCTPromiseResolveBlock,
    rejecter: @escaping RCTPromiseRejectBlock
  ) {
    var permissions: [String: Any] = [:]

    // Check Bluetooth permission
    let bluetoothAuthorization: Bool
    if #available(iOS 13.1, *) {
      bluetoothAuthorization = CBPeripheralManager.authorization == .allowedAlways
    } else {
      bluetoothAuthorization = true
    }
    permissions["bluetooth"] = bluetoothAuthorization

    // Include current Bluetooth state so JS doesn't have to wait for an event
    permissions["bluetoothState"] = bluetoothStateString()

    // Check Location permission
    let locationStatus: CLAuthorizationStatus
    if #available(iOS 14.0, *) {
      locationStatus = locationManager?.authorizationStatus ?? .notDetermined
    } else {
      locationStatus = CLLocationManager.authorizationStatus()
    }

    let locationAuthorized = locationStatus == .authorizedAlways || locationStatus == .authorizedWhenInUse
    permissions["location"] = locationAuthorized
    permissions["locationStatus"] = statusToString(locationStatus)

    resolver(permissions)
  }

  @objc func requestLocationPermission(
    _ resolver: @escaping RCTPromiseResolveBlock,
    rejecter: @escaping RCTPromiseRejectBlock
  ) {
    let currentStatus: CLAuthorizationStatus
    if #available(iOS 14.0, *) {
      currentStatus = locationManager?.authorizationStatus ?? .notDetermined
    } else {
      currentStatus = CLLocationManager.authorizationStatus()
    }

    NSLog("[BeaconTransmitter] requestLocationPermission called, current status: \(statusToString(currentStatus))")

    if currentStatus == .notDetermined {
      // Must run on main thread — schedule and resolve after dispatch
      DispatchQueue.main.async {
        NSLog("[BeaconTransmitter] Calling requestWhenInUseAuthorization")
        self.locationManager?.requestWhenInUseAuthorization()
      }
      resolver(["success": true, "status": statusToString(currentStatus)])
    } else if currentStatus == .denied || currentStatus == .restricted {
      // Already denied — must open Settings
      resolver(["success": false, "status": statusToString(currentStatus), "openSettings": true])
    } else {
      // Already granted
      resolver(["success": true, "status": statusToString(currentStatus)])
    }
  }

  @objc func getBeaconConfiguration(
    _ resolver: @escaping RCTPromiseResolveBlock,
    rejecter: @escaping RCTPromiseRejectBlock
  ) {
    let config: [String: Any] = [
      "uuid": beaconUUID,
      "major": beaconMajor,
      "minor": beaconMinor,
      "identifier": beaconIdentifier,
      "measuredPower": measuredPower
    ]
    resolver(config)
  }

  // MARK: - Private Methods

  private func startAdvertising() {
    guard let region = beaconRegion else {
      sendEvent(withName: "BeaconTransmitterError", body: ["error": "Beacon region not configured"])
      return
    }

    guard let peripheralManager = peripheralManager else {
      sendEvent(withName: "BeaconTransmitterError", body: ["error": "Peripheral manager not initialized"])
      return
    }

    // Stop any existing advertising
    if peripheralManager.isAdvertising {
      peripheralManager.stopAdvertising()
    }

    // peripheralData(withMeasuredPower:) returns NSMutableDictionary with the private
    // kCBAdvDataAppleBeaconKey that CoreBluetooth needs to format the iBeacon advertisement.
    // Iterate keys explicitly so the Swift [String:Any] conversion never silently returns nil.
    let rawData = region.peripheralData(withMeasuredPower: measuredPower)
    var advData = [String: Any]()
    rawData.enumerateKeysAndObjects { key, value, _ in
      if let stringKey = key as? String { advData[stringKey] = value }
    }

    // Start advertising
    peripheralManager.startAdvertising(advData.isEmpty ? nil : advData)

    isTransmitting = true
    shouldRestartAdvertising = false
    saveTransmittingState(true)

    NSLog("[BeaconTransmitter] Started advertising beacon: UUID=\(beaconUUID), Major=\(beaconMajor), Minor=\(beaconMinor)")
  }

  private func stopAdvertising() {
    peripheralManager?.stopAdvertising()
    isTransmitting = false
    NSLog("[BeaconTransmitter] Stopped advertising beacon")
  }

  private func startLocationUpdates() {
    guard let locationManager = locationManager else { return }

    // Use low-accuracy continuous updates so the app stays alive in background even when stationary.
    // kCLLocationAccuracyThreeKilometers uses minimal power and fires periodically regardless of movement.
    // allowsBackgroundLocationUpdates is set in the permission delegates after authorization is granted.
    locationManager.desiredAccuracy = kCLLocationAccuracyThreeKilometers
    locationManager.distanceFilter = kCLDistanceFilterNone
    locationManager.startUpdatingLocation()

    // Also monitor significant changes as a fallback wake-up mechanism
    locationManager.startMonitoringSignificantLocationChanges()

    NSLog("[BeaconTransmitter] Started location monitoring for background keep-alive")
  }

  private func stopLocationUpdates() {
    locationManager?.stopUpdatingLocation()
    locationManager?.stopMonitoringSignificantLocationChanges()
    NSLog("[BeaconTransmitter] Stopped location monitoring")
  }

  // MARK: - Silent Audio (Background Advertising Keepalive)

  private func startSilentAudio() {
    guard audioEngine == nil else { return }

    do {
      // Mix with other apps — produces no audible sound.
      let session = AVAudioSession.sharedInstance()
      try session.setCategory(.playback, options: [.mixWithOthers])
      try session.setActive(true)

      let engine = AVAudioEngine()
      let player = AVAudioPlayerNode()
      engine.attach(player)

      let format = AVAudioFormat(standardFormatWithSampleRate: 44100, channels: 1)!
      engine.connect(player, to: engine.mainMixerNode, format: format)
      engine.mainMixerNode.outputVolume = 0 // true silence

      // Schedule a looping buffer of silence
      let frameCount: AVAudioFrameCount = 4410 // 0.1 s at 44100 Hz
      guard let buffer = AVAudioPCMBuffer(pcmFormat: format, frameCapacity: frameCount) else { return }
      buffer.frameLength = frameCount // zero-initialised == silence

      try engine.start()
      player.scheduleBuffer(buffer, at: nil, options: .loops)
      player.play()

      audioEngine = engine
      audioPlayerNode = player
      NSLog("[BeaconTransmitter] Silent audio started — BLE advertising interval preserved")
    } catch {
      NSLog("[BeaconTransmitter] Failed to start silent audio: \(error)")
    }
  }

  private func stopSilentAudio() {
    guard audioEngine != nil else { return }
    audioPlayerNode?.stop()
    audioEngine?.stop()
    audioPlayerNode = nil
    audioEngine = nil
    try? AVAudioSession.sharedInstance().setActive(false, options: .notifyOthersOnDeactivation)
    NSLog("[BeaconTransmitter] Silent audio stopped")
  }

  // MARK: - State Persistence

  private func saveBeaconConfiguration() {
    let config: [String: Any] = [
      "uuid": beaconUUID,
      "major": beaconMajor,
      "minor": beaconMinor,
      "identifier": beaconIdentifier,
      "measuredPower": measuredPower
    ]
    UserDefaults.standard.set(config, forKey: kBeaconConfigKey)
    UserDefaults.standard.synchronize()
  }

  private func saveTransmittingState(_ isTransmitting: Bool) {
    UserDefaults.standard.set(isTransmitting, forKey: kIsTransmittingKey)
    UserDefaults.standard.synchronize()
  }

  private func restoreBeaconState() {
    // Restore configuration
    if let config = UserDefaults.standard.dictionary(forKey: kBeaconConfigKey) {
      beaconUUID = config["uuid"] as? String ?? ""
      beaconMajor = config["major"] as? UInt16 ?? 1
      beaconMinor = config["minor"] as? UInt16 ?? 1
      beaconIdentifier = config["identifier"] as? String ?? "com.ibeacontransmitter.region"
      measuredPower = config["measuredPower"] as? NSNumber ?? -59

      // Restore transmitting state
      let wasTransmitting = UserDefaults.standard.bool(forKey: kIsTransmittingKey)

      if wasTransmitting && !beaconUUID.isEmpty {
        NSLog("[BeaconTransmitter] Restoring beacon state: UUID=\(beaconUUID)")
        shouldRestartAdvertising = true

        // peripheralManager already initialized in init() — just mark for restart

        // Recreate beacon region
        if let uuid = UUID(uuidString: beaconUUID) {
          beaconRegion = CLBeaconRegion(
            uuid: uuid,
            major: beaconMajor,
            minor: beaconMinor,
            identifier: beaconIdentifier
          )
        }

        // Restart location updates
        startLocationUpdates()
      }
    }
  }

  // MARK: - CBPeripheralManagerDelegate

  func peripheralManagerDidUpdateState(_ peripheral: CBPeripheralManager) {
    var stateString = ""

    switch peripheral.state {
    case .unknown:
      stateString = "unknown"
    case .resetting:
      stateString = "resetting"
    case .unsupported:
      stateString = "unsupported"
      sendEvent(withName: "BeaconTransmitterError", body: ["error": "Bluetooth LE not supported on this device"])
    case .unauthorized:
      stateString = "unauthorized"
      sendEvent(withName: "BeaconTransmitterError", body: ["error": "Bluetooth permission not granted"])
    case .poweredOff:
      stateString = "poweredOff"
      sendEvent(withName: "BeaconTransmitterError", body: ["error": "Bluetooth is powered off"])
    case .poweredOn:
      stateString = "poweredOn"
      // Restart advertising if: flagged to restart OR we were transmitting (covers Bluetooth off/on while in background)
      if (shouldRestartAdvertising || isTransmitting) && beaconRegion != nil {
        startAdvertising()
      }
    @unknown default:
      stateString = "unknown"
    }

    sendEvent(withName: "BeaconTransmitterStateChange", body: ["state": stateString])
    NSLog("[BeaconTransmitter] Bluetooth state changed to: \(stateString)")
  }

  func peripheralManagerDidStartAdvertising(_ peripheral: CBPeripheralManager, error: Error?) {
    if let error = error {
      NSLog("[BeaconTransmitter] Failed to start advertising: \(error.localizedDescription)")
      sendEvent(withName: "BeaconTransmitterError", body: ["error": error.localizedDescription])
      isTransmitting = false
    } else {
      NSLog("[BeaconTransmitter] Successfully started advertising")
      sendEvent(withName: "BeaconTransmitterDidStart", body: ["success": true])
      isTransmitting = true
    }
  }

  func peripheralManager(_ peripheral: CBPeripheralManager, willRestoreState dict: [String : Any]) {
    NSLog("[BeaconTransmitter] Restoring peripheral manager state")

    // iOS is restoring our peripheral manager after app relaunch
    if let advertisementData = dict[CBPeripheralManagerRestoredStateAdvertisementDataKey] as? [String: Any] {
      NSLog("[BeaconTransmitter] Advertisement data restored: \(advertisementData)")
      isTransmitting = true
      shouldRestartAdvertising = true
    }
  }

  // MARK: - CLLocationManagerDelegate

  func locationManager(_ manager: CLLocationManager, didChangeAuthorization status: CLAuthorizationStatus) {
    NSLog("[BeaconTransmitter] Location authorization changed to: \(statusToString(status))")
    sendEvent(withName: "BeaconTransmitterStateChange", body: ["locationStatus": statusToString(status)])
    if status == .authorizedWhenInUse || status == .authorizedAlways {
      // Now safe to enable background location updates
      manager.allowsBackgroundLocationUpdates = true
      // Upgrade to Always (iOS 14+ two-step flow)
      if status == .authorizedWhenInUse {
        DispatchQueue.main.async { manager.requestAlwaysAuthorization() }
      }
    }
  }

  func locationManagerDidChangeAuthorization(_ manager: CLLocationManager) {
    if #available(iOS 14.0, *) {
      let status = manager.authorizationStatus
      NSLog("[BeaconTransmitter] Location authorization changed to: \(statusToString(status))")
      sendEvent(withName: "BeaconTransmitterStateChange", body: ["locationStatus": statusToString(status)])
      if status == .authorizedWhenInUse || status == .authorizedAlways {
        manager.allowsBackgroundLocationUpdates = true
        if status == .authorizedWhenInUse {
          DispatchQueue.main.async { manager.requestAlwaysAuthorization() }
        }
      }
    }
  }

  func locationManager(_ manager: CLLocationManager, didUpdateLocations locations: [CLLocation]) {
    // Location updated - this helps keep app alive in background
    NSLog("[BeaconTransmitter] Location updated (background wake-up)")

    // Verify beacon is still advertising — use isAdvertising as ground truth, not the local flag
    if isTransmitting && peripheralManager?.state == .poweredOn && !(peripheralManager?.isAdvertising ?? true) {
      NSLog("[BeaconTransmitter] Restarting beacon advertising after background wake-up")
      startAdvertising()
    }
  }

  func locationManager(_ manager: CLLocationManager, didFailWithError error: Error) {
    NSLog("[BeaconTransmitter] Location manager error: \(error.localizedDescription)")
  }

  // MARK: - Helper Methods

  private func bluetoothStateString() -> String {
    guard let manager = peripheralManager else { return "unknown" }
    switch manager.state {
    case .unknown:      return "unknown"
    case .resetting:    return "resetting"
    case .unsupported:  return "unsupported"
    case .unauthorized: return "unauthorized"
    case .poweredOff:   return "poweredOff"
    case .poweredOn:    return "poweredOn"
    @unknown default:   return "unknown"
    }
  }

  private func statusToString(_ status: CLAuthorizationStatus) -> String {
    switch status {
    case .notDetermined:
      return "notDetermined"
    case .restricted:
      return "restricted"
    case .denied:
      return "denied"
    case .authorizedAlways:
      return "authorizedAlways"
    case .authorizedWhenInUse:
      return "authorizedWhenInUse"
    @unknown default:
      return "unknown"
    }
  }
}
