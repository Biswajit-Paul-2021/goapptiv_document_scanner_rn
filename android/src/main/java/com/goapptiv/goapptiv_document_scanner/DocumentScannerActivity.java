package com.goapptiv.goapptiv_document_scanner;

import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.content.IntentSender;
import android.os.Build;
import android.os.Bundle;

import androidx.annotation.NonNull;
import androidx.annotation.Nullable;

/**
 * Opens ML Kit's document scanner and receives its result. It shows nothing
 * itself and closes as soon as the result is in.
 *
 * <p>ML Kit's scanner runs in Google Play services, outside the app, and on
 * low-memory devices Android may kill the app while it is open. When the user
 * finishes, Android restarts the app and hands the result to the activity that
 * opened the scanner. Were that the app's own activity, React Native would
 * drop the result, as it is not running yet at that point. This activity is
 * restarted on its own instead, so the result always reaches
 * {@link DocumentScanner}, which keeps it until JavaScript collects it.
 */
public class DocumentScannerActivity extends Activity {

    private static final String EXTRA_INTENT_SENDER =
            "com.goapptiv.goapptiv_document_scanner.INTENT_SENDER";
    private static final String STATE_WAS_HIDDEN = "wasHidden";
    private static final int START_DOCUMENT_ACTIVITY = 0x362738;

    /** Whether the scanner has been on top of this activity. */
    private boolean wasHidden;
    private boolean finished;

    static Intent intent(@NonNull Context context, @NonNull IntentSender scanner) {
        return new Intent(context, DocumentScannerActivity.class)
                .putExtra(EXTRA_INTENT_SENDER, scanner)
                // Invisible, so it should not animate in.
                .addFlags(Intent.FLAG_ACTIVITY_NO_ANIMATION);
    }

    @Override
    protected void onCreate(@Nullable Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
            overrideActivityTransition(OVERRIDE_TRANSITION_CLOSE, 0, 0);
        }
        if (savedInstanceState != null) {
            // Restarted after the system killed the app: the scanner is still
            // open, or its result is about to arrive.
            wasHidden = savedInstanceState.getBoolean(STATE_WAS_HIDDEN, true);
            return;
        }
        IntentSender scanner = scannerIntentSender();
        if (scanner == null) {
            launchFailed();
            return;
        }
        try {
            startIntentSenderForResult(scanner, START_DOCUMENT_ACTIVITY, null, 0, 0, 0);
        } catch (IntentSender.SendIntentException | RuntimeException e) {
            launchFailed();
        }
    }

    @Override
    protected void onSaveInstanceState(@NonNull Bundle outState) {
        super.onSaveInstanceState(outState);
        outState.putBoolean(STATE_WAS_HIDDEN, true);
    }

    @Override
    protected void onStop() {
        super.onStop();
        wasHidden = true;
    }

    @Override
    protected void onResume() {
        super.onResume();
        // Back on top without a result, which ML Kit should never do. Closing
        // keeps an invisible activity from blocking the app.
        if (wasHidden && !finished) {
            DocumentScanner.onScanActivityResult(getApplicationContext(), Activity.RESULT_CANCELED, null);
            close();
        }
    }

    @Override
    protected void onDestroy() {
        super.onDestroy();
        // Closed from outside before the scanner returned, e.g. when tapping the
        // app's icon cleared its task. Ends the JavaScript call, which would
        // otherwise wait forever and block every later scan.
        if (isFinishing() && !finished) {
            finished = true;
            DocumentScanner.onScanActivityResult(getApplicationContext(), Activity.RESULT_CANCELED, null);
        }
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, @Nullable Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode != START_DOCUMENT_ACTIVITY) return;
        DocumentScanner.onScanActivityResult(getApplicationContext(), resultCode, data);
        close();
    }

    private void launchFailed() {
        DocumentScanner.onScanLaunchFailed();
        close();
    }

    @SuppressWarnings("deprecation")
    private void close() {
        finished = true;
        finish();
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
            // Replaced by overrideActivityTransition() in onCreate() on API 34+.
            overridePendingTransition(0, 0);
        }
    }

    @Nullable
    @SuppressWarnings("deprecation")
    private IntentSender scannerIntentSender() {
        Intent intent = getIntent();
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            return intent.getParcelableExtra(EXTRA_INTENT_SENDER, IntentSender.class);
        }
        return intent.getParcelableExtra(EXTRA_INTENT_SENDER);
    }
}
