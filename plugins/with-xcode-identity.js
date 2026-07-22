const { withXcodeProject } = require("expo/config-plugins");

module.exports = function withXcodeIdentity(config)
{
	return withXcodeProject(config, (config) =>
	{
		for (const section of Object.values(config.modResults.pbxXCBuildConfigurationSection()))
		{
			const settings = section?.buildSettings;
			if (!settings?.PRODUCT_BUNDLE_IDENTIFIER)
			{
				continue;
			}

			settings.CURRENT_PROJECT_VERSION = config.ios?.buildNumber;
			settings.INFOPLIST_KEY_CFBundleDisplayName = `"${config.name}"`;
			settings.INFOPLIST_KEY_LSApplicationCategoryType = `"${config.ios?.infoPlist?.LSApplicationCategoryType}"`;
			settings.MARKETING_VERSION = config.version;
		}

		return config;
	});
};
