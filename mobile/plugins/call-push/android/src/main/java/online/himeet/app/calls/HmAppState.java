package online.himeet.app.calls;

/** Открыто ли приложение на экране: в фоне звонок звучит из сервиса, а в открытом приложении — из WebView. */
public final class HmAppState {
    public static volatile boolean foreground = false;

    private HmAppState() {}
}
