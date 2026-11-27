package com.goapptiv.goapptiv_document_scanner;

import androidx.annotation.NonNull;
import androidx.annotation.Nullable;

import com.facebook.react.BaseReactPackage;
import com.facebook.react.bridge.NativeModule;
import com.facebook.react.bridge.ReactApplicationContext;
import com.facebook.react.module.model.ReactModuleInfo;
import com.facebook.react.module.model.ReactModuleInfoProvider;

import java.util.HashMap;
import java.util.Map;

/** Registers {@link GoapptivDocumentScannerModule}; picked up by autolinking. */
public class GoapptivDocumentScannerPackage extends BaseReactPackage {

    @Nullable
    @Override
    public NativeModule getModule(@NonNull String name, @NonNull ReactApplicationContext reactContext) {
        if (GoapptivDocumentScannerModule.NAME.equals(name)) {
            return new GoapptivDocumentScannerModule(reactContext);
        }
        return null;
    }

    @NonNull
    @Override
    public ReactModuleInfoProvider getReactModuleInfoProvider() {
        return () -> {
            Map<String, ReactModuleInfo> modules = new HashMap<>();
            modules.put(GoapptivDocumentScannerModule.NAME, new ReactModuleInfo(
                    GoapptivDocumentScannerModule.NAME,
                    GoapptivDocumentScannerModule.class.getName(),
                    false, // canOverrideExistingModule
                    false, // needsEagerInit
                    false, // isCxxModule
                    true   // isTurboModule
            ));
            return modules;
        };
    }
}
