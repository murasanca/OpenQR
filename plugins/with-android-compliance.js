const
{
	withAndroidManifest,
	withAppBuildGradle,
} = require("expo/config-plugins");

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

function removeScannerOrientation(manifest)
{
	const application = manifest.application?.[0];
	if (!application)
	{
		throw new Error("Unable to locate the Android application manifest node.");
	}

	const activities = application.activity ?? [];
	let activity = activities.find((activity) => activity.$?.["android:name"] === SCANNER_ACTIVITY);

	if (!activity)
	{
		activity =
		{
			$:
			{
				"android:name": SCANNER_ACTIVITY,
			},
		};
		activities.push(activity);
	}

	activity.$["tools:remove"] = "android:screenOrientation";
	application.activity = activities;
	manifest.$ =
	{
		...manifest.$,
		"xmlns:tools": "http://schemas.android.com/tools",
	};

	return manifest;
}

module.exports = function withAndroidCompliance(config)
{
	config = withAndroidManifest(config, (config) =>
	{
		config.modResults.manifest = removeScannerOrientation(config.modResults.manifest);
		return config;
	});

	return withAppBuildGradle(config, (config) =>
	{
		config.modResults.contents = addMaterialDependency(config.modResults.contents);
		return config;
	});
};
