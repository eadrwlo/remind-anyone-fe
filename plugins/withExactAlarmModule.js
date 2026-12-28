const fs = require('fs');
const path = require('path');
const { withDangerousMod, withMainApplication } = require('@expo/config-plugins');

const PACKAGE_DIR = path.join(
  'app',
  'src',
  'main',
  'java',
  'com',
  'wlodek14a',
  'remindanyonefe'
);

const EXACT_ALARM_MODULE_KT = `package com.wlodek14a.remindanyonefe

import android.app.AlarmManager
import android.content.Context
import android.os.Build
import android.os.PowerManager
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod

class ExactAlarmModule(reactContext: ReactApplicationContext) :
    ReactContextBaseJavaModule(reactContext) {

    override fun getName(): String = "ExactAlarmModule"

    @ReactMethod
    fun canScheduleExactAlarms(promise: Promise) {
        try {
            if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S) {
                promise.resolve(true)
                return
            }
            val alarmManager =
                reactApplicationContext.getSystemService(Context.ALARM_SERVICE) as? AlarmManager
            promise.resolve(alarmManager?.canScheduleExactAlarms() ?: false)
        } catch (e: Exception) {
            promise.resolve(false)
        }
    }

    @ReactMethod
    fun isIgnoringBatteryOptimizations(promise: Promise) {
        try {
            if (Build.VERSION.SDK_INT < Build.VERSION_CODES.M) {
                promise.resolve(true)
                return
            }
            val powerManager =
                reactApplicationContext.getSystemService(Context.POWER_SERVICE) as? PowerManager
            promise.resolve(
                powerManager?.isIgnoringBatteryOptimizations(reactApplicationContext.packageName)
                    ?: false
            )
        } catch (e: Exception) {
            promise.resolve(false)
        }
    }
}
`;

const EXACT_ALARM_PACKAGE_KT = `package com.wlodek14a.remindanyonefe

import com.facebook.react.ReactPackage
import com.facebook.react.bridge.NativeModule
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.uimanager.ViewManager

class ExactAlarmPackage : ReactPackage {
    override fun createNativeModules(reactContext: ReactApplicationContext): List<NativeModule> =
        listOf(ExactAlarmModule(reactContext))

    override fun createViewManagers(reactContext: ReactApplicationContext): List<ViewManager<*, *>> =
        emptyList()
}
`;

const withExactAlarmModule = (config) => {
  config = withDangerousMod(config, [
    'android',
    async (modConfig) => {
      const targetDir = path.join(modConfig.modRequest.platformProjectRoot, PACKAGE_DIR);
      fs.mkdirSync(targetDir, { recursive: true });
      fs.writeFileSync(path.join(targetDir, 'ExactAlarmModule.kt'), EXACT_ALARM_MODULE_KT, 'utf8');
      fs.writeFileSync(path.join(targetDir, 'ExactAlarmPackage.kt'), EXACT_ALARM_PACKAGE_KT, 'utf8');
      return modConfig;
    },
  ]);

  config = withMainApplication(config, (modConfig) => {
    if (modConfig.modResults.language !== 'kt') {
      return modConfig;
    }

    let contents = modConfig.modResults.contents;
    if (!contents.includes('add(ExactAlarmPackage())')) {
      const anchor = 'PackageList(this).packages.apply {';
      if (contents.includes(anchor)) {
        contents = contents.replace(anchor, `${anchor}\n              add(ExactAlarmPackage())`);
      }
      modConfig.modResults.contents = contents;
    }

    return modConfig;
  });

  return config;
};

module.exports = withExactAlarmModule;
