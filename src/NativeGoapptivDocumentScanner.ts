import {
  TurboModuleRegistry,
  type CodegenTypes,
  type TurboModule,
} from 'react-native';

/**
 * The scanner options as sent to native code. See `DocumentScannerOptions`
 * for what each one means.
 */
export type NativeDocumentScannerOptions = {
  pageLimit: number;
  format: string;
  mode: string;
  isGalleryImport: boolean;
};

export type NativeDocumentScanningResultPdf = {
  pageCount: number;
  uri: string;
};

/** A scan as native code reports it. */
export type NativeDocumentScanningResult = {
  pdf?: NativeDocumentScanningResultPdf | null;
  images?: string[] | null;
  tag?: string | null;
};

export interface Spec extends TurboModule {
  /** iOS only. Resolves with the saved photo's `file://` URL, or null if cancelled. */
  getPicture(): Promise<string | null>;
  /** iOS only. Resolves with the saved photo's `file://` URL, or null if cancelled. */
  getPictureFromGallery(): Promise<string | null>;

  /** Android only. Opens the ML Kit document scanner. */
  startDocumentScanner(
    id: string,
    options: NativeDocumentScannerOptions,
    tag: string | null
  ): Promise<NativeDocumentScanningResult>;
  /** Releases the scanner kept for `id`. */
  closeDocumentScanner(id: string): Promise<void>;
  /**
   * Hands out the scan stored after Android killed the app, and forgets it,
   * so each stored scan is handed out once. Always null on iOS.
   */
  takeLostScanResult(): Promise<NativeDocumentScanningResult | null>;

  /** Android only. Native code has just stored a lost scan; collect it with `takeLostScanResult`. */
  readonly onLostScanResultAvailable: CodegenTypes.EventEmitter<void>;
}

export default TurboModuleRegistry.getEnforcing<Spec>(
  'GoapptivDocumentScanner'
);
