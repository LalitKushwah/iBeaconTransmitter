#import <React/RCTBridgeModule.h>
#import <React/RCTEventEmitter.h>

@interface RCT_EXTERN_MODULE(BeaconTransmitter, RCTEventEmitter)

// Start transmitting beacon
RCT_EXTERN_METHOD(startTransmitting:(NSString *)uuid
                  major:(nonnull NSNumber *)major
                  minor:(nonnull NSNumber *)minor
                  identifier:(NSString *)identifier
                  measuredPower:(nonnull NSNumber *)measuredPower
                  resolver:(RCTPromiseResolveBlock)resolver
                  rejecter:(RCTPromiseRejectBlock)rejecter)

// Stop transmitting beacon
RCT_EXTERN_METHOD(stopTransmitting:(RCTPromiseResolveBlock)resolver
                  rejecter:(RCTPromiseRejectBlock)rejecter)

// Check if currently transmitting
RCT_EXTERN_METHOD(isTransmittingBeacon:(RCTPromiseResolveBlock)resolver
                  rejecter:(RCTPromiseRejectBlock)rejecter)

// Check permissions
RCT_EXTERN_METHOD(checkPermissions:(RCTPromiseResolveBlock)resolver
                  rejecter:(RCTPromiseRejectBlock)rejecter)

// Request location permission
RCT_EXTERN_METHOD(requestLocationPermission:(RCTPromiseResolveBlock)resolver
                  rejecter:(RCTPromiseRejectBlock)rejecter)

// Get current beacon configuration
RCT_EXTERN_METHOD(getBeaconConfiguration:(RCTPromiseResolveBlock)resolver
                  rejecter:(RCTPromiseRejectBlock)rejecter)

@end
