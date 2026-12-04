const
{
	withAndroidManifest,
	withAppBuildGradle,
	withFinalizedMod,
	withGradleProperties,
	withMainActivity,
	withProjectBuildGradle,
	withSettingsGradle,
	XML,
} = require("expo/config-plugins");
const { mkdirSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } = require("node:fs");
const { join } = require("node:path");

const MATERIAL_DEPENDENCY = 'implementation("com.google.android.material:material:1.14.0")';
const SCANNER_ACTIVITY = "com.google.mlkit.vision.codescanner.internal.GmsBarcodeScanningDelegateActivity";

function addMaterialDependency(contents)
{
	if (contents.includes(MATERIAL_DEPENDENCY))
	{
		return contents;
	}

	const marker = "dependencies {\n";
	if (!contents.includes(marker))
	{
		throw new Error("Unable to locate the Android dependencies block.");
	}

	return contents.replace(marker, `${marker}    ${MATERIAL_DEPENDENCY}\n`);
}

function updateGradleAssignments(contents)
{
	return contents.replace(
		/^([ 	]*(?:ndkVersion|namespace|signingConfig|shrinkResources|crunchPngs|useLegacyPackaging|ignoreAssetsPattern))[ 	]+(?=[^= 	\r\n])/gm,
		"$1 = "
	);
}

function removeUnusedImageCodecs(contents)
{
	return contents.replace(
		/^[ \t]*def isGifEnabled = [\s\S]*?(?=^[ \t]*if \(hermesEnabled\.toBoolean\(\)\))/m,
		""
	);
}

function useTrackedNodeProcesses(contents)
{
	const command = '].execute(null, rootDir).text.trim()';
	if (!contents.includes(command))
	{
		return contents;
	}

	const marker = 'def projectRoot = rootDir.getAbsoluteFile().getParentFile().getAbsolutePath()';
	if (!contents.includes(marker))
	{
		throw new Error("Unable to locate the project root in the Android build file.");
	}

	return contents
		.replace(marker, marker + '\ndef resolveWithNode = { args ->\n' +
			'    providers.exec { workingDir(rootDir); commandLine(args) }.standardOutput.asText.get().trim()\n' +
			'}')
		.replace(/(file\(|new File\()(\["node"[^\r\n]+\])\.execute\(null, rootDir\)\.text\.trim\(\)/g,
			'$1resolveWithNode($2)');
}

function updateManifest(manifest)
{
	const application = manifest.application?.[0];
	if (!application)
	{
		throw new Error("Unable to locate the Android application manifest node.");
	}

	delete application.$["android:enableOnBackInvokedCallback"];
	const metadata = application["meta-data"] ??= [];
	const soloader = "com.facebook.soloader.enabled";
	if (!metadata.some((entry) => entry.$["android:name"] === soloader))
	{
		// Apply the Expo SoLoader override where the app and its AARs are merged.
		metadata.push({ $: { "android:name": soloader, "android:value": "true", "tools:replace": "android:value" } });
	}
	application.activity = application.activity?.filter((activity) => activity.$["android:name"] !== SCANNER_ACTIVITY);
	const main = application.activity?.find((activity) => activity.$["android:name"] === ".MainActivity");
	if (main?.$["android:screenOrientation"] === "unspecified")
	{
		delete main.$["android:screenOrientation"];
	}

	const features = manifest["uses-feature"] ??= [];
	for (const name of ["android.hardware.camera", "android.hardware.camera.autofocus"])
	{
		if (!features.some((feature) => feature.$["android:name"] === name))
		{
			features.push({ $: { "android:name": name, "android:required": "false" } });
		}
	}

	return manifest;
}

async function updateResources(root)
{
	const stylesPath = join(root, "values/styles.xml");
	const styles = await XML.readXMLAsync({ path: stylesPath });
	const app = styles.resources.style.find((style) => style.$.name === "AppTheme");
	const parent = "OpenQRWindowTraits";
	const theme = "Theme.AppCompat.DayNight.NoActionBar";
	app.$.parent = parent;
	app.item = app.item.filter((item) => ![
		"android:editTextBackground",
		"android:windowLightNavigationBar",
		"android:enforceNavigationBarContrast",
	].includes(item.$.name));
	if (!styles.resources.style.some((style) => style.$.name === parent))
	{
		styles.resources.style.push({ $: { name: parent, parent: theme } });
	}
	await XML.writeXMLAsync({ path: stylesPath, xml: styles });

	const lightNavigation = '<item name="android:windowLightNavigationBar">true</item>';
	for (const [api, items] of [
		[27, [lightNavigation]],
		[29, [lightNavigation, '<item name="android:enforceNavigationBarContrast">false</item>']],
	])
	{
		const directory = join(root, `values-v${api}`);
		mkdirSync(directory, { recursive: true });
		writeFileSync(join(directory, "openqr_window_traits.xml"),
			`<resources>\n  <style name="${parent}" parent="${theme}">\n    ${items.join("\n    ")}\n  </style>\n</resources>\n`);
	}

	for (const name of ["ic_launcher_background.xml", "rn_edit_text_material.xml"])
	{
		rmSync(join(root, "drawable", name), { force: true });
	}
	const colorsPath = join(root, "values/colors.xml");
	const colors = await XML.readXMLAsync({ path: colorsPath });
	colors.resources.color = colors.resources.color.filter((color) =>
		!["iconBackground", "splashscreen_background"].includes(color.$.name)
	);
	await XML.writeXMLAsync({ path: colorsPath, xml: colors });

	const raw = join(root, "raw");
	mkdirSync(raw, { recursive: true });
	// Expo System UI reads this override through its library resource ID.
	writeFileSync(join(raw, "openqr_keep.xml"),
		'<resources xmlns:tools="http://schemas.android.com/tools" tools:keep="@string/expo_system_ui_user_interface_style"/>\n');

	const png = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
	for (const directory of readdirSync(root).filter((name) => /^mipmap-(?:m|h|xh|xxh|xxxh)dpi$/.test(name)))
	{
		const folder = join(root, directory);
		for (const name of readdirSync(folder))
		{
			if (/^ic_launcher_foreground\.(?:png|webp)$/.test(name))
			{
				rmSync(join(folder, name));
			}
			else if (/^ic_launcher\.(?:png|webp)$/.test(name))
			{
				const file = join(folder, name);
				const extension = readFileSync(file).subarray(0, 8).equals(png) ? "png" : "webp";
				renameSync(file, join(folder, `openqr_launcher_art.${extension}`));
			}
		}
	}

	// Keep the original artwork and apply the legacy launcher keyline at draw time.
	const mipmap = join(root, "mipmap");
	mkdirSync(mipmap, { recursive: true });
	writeFileSync(join(mipmap, "ic_launcher.xml"),
		'<inset xmlns:android="http://schemas.android.com/apk/res/android" android:drawable="@mipmap/openqr_launcher_art" android:inset="10.4167%"/>\n');
}

module.exports = function withAndroidCompliance(config)
{
	config = withAndroidManifest(config, (config) =>
	{
		config.modResults.manifest = updateManifest(config.modResults.manifest);
		return config;
	});

	config = withFinalizedMod(config, ["android", async (config) =>
	{
		const root = config.modRequest.platformProjectRoot;
		const manifestPath = join(root, "app/src/main/AndroidManifest.xml");
		const xml = await XML.readXMLAsync({ path: manifestPath });
		updateManifest(xml.manifest);
		const storage = xml.manifest["uses-permission"]?.find((permission) =>
			permission.$["android:name"] === "android.permission.WRITE_EXTERNAL_STORAGE"
		);
		if (storage)
		{
			storage.$["android:maxSdkVersion"] = "28";
		}
		await XML.writeXMLAsync({ path: manifestPath, xml });
		await updateResources(join(root, "app/src/main/res"));
		const wrapper = join(root, "gradle/wrapper/gradle-wrapper.properties");
		const properties = readFileSync(wrapper, "utf8")
			.replace(/gradle-[0-9.]+-bin\.zip/, "gradle-9.9.3-bin.zip")
			.replace(/^distributionSha256Sum=.*\n?/m, "")
			.trimEnd();
		writeFileSync(wrapper, properties + "\ndistributionSha256Sum=4f2135b741f272acc88c168a52202a0a63fceee0cd61ee753da79694cd2b1e4b\n");
		return config;
	}]);

	config = withGradleProperties(config, (config) =>
	{
		const jvmArgs = config.modResults.find((entry) =>
			entry.type === "property" && entry.key === "org.gradle.jvmargs"
		);
		if (jvmArgs)
		{
			jvmArgs.value = jvmArgs.value
				.replace(/-Xmx2048m\b/, "-Xmx3072m")
				.replace(/-XX:MaxMetaspaceSize=512m\b/, "-XX:MaxMetaspaceSize=1024m");
		}
		return config;
	});

	config = withMainActivity(config, (config) =>
	{
		const activity = config.modResults;
		const legacyDelegate = /(DefaultReactActivityDelegate\(\s*this,\s*mainComponentName),\s*fabricEnabled(\s*\))/;
		if (activity.language === "kt" && legacyDelegate.test(activity.contents))
		{
			activity.contents = activity.contents
				.replace(legacyDelegate, "$1$2")
				.replace(/^import com\.facebook\.react\.defaults\.DefaultNewArchitectureEntryPoint\.fabricEnabled\r?\n/m, "")
				.replace("\n   * which allows you to enable New Architecture with a single boolean flags [fabricEnabled]", "");
		}
		return config;
	});

	config = withSettingsGradle(config, (config) =>
	{
		config.modResults.contents = config.modResults.contents.replace(
			"expoAutolinking.useExpoVersionCatalog()",
			'expoAutolinking.useExpoVersionCatalog { version("kotlin", "2.4.20") }'
		);
		return config;
	});

	config = withProjectBuildGradle(config, (config) =>
	{
		config.modResults.contents = config.modResults.contents.replace(
			"maven { url 'https://www.jitpack.io' }",
			"maven { url = 'https://www.jitpack.io' }"
		);
		return config;
	});

	return withAppBuildGradle(config, (config) =>
	{
		config.modResults.contents = useTrackedNodeProcesses(
			updateGradleAssignments(addMaterialDependency(removeUnusedImageCodecs(config.modResults.contents)))
		);
		return config;
	});
};
