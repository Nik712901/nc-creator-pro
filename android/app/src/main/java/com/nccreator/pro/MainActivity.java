package com.nccreator.pro;

import android.os.Bundle;
import android.webkit.WebSettings;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        // Pinch-to-zoom nativo nella WebView Android, senza i vecchi pulsanti +/-.
        WebSettings settings = getBridge().getWebView().getSettings();
        settings.setSupportZoom(true);
        settings.setBuiltInZoomControls(true);
        settings.setDisplayZoomControls(false);

        // Touch reale su piatti, slider, hot cues e pianoforte: JavaScript e
        // DOM Storage abilitati, nessun listener nativo che blocchi
        // ontouchstart / ontouchmove (gli eventi restano alla WebView).
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(true);
        settings.setMediaPlaybackRequiresUserGesture(false);
    }
}
