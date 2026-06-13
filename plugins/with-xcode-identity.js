const { withXcodeProject } = require("expo/config-plugins");

module.exports = function withXcodeIdentity(config) {
  return withXcodeProject(config, (config) => {
    const project = config.modResults;
    const name = config.name;
    const version = config.version;
    const buildNumber = config.ios?.buildNumber;
    const category = config.ios?.infoPlist?.LSApplicationCategoryType;

    for (const section of Object.values(project.pbxXCBuildConfigurationSection())) {
      const settings = section?.buildSettings;
      if (!settings?.PRODUCT_BUNDLE_IDENTIFIER) {
        continue;
      }

      settings.CURRENT_PROJECT_VERSION = buildNumber;
      settings.MARKETING_VERSION = version;
      settings.INFOPLIST_KEY_CFBundleDisplayName = `"${name}"`;
      settings.INFOPLIST_KEY_LSApplicationCategoryType = `"${category}"`;
    }

    return config;
  });
};
