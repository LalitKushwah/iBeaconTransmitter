import UIKit
import React
import React_RCTAppDelegate
import ReactAppDependencyProvider
import BackgroundTasks

@main
class AppDelegate: UIResponder, UIApplicationDelegate {
  var window: UIWindow?

  var reactNativeDelegate: ReactNativeDelegate?
  var reactNativeFactory: RCTReactNativeFactory?

  func application(
    _ application: UIApplication,
    didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]? = nil
  ) -> Bool {
    let delegate = ReactNativeDelegate()
    let factory = RCTReactNativeFactory(delegate: delegate)
    delegate.dependencyProvider = RCTAppDependencyProvider()

    reactNativeDelegate = delegate
    reactNativeFactory = factory

    window = UIWindow(frame: UIScreen.main.bounds)

    factory.startReactNative(
      withModuleName: "iBeaconTransmitter",
      in: window,
      launchOptions: launchOptions
    )

    // Check if launched due to Bluetooth state restoration
    if let peripheralManagerIdentifiers = launchOptions?[UIApplication.LaunchOptionsKey.bluetoothPeripherals] as? [String] {
      NSLog("[AppDelegate] App relaunched for Bluetooth restoration: \(peripheralManagerIdentifiers)")
      // The BeaconTransmitter module will handle restoration automatically
    }

    // Register background task for periodic beacon refresh (iOS 13+)
    if #available(iOS 13.0, *) {
      registerBackgroundTasks()
    }

    return true
  }

  func applicationDidEnterBackground(_ application: UIApplication) {
    NSLog("[AppDelegate] App entering background - beacon advertising continues")

    // Schedule background task for beacon verification (iOS 13+)
    if #available(iOS 13.0, *) {
      scheduleBeaconRefresh()
    }
  }

  func applicationWillEnterForeground(_ application: UIApplication) {
    NSLog("[AppDelegate] App entering foreground")
  }

  func applicationDidBecomeActive(_ application: UIApplication) {
    NSLog("[AppDelegate] App became active")
  }

  // MARK: - Background Tasks (iOS 13+)

  @available(iOS 13.0, *)
  private func registerBackgroundTasks() {
    BGTaskScheduler.shared.register(
      forTaskWithIdentifier: "com.ibeacontransmitter.refresh",
      using: nil
    ) { task in
      self.handleBeaconRefresh(task: task as! BGProcessingTask)
    }

    NSLog("[AppDelegate] Registered background task for beacon refresh")
  }

  @available(iOS 13.0, *)
  private func scheduleBeaconRefresh() {
    let request = BGProcessingTaskRequest(identifier: "com.ibeacontransmitter.refresh")
    request.earliestBeginDate = Date(timeIntervalSinceNow: 15 * 60) // 15 minutes
    request.requiresNetworkConnectivity = false
    request.requiresExternalPower = false

    do {
      try BGTaskScheduler.shared.submit(request)
      NSLog("[AppDelegate] Scheduled background beacon refresh")
    } catch {
      NSLog("[AppDelegate] Failed to schedule background task: \(error.localizedDescription)")
    }
  }

  @available(iOS 13.0, *)
  private func handleBeaconRefresh(task: BGProcessingTask) {
    NSLog("[AppDelegate] Background task: Verifying beacon status")

    // Schedule next refresh
    scheduleBeaconRefresh()

    // Mark task as completed
    task.setTaskCompleted(success: true)
  }
}

class ReactNativeDelegate: RCTDefaultReactNativeFactoryDelegate {
  override func sourceURL(for bridge: RCTBridge) -> URL? {
    self.bundleURL()
  }

  override func bundleURL() -> URL? {
#if DEBUG
    RCTBundleURLProvider.sharedSettings().jsBundleURL(forBundleRoot: "index")
#else
    Bundle.main.url(forResource: "main", withExtension: "jsbundle")
#endif
  }
}
