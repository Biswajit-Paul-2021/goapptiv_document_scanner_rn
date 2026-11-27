# GoApptiv Document Scanner for React Native

A document scanner library for scanning invoice and KYC documents with edge detection and cropping facility.

This is the React Native version of the [`goapptiv_document_scanner`](https://github.com/Biswajit-Paul-2021/goapptiv_document_scanner) Flutter plugin, with the same features and native code:

- **iOS**: a camera that outlines the document live and takes the photo by itself, a corner editor, and cropping. Built on Apple's own frameworks (AVFoundation, Vision, Core Image).
- **Android**: Google's [ML Kit document scanner](https://developers.google.com/ml-kit/vision/doc-scanner), with recovery of scans finished after Android killed the app.

## Requirements

| | Minimum |
| --- | --- |
| React Native | 0.82 (New Architecture, the only one since 0.82) |
| iOS | 15.1 |
| Android | API 24 |

The iOS code can be integrated with **CocoaPods** (React Native's default) or with **Swift Package Manager** (React Native 0.87 and later). See [iOS](#ios).

## Installation

```sh
npm install github:Biswajit-Paul-2021/goapptiv_document_scanner_rn#main
# or
yarn add goapptiv-document-scanner-rn@github:Biswajit-Paul-2021/goapptiv_document_scanner_rn#main
```

The package builds its JavaScript when installed from git. It is a Turbo Module, linked automatically on both platforms.

## Usage/Examples

```tsx
import { Platform } from 'react-native';
import {
  DocumentFormat,
  GoapptivDocumentScanner,
  ScannerMode,
} from 'goapptiv-document-scanner-rn';

const goapptivDocumentScanner = new GoapptivDocumentScanner();

async function scan() {
  if (Platform.OS === 'android') {
    try {
      const result = await goapptivDocumentScanner.scanDocument({
        documentFormat: DocumentFormat.jpeg,
        isGalleryImport: true,
        mode: ScannerMode.baseMode,
      });
      console.log(result); // { pdf: null, images: ['/data/user/0/…/scan.jpg'], tag: null }
    } catch (e) {
      console.log(e);
    }
  } else {
    try {
      const imagePath = await GoapptivDocumentScanner.getPicture();
      if (imagePath != null) {
        console.log(imagePath); // '/var/mobile/Containers/Data/…/Library/….jpg'
      }
    } catch (e) {
      console.log(e);
    }
  }
}
```

All file paths are plain paths, without `file://`. To show one in an `<Image>`, use `{ uri: 'file://' + path }`.

Errors are rejected as `Error`s whose `code` is `'DocumentScanner'`, on both platforms.

### API

| | iOS | Android |
| --- | --- | --- |
| `GoapptivDocumentScanner.getPicture()` → `Promise<string \| null>` | Camera, then corner editor. `null` if cancelled. | Rejects; use `scanDocument()`. |
| `GoapptivDocumentScanner.getPictureFromGallery()` → `Promise<string \| null>` | Photo picker, then corner editor. `null` if cancelled. | Rejects; use `scanDocument()`. |
| `scanner.scanDocument(options?, { tag? })` → `Promise<DocumentScanningResult>` | Rejects; use `getPicture()`. | ML Kit scanner. Rejects with `"Operation cancelled"` if cancelled. |
| `scanner.addRecoveredScanResultListener(onResult, onError?)` → `{ remove() }` | Never called. | Scans finished after Android killed the app. |

`DocumentScannerOptions` (all optional):

| Option | Default | |
| --- | --- | --- |
| `documentFormat` | `DocumentFormat.jpeg` | `DocumentFormat.jpeg` or `DocumentFormat.pdf` |
| `pageLimit` | `1` | Most pages in one scan |
| `mode` | `ScannerMode.baseMode` | `baseMode`, `filterMode` (adds filters) or `fullMode` (adds ML cleanup) |
| `isGalleryImport` | `false` | Allow importing from the photo gallery |

`DocumentScanningResult`: `{ pdf: { pageCount, uri } | null, images: string[], tag: string | null }`.

The `letUserCropImage` option of `getPicture()` and `getPictureFromGallery()` is accepted for compatibility but has no effect: the corner editor always opens.

### iOS

The library asks for camera access itself the first time the camera opens, so it only needs the camera usage description in your `Info.plist`:

```xml
<key>NSCameraUsageDescription</key>
<string>Can I use the camera please?</string>
```

If the user refuses, `getPicture()` rejects with the message "Camera access was denied"; the user can then allow it in the Settings app.

Picking from the gallery needs no photo library permission: the system photo picker runs outside your app and hands over only the photo the user picks.

The library includes a privacy manifest declaring its use of `UserDefaults` (to remember the camera's Auto/Manual choice).

How it works:

- `getPicture()` opens a camera that outlines the document live as the user aims. In "Auto" mode (the default; tap it to switch to "Manual") the photo is taken by itself once the document has held still for about a second, and the outline turns green just before. The shutter button works in both modes. After the photo is taken, a corner editor opens; "Retake" goes back to the camera.
- `getPictureFromGallery()` opens the photo picker, then the same corner editor for the picked photo.
- The editor starts with the corners the library found (`VNDetectDocumentSegmentationRequest`), or a frame just inside the photo's edges if it found none. The user drags the corners, or the bar in the middle of an edge to move that whole edge (up and down for the top and bottom, sideways for the sides). While dragging, a magnified view shows the point being moved. The rotate button turns the photo a quarter turn at a time, and "Done" returns the document cropped, straightened and turned.
- If the user cancels, both resolve with `null`.
- The camera doesn't run on the iOS simulator; use a real device. (On the simulator `getPicture()` rejects with "No camera available on this device".)

#### CocoaPods (default)

Nothing to set up: autolinking adds the `GoapptivDocumentScanner` pod. After installing the package, run:

```sh
cd ios && pod install
```

It works with static libraries (the default) and with `use_frameworks!`.

#### Swift Package Manager (React Native 0.87+)

React Native 0.87 and later can build an app's iOS dependencies with Swift Package Manager instead of CocoaPods, through `npx react-native spm`. The library ships its own `ios/Package.swift`, which React Native's SPM autolinking picks up, so no scaffolding or patching is needed:

```sh
# Move an existing CocoaPods app over to SwiftPM (once):
npx react-native spm add --deintegrate
# After adding or updating native dependencies:
npx react-native spm update
```

Then build in Xcode as usual. SwiftPM cannot mix Swift and Objective-C in one target, so the package has two: `GoapptivDocumentScannerCore` (the Swift scanner, free of React Native) and `GoapptivDocumentScanner` (the React Native module). React Native's "remote" SPM mode (`RN_SPM_REMOTE_URL`) is not supported; use the default local mode.

### Android

The library's Android code is written in Java, so it needs no particular Kotlin version in your app. The minimum Android SDK version is 24, which is React Native's own minimum.

The ML Kit scanner runs in Google Play services, which downloads it on first use. It handles the camera, gallery import, cropping and filters itself, so the library needs no permissions.

### Recovering scans after Android kills the app

On low-memory devices Android may kill the app while the scanner is open. When the user finishes scanning, the app restarts, and the `scanDocument()` call that was waiting can no longer complete. The library keeps the finished scan and delivers it through `addRecoveredScanResultListener()` instead. Listen once the app has started; a scan stored before you listen is delivered as soon as you do.

```tsx
useEffect(() => {
  const recoveredScans = goapptivDocumentScanner.addRecoveredScanResultListener(
    (result) => {
      // Same result as scanDocument() would have returned.
      console.log(result);
    }
  );
  return () => recoveredScans.remove();
}, []);
```

A recovered scan has lost the context it was started from: the screen, bottom sheet or list item that asked for it. Pass a `tag` when scanning to know what it was for. The tag is saved with the scan and comes back as `result.tag`.

```tsx
await goapptivDocumentScanner.scanDocument(options, {
  tag: `customer-proof:${customerId}`,
});

goapptivDocumentScanner.addRecoveredScanResultListener((result) => {
  const tag = result.tag;
  if (tag != null && tag.startsWith('customer-proof:')) {
    uploadProof(tag.substring('customer-proof:'.length), result.images[0]);
  }
});
```

Listen in one place that is always on screen after the app restarts, such as the screen hosting the bottom tab navigator. Don't listen inside list items or bottom sheets: they may not be mounted, and each scan is delivered only to the listeners that exist when it arrives.

To also return the user to the screen they were on, persist your navigation state, e.g. with React Navigation's [state persistence](https://reactnavigation.org/docs/state-persistence/).

How it works: the library opens ML Kit's scanner from a small invisible activity of its own rather than from your app's activity. When Android restarts the app to deliver the result, it restarts that activity first, before React Native is running, so the result is saved instead of being dropped.

## Troubleshooting: React Native 0.82 with Xcode 27

These come from React Native 0.82 itself, not from this library, but you will meet them when building a 0.82 app with Xcode 27:

- **`fmt` fails to compile** ("call to consteval function … is not a constant expression"). Use React Native's prebuilt core and dependencies, so `fmt` is not compiled from source: `cd ios && RCT_USE_RN_DEP=1 RCT_USE_PREBUILT_RNCORE=1 pod install`.
- **The app crashes at launch on iOS 27** in `_UIApplicationEvaluateRuntimeIssueForNoSceneLifecycleAdoption`. iOS 27 requires apps to adopt the UIScene lifecycle, which React Native 0.82's app template predates. Add a scene delegate to the app (as React Native 0.88's template does), or test on iOS 26 or earlier until you do. The library works with and without scenes.

## Example app

The [example app](example/) shows both platforms' flows. See [CONTRIBUTING.md](CONTRIBUTING.md) to run it.

## Authors

- [@BiswajitP](https://github.com/Biswajit-Paul-2021)
