export {
  GoapptivDocumentScanner,
  type GetPictureOptions,
} from './GoapptivDocumentScanner';
export type { RecoveredScanResultSubscription } from './DocumentScannerPlatform';
export {
  DocumentFormat,
  ScannerMode,
  type DocumentScannerOptions,
  type DocumentScanningResult,
  type DocumentScanningResultPdf,
} from './types';

/**
 * @deprecated No longer used. On iOS, refused camera access is reported as an
 * error with the message "Camera access was denied".
 */
export const permissionDenied = 'PERMISSION_NOT_AVAILABLE';
