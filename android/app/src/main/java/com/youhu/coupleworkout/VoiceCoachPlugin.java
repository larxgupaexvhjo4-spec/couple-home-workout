package com.youhu.coupleworkout;

import android.media.AudioAttributes;
import android.speech.tts.TextToSpeech;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.Locale;

@CapacitorPlugin(name = "VoiceCoach")
public class VoiceCoachPlugin extends Plugin implements TextToSpeech.OnInitListener {

    private final Object ttsLock = new Object();
    private TextToSpeech tts;
    private volatile boolean ttsReady = false;

    @Override
    public void load() {
        super.load();
        initTts();
    }

    private void initTts() {
        synchronized (ttsLock) {
            if (tts != null) return;
            try {
                ttsReady = false;
                tts = new TextToSpeech(getContext().getApplicationContext(), this);
            } catch (Exception ex) {
                tts = null;
                ttsReady = false;
            }
        }
    }

    @Override
    public void onInit(int status) {
        synchronized (ttsLock) {
            if (tts == null || status != TextToSpeech.SUCCESS) {
                ttsReady = false;
                return;
            }
            try {
                int langRes = tts.setLanguage(Locale.SIMPLIFIED_CHINESE);
                if (langRes == TextToSpeech.LANG_MISSING_DATA || langRes == TextToSpeech.LANG_NOT_SUPPORTED) {
                    langRes = tts.setLanguage(Locale.CHINESE);
                }
                if (langRes == TextToSpeech.LANG_MISSING_DATA || langRes == TextToSpeech.LANG_NOT_SUPPORTED) {
                    ttsReady = false;
                    return;
                }
                AudioAttributes attrs = new AudioAttributes.Builder()
                    .setUsage(AudioAttributes.USAGE_MEDIA)
                    .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
                    .build();
                tts.setAudioAttributes(attrs);
                tts.setPitch(1.0f);
                tts.setSpeechRate(1.12f);
                ttsReady = true;
            } catch (Exception ex) {
                ttsReady = false;
            }
        }
    }

    @PluginMethod
    public void warmup(PluginCall call) {
        initTts();
        JSObject ret = new JSObject();
        ret.put("ready", ttsReady);
        call.resolve(ret);
    }

    @PluginMethod
    public void speak(PluginCall call) {
        String text = call.getString("text", "");
        Float rateObj = call.getFloat("rate", 1.12f);
        float rate = rateObj != null ? rateObj : 1.12f;
        if (rate < 0.5f) rate = 0.5f;
        if (rate > 2.0f) rate = 2.0f;
        boolean queue = Boolean.TRUE.equals(call.getBoolean("queue", false));

        JSObject ret = new JSObject();
        synchronized (ttsLock) {
            if (text == null || text.trim().isEmpty() || tts == null || !ttsReady) {
                if (tts == null) initTts();
                ret.put("ok", false);
                call.resolve(ret);
                return;
            }
            try {
                tts.setSpeechRate(rate);
                int queueMode = queue ? TextToSpeech.QUEUE_ADD : TextToSpeech.QUEUE_FLUSH;
                int code = tts.speak(text.trim(), queueMode, null, "hiit_" + System.currentTimeMillis());
                ret.put("ok", code == TextToSpeech.SUCCESS);
            } catch (Exception ex) {
                ret.put("ok", false);
            }
        }
        call.resolve(ret);
    }

    @PluginMethod
    public void stop(PluginCall call) {
        synchronized (ttsLock) {
            if (tts != null) {
                try {
                    tts.stop();
                } catch (Exception ignored) {
                    // 忽略停止异常
                }
            }
        }
        JSObject ret = new JSObject();
        ret.put("ok", true);
        call.resolve(ret);
    }

    @Override
    protected void handleOnDestroy() {
        synchronized (ttsLock) {
            if (tts != null) {
                try {
                    tts.stop();
                    tts.shutdown();
                } catch (Exception ignored) {
                    // 忽略销毁异常
                }
                tts = null;
                ttsReady = false;
            }
        }
        super.handleOnDestroy();
    }
}
