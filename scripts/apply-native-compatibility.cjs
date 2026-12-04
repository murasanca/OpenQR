const { readFileSync, writeFileSync } = require('node:fs');
const { dirname, join } = require('node:path');

const client = dirname(require.resolve('expo-dev-client/package.json'));
const manifest = require.resolve('expo-dev-launcher/package.json', { paths: [client] });

if (require(manifest).version === '58.1.0')
{
	const file = join(dirname(manifest), 'ios/SwiftUI/Navigation/DevLauncherToolbar.swift');
	const source = readFileSync(file, 'utf8');
	const original = /(#if os\(iOS\) && compiler\(>=6\.4\)\n    if #available\(iOS 27\.1, \*\) \{\n      axisBehavior\(\.verticalPreferred\)\n    \} else \{\n      self\n    \}\n#else\n    self\n#endif)/;
	// Swift 6.4 can be present with the iOS 27.0 SDK, which lacks axisBehavior.
	const replacement = '    // Keep the default toolbar placement on SDKs without axisBehavior.\n    self';

	if (original.test(source))
	{
		writeFileSync(file, source.replace(original, replacement));
	}
	else if (!source.includes(replacement))
	{
		throw new Error('The Expo development launcher compatibility patch no longer matches.');
	}
}

const gradlePlugin = require.resolve('@react-native/gradle-plugin/package.json', {
	paths: [dirname(require.resolve('react-native/package.json'))],
});

if (require(gradlePlugin).version === '0.88.1')
{
	const file = join(dirname(gradlePlugin), 'react-native-gradle-plugin/src/main/kotlin/com/facebook/react/utils/AgpConfiguratorUtils.kt');
	const source = readFileSync(file, 'utf8');
	const original = `                ext.defaultConfig.resValue(
                    "string",
                    "react_native_dev_server_ip",
                    devServerIp,
                )
                ext.defaultConfig.resValue("integer", "react_native_dev_server_port", devServerPort)`;
	const replacement = `                ext.buildTypes.filter { it.isDebuggable }.forEach { buildType ->
                  buildType.resValue("string", "react_native_dev_server_ip", devServerIp)
                  buildType.resValue("integer", "react_native_dev_server_port", devServerPort)
                }`;

	if (source.includes(original))
	{
		writeFileSync(file, source.replace(original, replacement));
	}
	else if (!source.includes(replacement))
	{
		throw new Error('The React Native Gradle compatibility patch no longer matches.');
	}
}

function replaceExact(file, original, replacement)
{
	const source = readFileSync(file, 'utf8');
	if (source.includes(original))
	{
		writeFileSync(file, source.replace(original, replacement));
	}
	else if (!source.includes(replacement))
	{
		throw new Error(`The native compatibility patch no longer matches ${file}.`);
	}
}

if (require(gradlePlugin).version === '0.88.1')
{
	const root = dirname(gradlePlugin);
	replaceExact(join(root, 'gradle/libs.versions.toml'), 'kotlin = "2.2.0"', 'kotlin = "2.4.20"');
	for (const name of ['react-native-gradle-plugin', 'settings-plugin', 'shared', 'shared-testutil'])
	{
		const file = join(root, name, 'build.gradle.kts');
		replaceExact(file, 'KotlinVersion.KOTLIN_2_0', 'KotlinVersion.KOTLIN_2_2');
		replaceExact(file, 'project.properties["enableWarningsAsErrors"]?.toString()?.toBoolean()', 'providers.gradleProperty("enableWarningsAsErrors").orNull?.toBoolean()');
	}
}

const expo = dirname(require.resolve('expo/package.json'));
const safeArea = require.resolve('react-native-safe-area-context/package.json');
if (require(safeArea).version === '5.11.1')
{
	const root = dirname(safeArea);
	replaceExact(join(root, 'android/src/main/AndroidManifest.xml'),
		'  package="com.th3rdwave.safeareacontext">', '>');
	replaceExact(join(root, 'android/build.gradle'),
		'namespace "com.th3rdwave.safeareacontext"', 'namespace = "com.th3rdwave.safeareacontext"');
	replaceExact(join(root, 'android/src/main/java/com/th3rdwave/safeareacontext/SafeAreaProviderManager.kt'),
		'UIManagerHelper.getEventDispatcherForReactTag(reactContext, reactTag)',
		'UIManagerHelper.getEventDispatcher(reactContext)');
	const file = join(root, 'ios/Fabric/RNCSafeAreaProviderComponentView.mm');
	replaceExact(file, [
		'                .left = safeAreaInsets.left,',
		'                .bottom = safeAreaInsets.bottom,',
		'                .right = safeAreaInsets.right,',
	].join('\n'), [
		'                .right = safeAreaInsets.right,',
		'                .bottom = safeAreaInsets.bottom,',
		'                .left = safeAreaInsets.left,',
	].join('\n'));
}

const modulesCore = require.resolve('expo-modules-core/package.json', { paths: [expo] });
if (require(modulesCore).version === '58.2.1')
{
	const root = join(dirname(modulesCore), 'android/src/main');
	const androidManifest = join(root, 'AndroidManifest.xml');
	const soloader = /^        <meta-data\n            android:name="com\.facebook\.soloader\.enabled"\n            android:value="true"(?:\n            tools:replace="android:value")? \/>\n/m;
	const source = readFileSync(androidManifest, 'utf8');
	if (soloader.test(source))
	{
		writeFileSync(androidManifest, source.replace(soloader, ''));
	}
	else if (source.includes('com.facebook.soloader.enabled'))
	{
		throw new Error('The Expo SoLoader metadata patch no longer matches.');
	}
	replaceExact(join(root, 'java/expo/modules/kotlin/jni/JavaCallback.kt'),
		'operator fun invoke(value: Any?) = checkIfValid {', 'operator fun invoke(value: Any?): Unit = checkIfValid {');
	replaceExact(join(root, 'java/expo/modules/kotlin/runtime/MainRuntime.kt'),
		'internal fun install() = synchronized(this) {', 'internal fun install(): Unit = synchronized(this) {');
	replaceExact(join(root, 'java/expo/modules/kotlin/runtime/WorkletRuntime.kt'),
		'internal fun install(runtimePointer: Long) = synchronized(this) {',
		'internal fun install(runtimePointer: Long): Unit = synchronized(this) {');
	replaceExact(join(root, 'java/expo/modules/v2/ExpoModulesV2Host.kt'),
		'fun install(appContext: AppContext, reactContext: ReactApplicationContext) =',
		'fun install(appContext: AppContext, reactContext: ReactApplicationContext): Unit =');
}

for (const [name, version, relative] of [
	['expo-modules-autolinking', '58.1.0', 'android/expo-gradle-plugin/build.gradle.kts'],
	['expo-modules-core', '58.2.1', 'expo-module-gradle-plugin/build.gradle.kts'],
])
{
	const module = require.resolve(`${name}/package.json`, { paths: [expo] });
	if (require(module).version === version)
	{
		replaceExact(join(dirname(module), relative), 'kotlin("jvm") version "2.2.21"', 'kotlin("jvm") version "2.4.20"');
	}
}

if (require(manifest).version === '58.1.0')
{
	const root = dirname(manifest);
	replaceExact(join(root, 'expo-dev-launcher-gradle-plugin/build.gradle.kts'), 'kotlin("jvm") version "2.2.21"', 'kotlin("jvm") version "2.4.20"');
	replaceExact(join(root, 'expo-dev-launcher-gradle-plugin/src/main/kotlin/expo/modules/devlauncher/DevLauncherPlugin.kt'),
		'project.properties["EX_DEV_CLIENT_NETWORK_INSPECTOR"]?.toString()?.toBoolean()',
		'project.providers.gradleProperty("EX_DEV_CLIENT_NETWORK_INSPECTOR").orNull?.toBoolean()');
	const file = join(root, 'plugin/build/withDevLauncher.js');
	const previousPhaseLookup = 'project.pbxShellScriptBuildPhaseSection()[targetPhases[addedIdx].value]';
	const phaseLookup = 'project.hash.project.objects.PBXShellScriptBuildPhase?.[targetPhases[addedIdx].value]';
	const match = '            const [added] = targetPhases.splice(addedIdx, 1);';
	const replacement = [
		`            const phase = ${phaseLookup};`,
		'            if (phase) phase.alwaysOutOfDate = 1;',
		match,
	].join('\n');
	const source = readFileSync(file, 'utf8');
	if (source.includes(previousPhaseLookup))
	{
		replaceExact(file, previousPhaseLookup, phaseLookup);
	}
	else if (!source.includes(replacement))
	{
		replaceExact(file, match, replacement);
	}
}
