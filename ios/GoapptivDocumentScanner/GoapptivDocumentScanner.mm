#import "GoapptivDocumentScanner.h"
#import "GDSScannerBridge.h"

/// Same error code as the Android side.
static NSString *const GDSErrorCode = @"DocumentScanner";

@implementation GoapptivDocumentScanner {
  GDSScannerBridge *_scanner;
}

- (instancetype)init
{
  if (self = [super init]) {
    _scanner = [GDSScannerBridge new];
  }
  return self;
}

+ (NSString *)moduleName
{
  return @"GoapptivDocumentScanner";
}

// The scanner presents UIKit screens, so every call runs on the main thread.
- (dispatch_queue_t)methodQueue
{
  return dispatch_get_main_queue();
}

+ (BOOL)requiresMainQueueSetup
{
  return NO;
}

/// Settles the JavaScript promise once the scan ends.
static GDSScanCompletion GDSSettle(RCTPromiseResolveBlock resolve, RCTPromiseRejectBlock reject)
{
  return ^(NSString *_Nullable fileURL, NSString *_Nullable errorMessage) {
    if (errorMessage != nil) {
      reject(GDSErrorCode, errorMessage, nil);
    } else {
      resolve(fileURL);
    }
  };
}

- (void)getPicture:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject
{
  [_scanner getPicture:GDSSettle(resolve, reject)];
}

- (void)getPictureFromGallery:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject
{
  [_scanner getPictureFromGallery:GDSSettle(resolve, reject)];
}

// ML Kit's document scanner is Android only; iOS uses getPicture() and
// getPictureFromGallery().
- (void)startDocumentScanner:(NSString *)id
                     options:(JS::NativeGoapptivDocumentScanner::NativeDocumentScannerOptions &)options
                         tag:(NSString *_Nullable)tag
                     resolve:(RCTPromiseResolveBlock)resolve
                      reject:(RCTPromiseRejectBlock)reject
{
  reject(
      GDSErrorCode,
      @"scanDocument() is not supported on iOS. Use getPicture() or getPictureFromGallery() instead.",
      nil);
}

- (void)closeDocumentScanner:(NSString *)id resolve:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject
{
  resolve(nil);
}

// iOS never loses a scan to the app being killed: the scanner runs inside the
// app, so it goes away with it.
- (void)takeLostScanResult:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject
{
  resolve(nil);
}

- (std::shared_ptr<facebook::react::TurboModule>)getTurboModule:
    (const facebook::react::ObjCTurboModule::InitParams &)params
{
  return std::make_shared<facebook::react::NativeGoapptivDocumentScannerSpecJSI>(params);
}

@end
