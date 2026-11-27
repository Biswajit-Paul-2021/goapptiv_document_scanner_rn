package com.goapptiv.goapptiv_document_scanner;

import androidx.annotation.NonNull;
import androidx.annotation.Nullable;

import com.facebook.react.bridge.Arguments;
import com.facebook.react.bridge.Promise;
import com.facebook.react.bridge.ReactApplicationContext;
import com.facebook.react.bridge.ReadableMap;
import com.facebook.react.bridge.UiThreadUtil;
import com.facebook.react.bridge.WritableArray;
import com.facebook.react.bridge.WritableMap;

import java.util.List;
import java.util.Map;

/**
 * The React Native module. It only translates between JavaScript and
 * {@link DocumentScanner}, on whose main thread every call runs.
 */
public class GoapptivDocumentScannerModule extends NativeGoapptivDocumentScannerSpec {

    public static final String NAME = NativeGoapptivDocumentScannerSpec.NAME;

    private final DocumentScanner scanner;

    public GoapptivDocumentScannerModule(ReactApplicationContext reactContext) {
        super(reactContext);
        scanner = new DocumentScanner(reactContext, this::notifyLostResultAvailable);
        UiThreadUtil.runOnUiThread(scanner::attach);
    }

    @Override
    public void invalidate() {
        super.invalidate();
        UiThreadUtil.runOnUiThread(scanner::detach);
    }

    @Override
    public void getPicture(Promise promise) {
        promise.reject(DocumentScanner.ERROR_CODE,
                "getPicture() is not supported on Android. Use scanDocument() instead.");
    }

    @Override
    public void getPictureFromGallery(Promise promise) {
        promise.reject(DocumentScanner.ERROR_CODE,
                "getPictureFromGallery() is not supported on Android. Use scanDocument() instead.");
    }

    @Override
    public void startDocumentScanner(String id, ReadableMap options, @Nullable String tag, Promise promise) {
        Map<String, Object> scannerOptions = options.toHashMap();
        UiThreadUtil.runOnUiThread(() -> scanner.start(
                getReactApplicationContext().getCurrentActivity(), id, scannerOptions, tag,
                new DocumentScanner.ScanCallback() {
                    @Override
                    public void onSuccess(@NonNull Map<String, Object> result) {
                        promise.resolve(toWritableMap(result));
                    }

                    @Override
                    public void onError(@NonNull String message) {
                        promise.reject(DocumentScanner.ERROR_CODE, message);
                    }
                }));
    }

    @Override
    public void closeDocumentScanner(String id, Promise promise) {
        UiThreadUtil.runOnUiThread(() -> {
            scanner.close(id);
            promise.resolve(null);
        });
    }

    @Override
    public void takeLostScanResult(Promise promise) {
        UiThreadUtil.runOnUiThread(() -> {
            Map<String, Object> result = DocumentScanner.takeLostResult(getReactApplicationContext());
            promise.resolve(result == null ? null : toWritableMap(result));
        });
    }

    private void notifyLostResultAvailable() {
        try {
            emitOnLostScanResultAvailable();
        } catch (RuntimeException e) {
            // React Native 0.82's generated emitter throws when JavaScript has
            // not set it up yet. The scan stays stored; JavaScript collects it
            // when it starts listening.
        }
    }

    // Results from DocumentScanner hold only maps, lists, strings, numbers and nulls.
    @SuppressWarnings("unchecked")
    private static WritableMap toWritableMap(Map<String, Object> map) {
        WritableMap writable = Arguments.createMap();
        for (Map.Entry<String, Object> entry : map.entrySet()) {
            String key = entry.getKey();
            Object value = entry.getValue();
            if (value == null) {
                writable.putNull(key);
            } else if (value instanceof Map) {
                writable.putMap(key, toWritableMap((Map<String, Object>) value));
            } else if (value instanceof List) {
                writable.putArray(key, toWritableArray((List<Object>) value));
            } else if (value instanceof Integer) {
                writable.putInt(key, (Integer) value);
            } else if (value instanceof Number) {
                writable.putDouble(key, ((Number) value).doubleValue());
            } else if (value instanceof Boolean) {
                writable.putBoolean(key, (Boolean) value);
            } else {
                writable.putString(key, value.toString());
            }
        }
        return writable;
    }

    private static WritableArray toWritableArray(List<Object> list) {
        WritableArray writable = Arguments.createArray();
        for (Object value : list) {
            if (value == null) {
                writable.pushNull();
            } else {
                writable.pushString(value.toString());
            }
        }
        return writable;
    }
}
