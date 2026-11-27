require "json"

package = JSON.parse(File.read(File.join(__dir__, "package.json")))

# CocoaPods integration, used by React Native's default iOS setup (RN 0.82+).
# The same sources are also built by Swift Package Manager through
# ios/Package.swift; see the README.
Pod::Spec.new do |s|
  s.name         = "GoapptivDocumentScanner"
  s.version      = package["version"]
  s.summary      = package["description"]
  s.homepage     = package["homepage"]
  s.license      = { :type => package["license"], :file => "LICENSE" }
  s.authors      = { "Goapptiv" => "BiswajitP" }

  # Vision's document segmentation needs iOS 15; React Native 0.82+ needs 15.1.
  s.platforms    = { :ios => min_ios_version_supported }
  s.source       = { :git => "https://github.com/Biswajit-Paul-2021/goapptiv_document_scanner_rn.git", :tag => "v#{s.version}" }

  # The Swift scanner (camera, corner editor, detection) and the Objective-C++
  # React Native module. Under CocoaPods they are one pod; under Swift Package
  # Manager they are two targets, as SPM cannot mix languages in one target.
  s.source_files = [
    "ios/GoapptivDocumentScannerCore/**/*.swift",
    "ios/GoapptivDocumentScanner/**/*.{h,m,mm}",
  ]
  s.private_header_files = "ios/GoapptivDocumentScanner/**/*.h"
  s.resource_bundles = {
    # Declares the camera's use of UserDefaults, a required-reason API.
    "GoapptivDocumentScanner_privacy" => ["ios/GoapptivDocumentScannerCore/PrivacyInfo.xcprivacy"],
  }

  # Apple's own frameworks only; no third-party pods.
  s.frameworks = "AVFoundation", "Vision", "CoreImage"
  s.swift_version = "5.0"

  install_modules_dependencies(s)
end
