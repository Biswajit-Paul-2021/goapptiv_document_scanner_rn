// swift-tools-version: 5.9
// Swift Package Manager integration, used by React Native's SPM setup
// (`npx react-native spm`, React Native 0.87+). The same sources are also
// built by CocoaPods through GoapptivDocumentScanner.podspec.

import PackageDescription

// React Native's autolinking reaches this package through a link at
// <app>/ios/build/generated/autolinking/libs/GoapptivDocumentScanner, and
// SwiftPM resolves these paths from that link. They point at the React Native
// frameworks and at the app's generated code, which `npx react-native spm`
// puts in <app>/ios/build.
let reactNativePackagePath = "../../../../xcframeworks"
let generatedCodePackagePath = "../../../ios"

let package = Package(
    name: "GoapptivDocumentScanner",
    platforms: [
        // Vision's document segmentation needs iOS 15; React Native needs 15.1.
        .iOS("15.1")
    ],
    products: [
        .library(name: "GoapptivDocumentScanner", targets: ["GoapptivDocumentScanner"])
    ],
    dependencies: [
        .package(name: "ReactNative", path: reactNativePackagePath),
        .package(name: "React-GeneratedCode", path: generatedCodePackagePath),
    ],
    targets: [
        // The scanner itself: camera, live outline, auto-capture, corner
        // editor and cropping. Swift only, and free of React Native.
        .target(
            name: "GoapptivDocumentScannerCore",
            path: "GoapptivDocumentScannerCore",
            resources: [
                // Declares the camera's use of UserDefaults, a required-reason API.
                .process("PrivacyInfo.xcprivacy")
            ],
            linkerSettings: [
                .linkedFramework("AVFoundation"),
                .linkedFramework("Vision"),
                .linkedFramework("CoreImage"),
                .linkedFramework("UIKit"),
            ]
        ),
        // The React Native module (Objective-C++), which calls the scanner
        // through the plain Objective-C GDSScannerBridge. SwiftPM cannot mix
        // Swift with Objective-C in one target, hence the two targets.
        .target(
            name: "GoapptivDocumentScanner",
            dependencies: [
                "GoapptivDocumentScannerCore",
                .product(name: "ReactHeaders", package: "ReactNative"),
                .product(name: "ReactNativeHeaders", package: "ReactNative"),
                .product(name: "ReactNativeDependenciesHeaders", package: "ReactNative"),
                .product(name: "ReactAppHeaders", package: "React-GeneratedCode"),
            ],
            path: "GoapptivDocumentScanner",
            publicHeadersPath: "include",
            cxxSettings: [
                // Must match the prebuilt React framework's C++ ABI.
                .define("DEBUG", .when(configuration: .debug)),
                .define("NDEBUG", .when(configuration: .release)),
            ],
            linkerSettings: [
                .linkedFramework("Foundation"),
                .linkedFramework("UIKit"),
            ]
        ),
    ],
    cxxLanguageStandard: .cxx20
)
