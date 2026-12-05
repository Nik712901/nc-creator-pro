# NC CREATOR PRO — regole R8/ProGuard per la build release Android.
# Mantiene i bridge Capacitor/WebView e offusca il resto.

# Capacitor core e plugin
-keep class com.getcapacitor.** { *; }
-keep @com.getcapacitor.annotation.CapacitorPlugin class * { *; }
-keep @com.getcapacitor.annotation.ActivityCallback class * { *; }
-keep @com.getcapacitor.annotation.Permission class * { *; }
-keep @com.getcapacitor.annotation.PermissionCallback class * { *; }
-keepclassmembers class * {
    @com.getcapacitor.PluginMethod public *;
    @com.getcapacitor.annotation.CapacitorPlugin <methods>;
}

# Bridge JavaScript della WebView
-keepclassmembers class * {
    @android.webkit.JavascriptInterface <methods>;
}
-keepclassmembers class * extends android.webkit.WebViewClient {
    public *;
}
-keepclassmembers class * extends android.webkit.WebChromeClient {
    public *;
}

# AndroidX / Cordova
-keep class org.apache.cordova.** { *; }
-keep public class * extends android.app.Activity
-keep public class * extends android.app.Service
-keep public class * extends android.content.BroadcastReceiver

# App
-keep class com.nccreator.pro.** { *; }

# Conserva le informazioni minime per stack trace leggibili in crash report.
-keepattributes SourceFile,LineNumberTable
-renamesourcefileattribute SourceFile

# Riflessione e serializzazione usate da plugin Capacitor
-keepattributes Signature,InnerClasses,EnclosingMethod,*Annotation*
-dontwarn org.apache.cordova.**
-dontwarn com.getcapacitor.**
