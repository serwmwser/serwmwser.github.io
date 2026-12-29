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
        // Возврат OAuth из системного браузера: отдаём параметры странице сайта внутри WebView.
        final String url = "https://himeet.online/" + suffix;
        WebView webView = getBridge().getWebView();
        if (webView != null) webView.post(() -> webView.loadUrl(url));
    }
}
