#import <Foundation/Foundation.h>

NS_ASSUME_NONNULL_BEGIN

/// Called once per scan: with the saved photo's `file://` URL, or nil if the
/// user cancelled; or with an error message.
typedef void (^GDSScanCompletion)(NSString *_Nullable fileURL, NSString *_Nullable errorMessage);

/// The Objective-C face of the Swift scanner (`GDSDocumentScannerCore`).
///
/// The React Native module is Objective-C++, and Swift Package Manager builds
/// Objective-C++ without C++ modules, so it cannot `@import` the Swift target.
/// This class is plain Objective-C, which can, and the module only sees this
/// header. Under CocoaPods it is the same code, importing the pod's
/// generated `-Swift.h` header instead.
@interface GDSScannerBridge : NSObject

/// Takes a photo with the document camera. Must be called on the main thread.
- (void)getPicture:(GDSScanCompletion)completion;

/// Picks a photo from the photo library. Must be called on the main thread.
- (void)getPictureFromGallery:(GDSScanCompletion)completion;

@end

NS_ASSUME_NONNULL_END
