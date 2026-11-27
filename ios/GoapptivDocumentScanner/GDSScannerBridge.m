#import "GDSScannerBridge.h"

#if __has_include("GoapptivDocumentScanner-Swift.h")
// CocoaPods, built as a static library: the Swift sources are part of this pod.
#import "GoapptivDocumentScanner-Swift.h"
#elif __has_include(<GoapptivDocumentScanner/GoapptivDocumentScanner-Swift.h>)
// CocoaPods with use_frameworks!.
#import <GoapptivDocumentScanner/GoapptivDocumentScanner-Swift.h>
#else
// Swift Package Manager: the Swift sources are their own target.
@import GoapptivDocumentScannerCore;
#endif

@implementation GDSScannerBridge {
  GDSDocumentScannerCore *_core;
}

- (instancetype)init
{
  if (self = [super init]) {
    _core = [GDSDocumentScannerCore new];
  }
  return self;
}

- (void)getPicture:(GDSScanCompletion)completion
{
  [_core getPicture:completion];
}

- (void)getPictureFromGallery:(GDSScanCompletion)completion
{
  [_core getPictureFromGallery:completion];
}

@end
