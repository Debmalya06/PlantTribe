package com.planttribe.app;

import android.content.Context;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.security.KeyStore;
import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;

@CapacitorPlugin(name = "SessionVault")
public class SessionVault extends Plugin {
    private static final String ALIAS = "planttribe.session";
    private SecretKey key() throws Exception {
        KeyStore store = KeyStore.getInstance("AndroidKeyStore");
        store.load(null);
        if (store.containsAlias(ALIAS)) return (SecretKey) store.getKey(ALIAS, null);
        KeyGenerator generator = KeyGenerator.getInstance("AES", "AndroidKeyStore");
        generator.init(new KeyGenParameterSpec.Builder(ALIAS,
            KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT)
            .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
            .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE).build());
        return generator.generateKey();
    }

    @PluginMethod public synchronized void read(PluginCall call) {
        var prefs = getContext().getSharedPreferences(ALIAS, Context.MODE_PRIVATE);
        JSObject result = new JSObject();
        try {
            if (prefs.contains("data")) {
                Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
                cipher.init(Cipher.DECRYPT_MODE, key(), new GCMParameterSpec(128,
                    Base64.decode(prefs.getString("iv", ""), Base64.NO_WRAP)));
                byte[] data = Base64.decode(prefs.getString("data", ""), Base64.NO_WRAP);
                result.put("value", new String(cipher.doFinal(data), java.nio.charset.StandardCharsets.UTF_8));
            }
            call.resolve(result);
        } catch (Exception e) {
            call.reject("Unable to restore sign-in");
        }
    }

    @PluginMethod public synchronized void write(PluginCall call) {
        var edit = getContext().getSharedPreferences(ALIAS, Context.MODE_PRIVATE).edit().clear();
        try {
            String value = call.getString("value");
            if (value != null) {
                Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
                cipher.init(Cipher.ENCRYPT_MODE, key());
                byte[] data = cipher.doFinal(value.getBytes(java.nio.charset.StandardCharsets.UTF_8));
                edit.putString("iv", Base64.encodeToString(cipher.getIV(), Base64.NO_WRAP));
                edit.putString("data", Base64.encodeToString(data, Base64.NO_WRAP));
            }
            if (edit.commit()) call.resolve();
            else call.reject("Unable to save sign-in");
        } catch (Exception e) {
            call.reject("Unable to save sign-in");
        }
    }
}
