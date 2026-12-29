package online.himeet.app;

import android.content.Intent;
import android.net.Uri;
import android.webkit.WebView;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    protected void onCreate(android.os.Bundle savedInstanceState) {
        registerPlugin(HmAuthPlugin.class);
        super.onCreate(savedInstanceState);
        handleAuthIntent(getIntent());
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        handleAuthIntent(intent);
    }

    private void handleAuthIntent(Intent intent) {
        if (intent == null || getBridge() == null) return;
        Uri data = intent.getData();
        if (data == null || !"online.himeet.app".equals(data.getScheme()) || !"auth".equals(data.getHost())) return;
        String query = data.getEncodedQuery();
        String fragment = data.getEncodedFragment();
        String suffix = (query != null && !query.isEmpty() ? "?" + query : "")
            + (fragment != null && !fragment.isEmpty() ? "#" + fragment : "");
        if (suffix.isEmpty()) return;
        // Return from OAuth in the system browser: load the same https://localhost page
        // with thirdweb's authResult/authCookie so the WebView finishes the wallet login.
        final String url = "https://localhost/" + suffix;
        WebView webView = getBridge().getWebView();
        // Call on the UI thread (onCreate/onNewIntent) so this URL wins over Capacitor's initial appUrl load.
        if (webView != null) webView.loadUrl(url);
    }
}
