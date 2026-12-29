package online.himeet.app;

import android.content.Context;
import android.content.Intent;
import android.media.AudioDeviceInfo;
import android.media.AudioManager;
import android.net.Uri;
import android.os.Build;
import com.getcapacitor.Plugin;
import java.util.Arrays;
import java.util.List;
import java.util.Locale;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "HmAuth")
public class HmAuthPlugin extends Plugin {
    // Stream volumes before a call changed them, restored when the call ends.
    private int savedMusicVolume = -1;
    private int savedVoiceVolume = -1;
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
    // Android WebView ignores setSinkId and HTMLMediaElement volume on call audio, so the
    // call screen switches the native audio route (speaker/earpiece) and stream volumes here.
    @PluginMethod
    public void setCallAudio(PluginCall call) {
        AudioManager am = (AudioManager) getContext().getSystemService(Context.AUDIO_SERVICE);
        if (am == null) {
            call.reject("no_audio");
            return;
        }
        Boolean speaker = call.getBoolean("speaker");
        Double volume = call.getDouble("volume");
        Boolean reset = call.getBoolean("reset");
        if (getActivity() == null) {
            call.reject("no_activity");
            return;
        }
        getActivity().runOnUiThread(() -> {
            try {
                if (reset != null && reset) {
                    am.setMode(AudioManager.MODE_NORMAL);
                    am.setSpeakerphoneOn(false);
                    if (savedMusicVolume >= 0) am.setStreamVolume(AudioManager.STREAM_MUSIC, savedMusicVolume, 0);
                    if (savedVoiceVolume >= 0) am.setStreamVolume(AudioManager.STREAM_VOICE_CALL, savedVoiceVolume, 0);
                    savedMusicVolume = -1;
                    savedVoiceVolume = -1;
                    call.resolve();
                    return;
                }
                am.setMode(AudioManager.MODE_IN_COMMUNICATION);
                if (speaker != null) setSpeakerRoute(am, speaker);
                if (volume != null) {
                    int voiceMax = am.getStreamMaxVolume(AudioManager.STREAM_VOICE_CALL);
                    int musicMax = am.getStreamMaxVolume(AudioManager.STREAM_MUSIC);
                    if (savedVoiceVolume < 0) savedVoiceVolume = am.getStreamVolume(AudioManager.STREAM_VOICE_CALL);
                    if (savedMusicVolume < 0) savedMusicVolume = am.getStreamVolume(AudioManager.STREAM_MUSIC);
                    float ratio = Math.max(0f, Math.min(1f, volume.floatValue()));
                    am.setStreamVolume(AudioManager.STREAM_VOICE_CALL, Math.round(voiceMax * ratio), 0);
                    // WebView/WebAudio playback often goes through the media stream during a call.
                    am.setStreamVolume(AudioManager.STREAM_MUSIC, Math.round(musicMax * ratio), 0);
                }
                call.resolve();
            } catch (Exception e) {
                call.reject(e.getMessage());
            }
        });
    }

    private void setSpeakerRoute(AudioManager am, boolean speaker) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            AudioDeviceInfo target = null;
            for (AudioDeviceInfo device : am.getAvailableCommunicationDevices()) {
                int type = device.getType();
                if (speaker && type == AudioDeviceInfo.TYPE_BUILTIN_SPEAKER) { target = device; break; }
                if (!speaker && type == AudioDeviceInfo.TYPE_BUILTIN_EARPIECE) { target = device; break; }
            }
            if (target != null) {
                if (!am.setCommunicationDevice(target)) am.setSpeakerphoneOn(speaker);
                return;
            }
        }
        am.setSpeakerphoneOn(speaker);
    }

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
