package online.himeet.app;

import android.content.Intent;
import android.net.Uri;
import com.getcapacitor.Plugin;
import java.util.Arrays;
import java.util.List;
import java.util.Locale;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "HmAuth")
public class HmAuthPlugin extends Plugin {
    private static final List<String> HTTPS_HOSTS = Arrays.asList(
            "thirdweb.com",
            "metamask.app.link",
            "go.cb-w.com"
    );
    private static final List<String> HTTPS_SUFFIXES = Arrays.asList(
            ".thirdweb.com",
            ".metamask.io",
            ".coinbase.com",
            ".trustwallet.com",
            ".walletconnect.com",
            ".walletconnect.org",
            ".okx.com",
            ".bitget.com",
            ".phantom.app",
            ".rainbow.me",
            ".exodus.com"
    );
    // External wallet apps are opened by their own custom scheme (metamask://, wc:, trust:// ...).
    private static final List<String> WALLET_SCHEMES = Arrays.asList(
            "metamask", "wc", "trust", "coinbase", "cbwallet", "bitkeep", "okx", "tp",
            "tokenpocket", "phantom", "rainbow", "imtoken", "zerion", "safe", "gnosis",
            "zilpay", "alphawallet", "bitget", "onekey", "exodus"
    );

    private static boolean isAllowed(Uri uri) {
        String scheme = uri.getScheme();
        if (scheme == null) return false;
        scheme = scheme.toLowerCase(Locale.ROOT);
        if (WALLET_SCHEMES.contains(scheme)) return true;
        if (!"https".equals(scheme)) return false;
        String host = uri.getHost();
        if (host == null) return false;
        host = host.toLowerCase(Locale.ROOT);
        if (HTTPS_HOSTS.contains(host)) return true;
        for (String suffix : HTTPS_SUFFIXES) {
            if (host.endsWith(suffix)) return true;
        }
        return false;
    }

    // OAuth and wallet connections open outside the WebView: thirdweb login runs in the system
    // browser, and external wallets need their own app via universal links or custom schemes.
    @PluginMethod
    public void open(PluginCall call) {
        String url = call.getString("url");
        if (url == null || url.isEmpty()) {
            call.reject("no_url");
            return;
        }
        Uri uri = Uri.parse(url);
        if (!isAllowed(uri)) {
            call.reject("bad_url");
            return;
        }
        try {
            Intent intent = new Intent(Intent.ACTION_VIEW, uri);
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(intent);
            call.resolve();
        } catch (Exception e) {
            call.reject(e.getMessage());
        }
    }
}
