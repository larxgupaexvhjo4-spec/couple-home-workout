package com.youhu.coupleworkout;

import android.os.Bundle;
import android.webkit.WebView;
import androidx.activity.OnBackPressedCallback;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(ApkUpdaterPlugin.class);
        registerPlugin(VoiceCoachPlugin.class);
        super.onCreate(savedInstanceState);

        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                WebView webView = getBridge() != null ? getBridge().getWebView() : null;
                if (webView == null) {
                    setEnabled(false);
                    finish();
                    return;
                }
                webView.evaluateJavascript(
                    "(window.__handleNativeBack ? window.__handleNativeBack() : 'exit')",
                    result -> {
                        if (result != null && result.contains("exit")) {
                            runOnUiThread(() -> {
                                setEnabled(false);
                                finish();
                            });
                        }
                    }
                );
            }
        });
    }
}
