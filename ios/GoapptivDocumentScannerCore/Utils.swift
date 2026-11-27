import Foundation
import UIKit

/// How a scan ended, as handed back to JavaScript.
enum ScanOutcome {
    /// The saved photo's `file://` URL, or nil if the user cancelled.
    case value(String?)
    /// Reported to JavaScript as an error with the code "DocumentScanner",
    /// the same code the Android side uses.
    case error(String)
}

enum Utils {

    /// Writes the image as a JPEG and returns its `file://` URL, which the
    /// JavaScript side turns into a path. Returns nil if the image could not be saved.
    static func saveImage(_ image: UIImage) -> String? {
        guard let directory = FileManager.default.urls(for: .libraryDirectory, in: .userDomainMask).first,
              let data = image.jpegData(compressionQuality: 1) else {
            return nil
        }
        let fileURL = directory.appendingPathComponent(uniqueFileName(fileExtension: "jpg"))
        do {
            try data.write(to: fileURL)
            return fileURL.absoluteString
        } catch {
            print("error saving file with error", error)
            return nil
        }
    }

    private static func uniqueFileName(fileExtension: String) -> String {
        let formatter = DateFormatter()
        formatter.dateFormat = "yyyyMMddhhmmsss"
        return "\(ProcessInfo.processInfo.globallyUniqueString)_\(formatter.string(from: Date())).\(fileExtension)"
    }
}
