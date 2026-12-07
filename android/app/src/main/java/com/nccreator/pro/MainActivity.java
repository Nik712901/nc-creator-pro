package com.nccreator.pro;

import android.os.Bundle;
import android.view.MotionEvent;
import android.webkit.WebSettings;
import android.webkit.WebView;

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

    /**
     * Inoltra i tocchi nativi alla WebView: i componenti touch (piatti,
     * fader, crossfader, tasti del piano) ricevono un evento reale anche
     * quando il WebView usa pointer events. touch-action: none è applicato
     * via CSS sui controlli che non devono scrollare la pagina.
     */
    @Override
    public boolean dispatchTouchEvent(MotionEvent event) {
        WebView webView = getBridge() != null ? getBridge().getWebView() : null;
        if (webView != null) {
            int action = event.getActionMasked();
            String type = null;
            if (action == MotionEvent.ACTION_DOWN) {
                type = "touchstart";
            } else if (action == MotionEvent.ACTION_MOVE) {
                type = "touchmove";
            } else if (action == MotionEvent.ACTION_UP) {
                type = "touchend";
            } else if (action == MotionEvent.ACTION_CANCEL) {
                type = "touchcancel";
            }
            if (type != null) {
                String js = "(function(){try{var d=document.documentElement;"
                        + "d.dataset.nativeTouch='1';"
                        + "window.dispatchEvent(new CustomEvent('nc:native-touch',{detail:{"
                        + "type:'" + type + "',x:" + event.getX() + ",y:" + event.getY()
                        + "}}));}catch(e){}})();";
                webView.evaluateJavascript(js, null);
            }
        }
        return super.dispatchTouchEvent(event);
    }

    public void onTouchStart(MotionEvent event) {
        dispatchTouchEvent(event);
    }

    public void onTouchMove(MotionEvent event) {
        dispatchTouchEvent(event);
    }

    public void onTouchEnd(MotionEvent event) {
        dispatchTouchEvent(event);
    }
}
