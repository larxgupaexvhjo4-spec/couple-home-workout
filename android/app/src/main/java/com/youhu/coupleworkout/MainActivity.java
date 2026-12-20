package com.youhu.coupleworkout;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(ApkUpdaterPlugin.class);
        registerPlugin(VoiceCoachPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
