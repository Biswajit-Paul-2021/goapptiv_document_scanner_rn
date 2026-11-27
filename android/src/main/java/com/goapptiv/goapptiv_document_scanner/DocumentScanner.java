package com.goapptiv.goapptiv_document_scanner;

import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;

import androidx.annotation.NonNull;
import androidx.annotation.Nullable;

import com.google.mlkit.vision.documentscanner.GmsDocumentScanner;
import com.google.mlkit.vision.documentscanner.GmsDocumentScannerOptions;
import com.google.mlkit.vision.documentscanner.GmsDocumentScanning;
import com.google.mlkit.vision.documentscanner.GmsDocumentScanningResult;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.File;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;

/**
 * Runs ML Kit's document scanner, one scan at a time, and keeps a finished scan
 * whose JavaScript caller is gone so it can be delivered later.
 *
 * <p>Knows nothing about React Native; {@link GoapptivDocumentScannerModule}
 * connects it to JavaScript. Everything here runs on the main thread.
 */
final class DocumentScanner {

    /** Same error code as the iOS side. */
    static final String ERROR_CODE = "DocumentScanner";

    private static final String PREFS_NAME = "goapptiv_document_scanner";
    private static final String KEY_LOST_RESULT = "lost_scan_result";
    private static final String KEY_PENDING_TAG = "pending_scan_tag";

    /** Receives the outcome of one scan. */
    interface ScanCallback {
        void onSuccess(@NonNull Map<String, Object> result);

        void onError(@NonNull String message);
    }

    /** Told when a lost scan has been stored, so JavaScript can collect it. */
    interface LostResultListener {
        void onLostResultAvailable();
    }

    /**
     * The scanner of the running React Native instance, if any. Scan results
     * arrive in {@link DocumentScannerActivity}, which finds the scanner here.
     */
    @Nullable
    private static DocumentScanner current;

    private final Map<String, GmsDocumentScanner> instances = new HashMap<>();
    private final Context context;
    private final LostResultListener lostResultListener;
    @Nullable
    private ScanCallback pendingResult;

    DocumentScanner(@NonNull Context context, @NonNull LostResultListener lostResultListener) {
        this.context = context.getApplicationContext();
        this.lostResultListener = lostResultListener;
    }

    /** Makes this the scanner that receives scan results. */
    void attach() {
        current = this;
    }

    /**
     * Stops receiving scan results, e.g. when React Native reloads. A scan that
     * finishes afterwards is kept as a lost scan.
     */
    void detach() {
        if (current == this) current = null;
        pendingResult = null;
        instances.clear();
    }

    void start(@Nullable Activity activity, @NonNull String id, @NonNull Map<String, Object> options,
               @Nullable String tag, @NonNull ScanCallback result) {
        if (pendingResult != null) {
            result.onError("Document scanner is already active");
            return;
        }
        if (activity == null) {
            result.onError("No activity available");
            return;
        }

        GmsDocumentScanner scanner = instances.get(id);
        // Create a new scanner instance if it doesn't exist
        if (scanner == null) {
            GmsDocumentScannerOptions scannerOptions;
            try {
                scannerOptions = parseOptions(options);
            } catch (IllegalArgumentException e) {
                result.onError(Objects.toString(e.getMessage(), "Invalid options"));
                return;
            }
            scanner = GmsDocumentScanning.getClient(scannerOptions);
            instances.put(id, scanner);
        }

        // Written to disk, not kept in memory, so the tag still matches the scan
        // if the system kills the app before the scan finishes.
        SharedPreferences.Editor editor = prefs(context).edit();
        if (tag != null) {
            editor.putString(KEY_PENDING_TAG, tag);
        } else {
            editor.remove(KEY_PENDING_TAG);
        }
        editor.commit();

        pendingResult = result;
        scanner.getStartScanIntent(activity)
                .addOnSuccessListener(intentSender -> {
                    // Started from an activity of our own rather than the app's,
                    // so the result reaches this library even when the system has
                    // killed the app and React Native is not running yet.
                    try {
                        activity.startActivity(DocumentScannerActivity.intent(activity, intentSender));
                    } catch (RuntimeException e) {
                        finishWithError("Failed to start document scanner");
                    }
                })
                .addOnFailureListener(e -> finishWithError("Failed to start document scanner"));
    }

    void close(@Nullable String id) {
        instances.remove(id);
    }

    static GmsDocumentScannerOptions parseOptions(@NonNull Map<String, Object> options) {
        boolean isGalleryImportAllowed = Boolean.TRUE.equals(options.get("isGalleryImport"));
        // Numbers from JavaScript arrive as doubles.
        Object pageLimitValue = options.get("pageLimit");
        int pageLimit = pageLimitValue instanceof Number ? ((Number) pageLimitValue).intValue() : 1;
        String baseMode = Objects.toString(options.get("mode"), "base");
        int format;
        switch (Objects.toString(options.get("format"), "")) {
            case "pdf" -> format = GmsDocumentScannerOptions.RESULT_FORMAT_PDF;
            case "jpeg" -> format = GmsDocumentScannerOptions.RESULT_FORMAT_JPEG;
            default -> throw new IllegalArgumentException("Not a format:" + options.get("format"));
        }
        int mode = switch (baseMode) {
            case "filter" -> GmsDocumentScannerOptions.SCANNER_MODE_BASE_WITH_FILTER;
            case "full" -> GmsDocumentScannerOptions.SCANNER_MODE_FULL;
            default -> GmsDocumentScannerOptions.SCANNER_MODE_BASE;
        };
        return new GmsDocumentScannerOptions.Builder()
                .setGalleryImportAllowed(isGalleryImportAllowed)
                .setPageLimit(pageLimit)
                .setResultFormats(format)
                .setScannerMode(mode)
                .build();
    }

    private static Map<String, Object> toResultMap(@NonNull Context context,
                                                   @NonNull GmsDocumentScanningResult result) {
        Map<String, Object> resultMap = new HashMap<>();

        GmsDocumentScanningResult.Pdf pdf = result.getPdf();
        if (pdf != null) {
            Map<String, Object> pdfMap = new HashMap<>();
            pdfMap.put("pageCount", pdf.getPageCount());
            pdfMap.put("uri", pdf.getUri().getPath());
            resultMap.put("pdf", pdfMap);
        } else {
            resultMap.put("pdf", null);
        }

        List<GmsDocumentScanningResult.Page> pages = result.getPages();
        if (pages != null && !pages.isEmpty()) {
            List<String> imageUris = new ArrayList<>();
            for (GmsDocumentScanningResult.Page page : pages) {
                imageUris.add(page.getImageUri().getPath());
            }
            resultMap.put("images", imageUris);
        } else {
            resultMap.put("images", null);
        }
        resultMap.put("tag", prefs(context).getString(KEY_PENDING_TAG, null));
        return resultMap;
    }

    // Results, delivered by DocumentScannerActivity.

    /** ML Kit's scanner has closed with [resultCode]. */
    static void onScanActivityResult(@NonNull Context context, int resultCode, @Nullable Intent intent) {
        try {
            DocumentScanner scanner = current;
            if (scanner != null && scanner.pendingResult != null) {
                scanner.deliverActivityResult(resultCode, intent);
                return;
            }
            // The JavaScript call that started this scan no longer exists, e.g.
            // the app was killed while the scanner was open. Keep a finished scan
            // so it can be delivered through the recovered scan listeners.
            if (resultCode == Activity.RESULT_OK) {
                GmsDocumentScanningResult result =
                        GmsDocumentScanningResult.fromActivityResultIntent(intent);
                if (result != null) keepLostResult(context, result);
                if (result != null && scanner != null) scanner.lostResultListener.onLostResultAvailable();
            }
        } finally {
            // The scan is over either way; its tag is now in the result, if any.
            clearPendingTag(context);
        }
    }

    /** ML Kit's scanner could not be opened. */
    static void onScanLaunchFailed() {
        DocumentScanner scanner = current;
        if (scanner != null) scanner.finishWithError("Failed to start document scanner");
    }

    private void deliverActivityResult(int resultCode, @Nullable Intent intent) {
        if (resultCode == Activity.RESULT_OK) {
            GmsDocumentScanningResult result =
                    GmsDocumentScanningResult.fromActivityResultIntent(intent);
            if (result != null) {
                ScanCallback callback = Objects.requireNonNull(pendingResult);
                pendingResult = null;
                callback.onSuccess(toResultMap(context, result));
            } else {
                finishWithError("Invalid scan result");
            }
        } else if (resultCode == Activity.RESULT_CANCELED) {
            finishWithError("Operation cancelled");
        } else {
            finishWithError("Unknown Error");
        }
    }

    private void finishWithError(String message) {
        if (pendingResult == null) return;
        ScanCallback result = pendingResult;
        pendingResult = null;
        result.onError(message);
    }

    // Lost scans.

    /**
     * Keeps a scan result whose JavaScript caller is gone, which happens when the
     * system kills the app, or React Native reloads, while the scanner is open.
     * The result is written to disk so that it also survives the process being
     * restarted.
     */
    private static void keepLostResult(@NonNull Context context, @NonNull GmsDocumentScanningResult result) {
        String json = new JSONObject(toResultMap(context, result)).toString();
        // commit() rather than apply(): the process may be killed again soon,
        // and this is the only copy of the user's scan.
        prefs(context).edit().putString(KEY_LOST_RESULT, json).commit();
    }

    /**
     * Returns the stored lost result and removes it, so each result is handed
     * out once. Files the system has since deleted from the cache are dropped.
     */
    @Nullable
    static Map<String, Object> takeLostResult(@NonNull Context context) {
        SharedPreferences prefs = prefs(context);
        String json = prefs.getString(KEY_LOST_RESULT, null);
        if (json == null) return null;
        prefs.edit().remove(KEY_LOST_RESULT).commit();

        try {
            JSONObject stored = new JSONObject(json);

            Map<String, Object> pdfMap = null;
            JSONObject pdf = stored.optJSONObject("pdf");
            if (pdf != null && fileExists(pdf.optString("uri", null))) {
                pdfMap = new HashMap<>();
                pdfMap.put("pageCount", pdf.getInt("pageCount"));
                pdfMap.put("uri", pdf.getString("uri"));
            }

            List<String> images = new ArrayList<>();
            JSONArray storedImages = stored.optJSONArray("images");
            if (storedImages != null) {
                for (int i = 0; i < storedImages.length(); i++) {
                    String path = storedImages.optString(i, null);
                    if (fileExists(path)) images.add(path);
                }
            }

            if (pdfMap == null && images.isEmpty()) return null;
            Map<String, Object> resultMap = new HashMap<>();
            resultMap.put("pdf", pdfMap);
            resultMap.put("images", images.isEmpty() ? null : images);
            resultMap.put("tag", stored.isNull("tag") ? null : stored.getString("tag"));
            return resultMap;
        } catch (JSONException e) {
            return null;
        }
    }

    private static boolean fileExists(@Nullable String path) {
        return path != null && new File(path).exists();
    }

    private static void clearPendingTag(@NonNull Context context) {
        prefs(context).edit().remove(KEY_PENDING_TAG).commit();
    }

    private static SharedPreferences prefs(@NonNull Context context) {
        return context.getApplicationContext().getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
    }
}
