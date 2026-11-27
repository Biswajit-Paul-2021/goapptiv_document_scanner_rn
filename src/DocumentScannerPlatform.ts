import { Platform, type EventSubscription } from 'react-native';
import NativeGoapptivDocumentScanner, {
  type Spec,
} from './NativeGoapptivDocumentScanner';
import {
  toDocumentScanningResult,
  toNativeOptions,
  type DocumentScannerOptions,
  type DocumentScanningResult,
} from './types';

/** Stops a recovered scan listener. */
export interface RecoveredScanResultSubscription {
  remove(): void;
}

type RecoveredScanResultListener = {
  onResult: (result: DocumentScanningResult) => void;
  onError?: (error: unknown) => void;
};

/**
 * Talks to the native module. One instance is shared by every
 * `GoapptivDocumentScanner` in the app; see `DocumentScannerPlatform.instance`.
 */
export class DocumentScannerPlatform {
  private static sharedInstance: DocumentScannerPlatform | undefined;

  /** The instance shared by the whole app. */
  static get instance(): DocumentScannerPlatform {
    return (DocumentScannerPlatform.sharedInstance ??=
      new DocumentScannerPlatform(NativeGoapptivDocumentScanner));
  }

  private static scannerIdCounter = 0;

  /**
   * The id of the scanner currently held by the native side, if any.
   *
   * The native side caches one scanner per id, together with the options it
   * was created with, so reusing an id silently reuses the earlier options.
   * This object is shared by every caller in the app, so an id held here
   * would be shared by the host app and any package that also depends on
   * this library. Each scan therefore gets a fresh id.
   */
  private activeScannerId: string | null = null;

  private readonly recoveredScanResultListeners =
    new Set<RecoveredScanResultListener>();
  private lostScanSubscription: EventSubscription | null = null;

  constructor(private readonly native: Spec) {}

  async getPicture(): Promise<string | null> {
    if (Platform.OS === 'android') {
      throw new Error(
        'getPicture() is not supported on Android. Use scanDocument() instead.'
      );
    }
    // The library's iOS code asks for camera access itself, and reports a
    // refusal as an error with the message "Camera access was denied".
    const fileUrl = await this.native.getPicture();
    return fileUrl != null ? filePath(fileUrl) : null;
  }

  async getPictureFromGallery(): Promise<string | null> {
    if (Platform.OS === 'android') {
      throw new Error(
        'getPictureFromGallery() is not supported on Android. Use scanDocument() instead.'
      );
    }
    // No photo library permission is needed: the system photo picker runs
    // outside the app and hands over only the photo the user picks.
    const fileUrl = await this.native.getPictureFromGallery();
    return fileUrl != null ? filePath(fileUrl) : null;
  }

  async scanDocument(
    options: DocumentScannerOptions,
    tag: string | null
  ): Promise<DocumentScanningResult> {
    // Release the scanner kept for the previous scan so its options cannot
    // leak into this one.
    await this.closeScanner();

    const scannerId = `${Date.now() * 1000}-${DocumentScannerPlatform.scannerIdCounter++}`;
    this.activeScannerId = scannerId;

    const result = await this.native.startDocumentScanner(
      scannerId,
      toNativeOptions(options),
      tag
    );
    return toDocumentScanningResult(result);
  }

  async closeScanner(): Promise<void> {
    const scannerId = this.activeScannerId;
    if (scannerId == null) return;
    this.activeScannerId = null;
    await this.native.closeDocumentScanner(scannerId);
  }

  addRecoveredScanResultListener(
    onResult: (result: DocumentScanningResult) => void,
    onError?: (error: unknown) => void
  ): RecoveredScanResultSubscription {
    const listener: RecoveredScanResultListener = { onResult, onError };
    this.recoveredScanResultListeners.add(listener);
    if (this.recoveredScanResultListeners.size === 1) {
      // Subscribed on first listen rather than in the constructor, so apps
      // that never listen never hear from native code.
      this.lostScanSubscription ??= this.native.onLostScanResultAvailable(
        () => {
          this.deliverRecoveredScanResult();
        }
      );
      // Collect a scan that was stored before anyone was listening.
      this.deliverRecoveredScanResult();
    }
    return {
      remove: () => {
        this.recoveredScanResultListeners.delete(listener);
      },
    };
  }

  /**
   * Asks the native side for its stored scan, if any, and emits it.
   *
   * Native code hands a stored scan out only once, so the listen-time check
   * and the native notification cannot both emit the same scan.
   */
  private async deliverRecoveredScanResult(): Promise<void> {
    // Without a listener the scan stays stored for the next listener.
    if (this.recoveredScanResultListeners.size === 0) return;
    let result: DocumentScanningResult | null;
    try {
      const stored = await this.native.takeLostScanResult();
      result = stored != null ? toDocumentScanningResult(stored) : null;
    } catch (error) {
      for (const listener of [...this.recoveredScanResultListeners]) {
        if (listener.onError != null) {
          listener.onError(error);
        } else {
          console.warn('[goapptiv-document-scanner-rn]', error);
        }
      }
      return;
    }
    if (result == null) return;
    for (const listener of [...this.recoveredScanResultListeners]) {
      try {
        listener.onResult(result);
      } catch (error) {
        // Reported like any uncaught error, without keeping the other
        // listeners from getting the scan.
        setTimeout(() => {
          throw error;
        }, 0);
      }
    }
  }
}

/** Turns the `file://` URL the iOS side returns into a plain file path. */
function filePath(fileUrl: string): string {
  return fileUrl.startsWith('file://')
    ? decodeURIComponent(fileUrl.slice('file://'.length))
    : fileUrl;
}
