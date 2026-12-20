package com.youhu.coupleworkout;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.media.AudioAttributes;
import android.os.Build;
import android.os.IBinder;
import android.os.PowerManager;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.speech.tts.TextToSpeech;
import androidx.core.app.NotificationCompat;
import java.util.HashMap;
import java.util.HashSet;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.Executors;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.ScheduledFuture;
import java.util.concurrent.TimeUnit;
import org.json.JSONArray;
import org.json.JSONObject;

public class WorkoutTimerService extends Service implements TextToSpeech.OnInitListener {

    public static final String ACTION_START = "com.youhu.coupleworkout.TIMER_START";
    public static final String ACTION_STOP = "com.youhu.coupleworkout.TIMER_STOP";
    public static final String EXTRA_END_AT_MS = "endAtMs";
    public static final String EXTRA_TITLE = "title";
    public static final String EXTRA_CUES_JSON = "cuesJson";
    public static final String EXTRA_SOUND = "soundEnabled";
    public static final String EXTRA_VIBRATION = "vibrationEnabled";

    private static final String CHANNEL_ID = "workout_timer_channel";
    private static final int NOTIF_ID = 202601;

    private static volatile boolean appInForeground = true;
    private static volatile boolean soundEnabled = true;
    private static volatile boolean vibrationEnabled = true;

    public static void setAppForeground(boolean fg) {
        appInForeground = fg;
    }

    public static void setAudioPrefs(boolean sound, boolean vibration) {
        soundEnabled = sound;
        vibrationEnabled = vibration;
    }

    private final Object lock = new Object();
    private TextToSpeech tts;
    private volatile boolean ttsReady = false;
    private PowerManager.WakeLock wakeLock;
    private ScheduledExecutorService executor;
    private ScheduledFuture<?> tickTask;
    private ScheduledFuture<?> stopTask;

    private volatile long endAtMs = 0L;
    private volatile String timerTitle = "健身倒计时";
    private volatile int lastDisplayedSec = -1;
    private final Map<Integer, CueItem> cueMap = new HashMap<>();
    private final Set<Integer> firedSecs = new HashSet<>();

    private static final class CueItem {
        final String text;
        final String vibrate;
        CueItem(String text, String vibrate) {
            this.text = text;
            this.vibrate = vibrate;
        }
    }

    @Override
    public void onCreate() {
        super.onCreate();
        ensureChannel();
        executor = Executors.newSingleThreadScheduledExecutor();
        initTts();
    }

    private void initTts() {
        synchronized (lock) {
            if (tts != null) return;
            try {
                ttsReady = false;
                tts = new TextToSpeech(getApplicationContext(), this);
            } catch (Exception ex) {
                tts = null;
                ttsReady = false;
            }
        }
    }

    @Override
    public void onInit(int status) {
        synchronized (lock) {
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

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent == null) {
            stopSelfSafely();
            return START_NOT_STICKY;
        }
        String action = intent.getAction();
        if (ACTION_STOP.equals(action)) {
            stopSelfSafely();
            return START_NOT_STICKY;
        }

        if (ACTION_START.equals(action)) {
            long targetEnd = intent.getLongExtra(EXTRA_END_AT_MS, 0L);
            String title = intent.getStringExtra(EXTRA_TITLE);
            String cuesJson = intent.getStringExtra(EXTRA_CUES_JSON);
            if (intent.hasExtra(EXTRA_SOUND)) {
                soundEnabled = intent.getBooleanExtra(EXTRA_SOUND, true);
            }
            if (intent.hasExtra(EXTRA_VIBRATION)) {
                vibrationEnabled = intent.getBooleanExtra(EXTRA_VIBRATION, true);
            }

            if (targetEnd <= System.currentTimeMillis()) {
                stopSelfSafely();
                return START_NOT_STICKY;
            }

            synchronized (lock) {
                endAtMs = targetEnd;
                timerTitle = (title != null && !title.trim().isEmpty()) ? title.trim() : "健身倒计时";
                lastDisplayedSec = -1;
                cueMap.clear();
                firedSecs.clear();
                parseCues(cuesJson);
                if (stopTask != null) {
                    stopTask.cancel(false);
                    stopTask = null;
                }
            }

            int initialRem = Math.max(0, (int) Math.ceil((endAtMs - System.currentTimeMillis()) / 1000.0));
            startForegroundCompat(buildNotification(timerTitle + " · 剩余 " + formatMmSs(initialRem)));
            acquireWakeLock();
            startTicker();
        }

        return START_NOT_STICKY;
    }

    private void parseCues(String cuesJson) {
        if (cuesJson == null || cuesJson.trim().isEmpty()) return;
        try {
            JSONArray arr = new JSONArray(cuesJson);
            for (int i = 0; i < arr.length(); i++) {
                JSONObject obj = arr.optJSONObject(i);
                if (obj == null) continue;
                int atSec = obj.optInt("atSec", -1);
                if (atSec < 0) continue;
                String text = obj.optString("text", "");
                String vibrate = obj.optString("vibrate", "");
                cueMap.put(atSec, new CueItem(text, vibrate));
            }
        } catch (Exception ignored) {
            // 忽略非法提示序列
        }
    }

    private void startTicker() {
        synchronized (lock) {
            if (tickTask != null) {
                tickTask.cancel(false);
                tickTask = null;
            }
            if (executor == null || executor.isShutdown()) {
                executor = Executors.newSingleThreadScheduledExecutor();
            }
            tickTask = executor.scheduleAtFixedRate(this::onTick, 0L, 250L, TimeUnit.MILLISECONDS);
        }
    }

    private void onTick() {
        long now = System.currentTimeMillis();
        long diff = endAtMs - now;
        int remSec = diff <= 0L ? 0 : (int) Math.ceil(diff / 1000.0);

        if (remSec != lastDisplayedSec) {
            lastDisplayedSec = remSec;
            updateNotification(timerTitle + " · 剩余 " + formatMmSs(remSec));

            CueItem cue = null;
            boolean shouldFire = false;
            synchronized (lock) {
                if (!firedSecs.contains(remSec)) {
                    cue = cueMap.get(remSec);
                    if (cue != null) {
                        firedSecs.add(remSec);
                        shouldFire = true;
                    }
                }
            }
            if (shouldFire && !appInForeground) {
                playBgCue(cue, remSec);
            }
        }

        if (diff <= 0L) {
            synchronized (lock) {
                if (tickTask != null) {
                    tickTask.cancel(false);
                    tickTask = null;
                }
                releaseWakeLock();
                if (stopTask == null && executor != null && !executor.isShutdown()) {
                    stopTask = executor.schedule(this::stopSelfSafely, 1800L, TimeUnit.MILLISECONDS);
                }
            }
        }
    }

    private void playBgCue(CueItem cue, int remSec) {
        if (cue == null) return;
        if (soundEnabled && cue.text != null && !cue.text.trim().isEmpty()) {
            synchronized (lock) {
                if (tts != null && ttsReady) {
                    try {
                        float rate = (remSec >= 1 && remSec <= 5) ? 1.15f : 1.12f;
                        tts.setSpeechRate(rate);
                        tts.speak(cue.text.trim(), TextToSpeech.QUEUE_FLUSH, null, "bg_" + remSec + "_" + System.currentTimeMillis());
                    } catch (Exception ignored) {
                        // 忽略后台 TTS 异常
                    }
                }
            }
        }
        if (vibrationEnabled && cue.vibrate != null && !cue.vibrate.trim().isEmpty()) {
            vibrateBg(cue.vibrate.trim());
        }
    }

    @SuppressWarnings("deprecation")
    private void vibrateBg(String kind) {
        try {
            Vibrator vibrator = (Vibrator) getSystemService(Context.VIBRATOR_SERVICE);
            if (vibrator == null || !vibrator.hasVibrator()) return;
            long ms = "tick".equals(kind) ? 40L : 180L;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                vibrator.vibrate(VibrationEffect.createOneShot(ms, VibrationEffect.DEFAULT_AMPLITUDE));
            } else {
                vibrator.vibrate(ms);
            }
        } catch (Exception ignored) {
            // 忽略震动异常
        }
    }

    private void ensureChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            try {
                NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
                if (nm == null) return;
                NotificationChannel ch = new NotificationChannel(
                    CHANNEL_ID,
                    "训练倒计时",
                    NotificationManager.IMPORTANCE_LOW
                );
                ch.setDescription("切到其他应用时保持倒计时与语音播报");
                ch.setSound(null, null);
                ch.enableVibration(false);
                ch.setShowBadge(false);
                nm.createNotificationChannel(ch);
            } catch (Exception ignored) {
                // 忽略渠道创建异常
            }
        }
    }

    private Notification buildNotification(String contentText) {
        Intent openIntent = new Intent(this, MainActivity.class);
        openIntent.setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        int piFlags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            piFlags |= PendingIntent.FLAG_IMMUTABLE;
        }
        PendingIntent pending = PendingIntent.getActivity(this, 0, openIntent, piFlags);

        return new NotificationCompat.Builder(this, CHANNEL_ID)
            .setSmallIcon(R.mipmap.ic_launcher)
            .setContentTitle("健身")
            .setContentText(contentText)
            .setOngoing(true)
            .setOnlyAlertOnce(true)
            .setSilent(true)
            .setPriority(NotificationCompat.PRIORITY_LOW)
            .setCategory(NotificationCompat.CATEGORY_STOPWATCH)
            .setContentIntent(pending)
            .build();
    }

    private void updateNotification(String contentText) {
        try {
            NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm != null) {
                nm.notify(NOTIF_ID, buildNotification(contentText));
            }
        } catch (Exception ignored) {
            // 忽略通知刷新异常
        }
    }

    private void startForegroundCompat(Notification notification) {
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                startForeground(NOTIF_ID, notification, ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK);
            } else {
                startForeground(NOTIF_ID, notification);
            }
        } catch (Exception ignored) {
            // 部分系统拒绝前台启动时降级忽略，避免崩溃
        }
    }

    private void acquireWakeLock() {
        try {
            PowerManager pm = (PowerManager) getSystemService(Context.POWER_SERVICE);
            if (pm == null) return;
            if (wakeLock == null) {
                wakeLock = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "CoupleWorkout:TimerWakeLock");
                wakeLock.setReferenceCounted(false);
            }
            if (!wakeLock.isHeld()) {
                wakeLock.acquire(15L * 60L * 1000L);
            }
        } catch (Exception ignored) {
            // 忽略 WakeLock 异常
        }
    }

    private void releaseWakeLock() {
        try {
            if (wakeLock != null && wakeLock.isHeld()) {
                wakeLock.release();
            }
        } catch (Exception ignored) {
            // 忽略释放异常
        }
    }

    private void stopSelfSafely() {
        synchronized (lock) {
            if (tickTask != null) {
                tickTask.cancel(false);
                tickTask = null;
            }
            if (stopTask != null) {
                stopTask.cancel(false);
                stopTask = null;
            }
        }
        releaseWakeLock();
        try {
            stopForeground(true);
        } catch (Exception ignored) {
            // 忽略
        }
        stopSelf();
    }

    private static String formatMmSs(int totalSec) {
        int s = Math.max(0, totalSec);
        int m = s / 60;
        int r = s % 60;
        return String.format(Locale.US, "%02d:%02d", m, r);
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }

    @Override
    public void onDestroy() {
        synchronized (lock) {
            if (tickTask != null) {
                tickTask.cancel(false);
                tickTask = null;
            }
            if (stopTask != null) {
                stopTask.cancel(false);
                stopTask = null;
            }
            if (executor != null) {
                executor.shutdownNow();
                executor = null;
            }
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
        releaseWakeLock();
        super.onDestroy();
    }
}
