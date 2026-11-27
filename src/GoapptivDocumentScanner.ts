import {
  DocumentScannerPlatform,
  type RecoveredScanResultSubscription,
} from './DocumentScannerPlatform';
import type { DocumentScannerOptions, DocumentScanningResult } from './types';

/** Options for `getPicture()` and `getPictureFromGallery()`. */
export interface GetPictureOptions {
  /**
   * Kept for compatibility with earlier versions; it has no effect. The
   * corner editor always opens, and the user can leave the corners as found.
   */
  letUserCropImage?: boolean;
}

export class GoapptivDocumentScanner {
  /**
   * iOS only. Opens the document camera, then the corner editor, and resolves
   * with the path of the cropped JPEG, or null if the user cancelled.
   *
   * Rejects with the message "Camera access was denied" if the user refuses
   * camera access, and on Android, where `scanDocument()` is used instead.
   */
  static getPicture(_options?: GetPictureOptions): Promise<string | null> {
    return DocumentScannerPlatform.instance.getPicture();
  }

  /**
   * iOS only. Opens the photo picker, then the corner editor, and resolves
   * with the path of the cropped JPEG, or null if the user cancelled.
   */
  static getPictureFromGallery(
    _options?: GetPictureOptions
  ): Promise<string | null> {
    return DocumentScannerPlatform.instance.getPictureFromGallery();
  }

  /**
   * Android only. Opens the document scanner and returns the scan.
   *
   * `tag` is any string you choose, such as a record id. It comes back as
   * `DocumentScanningResult.tag`, including on scans delivered through
   * `addRecoveredScanResultListener()`, so you can tell what a recovered scan
   * was for.
   */
  scanDocument(
    options: DocumentScannerOptions = {},
    { tag }: { tag?: string | null } = {}
  ): Promise<DocumentScanningResult> {
    return DocumentScannerPlatform.instance.scanDocument(options, tag ?? null);
  }

  /**
   * Listens for scans that the user finished after Android had killed the app.
   *
   * On low-memory devices Android may kill the app while the scanner is open.
   * The `scanDocument()` call that was waiting for the scan disappears with
   * the app, so it can never complete. The library keeps the finished scan on
   * disk instead and delivers it here once the app runs again, whether that
   * happens before or after you start listening. Each scan is delivered once,
   * to the listeners that exist when it arrives.
   *
   * Listen once the app has started, e.g. in a `useEffect` of the screen that
   * shows scans, and call `remove()` on the returned subscription when done.
   * Android only; on other platforms `onResult` is never called.
   */
  addRecoveredScanResultListener(
    onResult: (result: DocumentScanningResult) => void,
    onError?: (error: unknown) => void
  ): RecoveredScanResultSubscription {
    return DocumentScannerPlatform.instance.addRecoveredScanResultListener(
      onResult,
      onError
    );
  }
}
