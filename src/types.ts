import type {
  NativeDocumentScannerOptions,
  NativeDocumentScanningResult,
} from './NativeGoapptivDocumentScanner';

/** The formats the Android scanner can return the scan in. */
export const DocumentFormat = {
  pdf: 'pdf',
  jpeg: 'jpeg',
} as const;
export type DocumentFormat =
  (typeof DocumentFormat)[keyof typeof DocumentFormat];

/** Which of the Android scanner's features are enabled. */
export const ScannerMode = {
  /** Basic editing: crop, rotate, reorder pages. */
  baseMode: 'base',
  /** Basic editing plus image filters. */
  filterMode: 'filter',
  /** Everything, including ML-powered cleanup such as erasing stains. */
  fullMode: 'full',
} as const;
export type ScannerMode = (typeof ScannerMode)[keyof typeof ScannerMode];

/** Options for `scanDocument()`. Every option has a default. */
export interface DocumentScannerOptions {
  /**
   * Sets scanner result formats.
   * Available formats: PDF, JPG and default format is JPG.
   */
  documentFormat?: DocumentFormat;
  /**
   * Sets a page limit for the maximum number of pages that can be scanned in
   * a single scanning session. default = 1.
   */
  pageLimit?: number;
  /**
   * Sets the scanner mode which determines what features are enabled.
   * default = ScannerMode.baseMode.
   */
  mode?: ScannerMode;
  /**
   * Enable or disable the capability to import from the photo gallery.
   * default = false.
   */
  isGalleryImport?: boolean;
}

export interface DocumentScanningResultPdf {
  /** Returns the number of page being scanned. */
  pageCount: number;
  /** Returns the PDF file path. */
  uri: string;
}

export interface DocumentScanningResult {
  /**
   * Returns the PDF result or null if `DocumentFormat.pdf` was not specified
   * when creating the scanner options.
   */
  pdf: DocumentScanningResultPdf | null;
  /**
   * Returns the scanned images' file paths, or an empty list if
   * `DocumentFormat.jpeg` was not specified when creating the scanner options.
   */
  images: string[];
  /**
   * The `tag` passed to `scanDocument()` for this scan, if any.
   *
   * Use it to tell which screen, form field or record a scan belongs to,
   * especially for scans arriving through `addRecoveredScanResultListener()`.
   */
  tag: string | null;
}

/** The options as sent to native code, with every default filled in. */
export function toNativeOptions(
  options: DocumentScannerOptions
): NativeDocumentScannerOptions {
  return {
    pageLimit: options.pageLimit ?? 1,
    format: options.documentFormat ?? DocumentFormat.jpeg,
    mode: options.mode ?? ScannerMode.baseMode,
    isGalleryImport: options.isGalleryImport ?? false,
  };
}

export function toDocumentScanningResult(
  result: NativeDocumentScanningResult
): DocumentScanningResult {
  return {
    pdf:
      result.pdf != null
        ? { pageCount: result.pdf.pageCount, uri: result.pdf.uri }
        : null,
    images: result.images != null ? [...result.images] : [],
    tag: result.tag ?? null,
  };
}
