const { withAppDelegate, withInfoPlist } = require("expo/config-plugins");

const APP_DELEGATE_PROPERTIES = `  var launchOptions: [UIApplication.LaunchOptionsKey: Any]?
  var reactNativeDelegate: ExpoReactNativeFactoryDelegate?
  var reactNativeFactory: RCTReactNativeFactory?
  var window: UIWindow?`;

const LEGACY_APP_DELEGATE_PROPERTIES = `  var window: UIWindow?

  var reactNativeDelegate: ExpoReactNativeFactoryDelegate?
  var reactNativeFactory: RCTReactNativeFactory?`;

const LEGACY_REACT_NATIVE_START = `#if os(iOS) || os(tvOS)
    window = UIWindow(frame: UIScreen.main.bounds)
    factory.startReactNative(
      withModuleName: "main",
      in: window,
      launchOptions: launchOptions)
#endif`;

const SCENE_REACT_NATIVE_START = `#if os(iOS) || os(tvOS)
    self.launchOptions = launchOptions
#endif`;

const SCENE_DELEGATE = `
class SceneDelegate: UIResponder, UIWindowSceneDelegate
{
  var window: UIWindow?

  func scene(
    _ scene: UIScene,
    willConnectTo session: UISceneSession,
    options connectionOptions: UIScene.ConnectionOptions
  )
  {
    guard
      let appDelegate = UIApplication.shared.delegate as? AppDelegate,
      let factory = appDelegate.reactNativeFactory,
      let windowScene = scene as? UIWindowScene
    else
    {
      return
    }

    let window = UIWindow(windowScene: windowScene)
    appDelegate.window = window
    self.window = window
    factory.startReactNative(
      withModuleName: "main",
      in: window,
      launchOptions: appDelegate.launchOptions)
  }

  func sceneDidBecomeActive(_ scene: UIScene)
  {
    (UIApplication.shared.delegate as? AppDelegate)?.applicationDidBecomeActive(UIApplication.shared)
  }

  func sceneDidEnterBackground(_ scene: UIScene)
  {
    (UIApplication.shared.delegate as? AppDelegate)?.applicationDidEnterBackground(UIApplication.shared)
  }

  func sceneWillEnterForeground(_ scene: UIScene)
  {
    (UIApplication.shared.delegate as? AppDelegate)?.applicationWillEnterForeground(UIApplication.shared)
  }

  func sceneWillResignActive(_ scene: UIScene)
  {
    (UIApplication.shared.delegate as? AppDelegate)?.applicationWillResignActive(UIApplication.shared)
  }
}`;

function withSceneAppDelegate(config)
{
    return withAppDelegate(config, (config) =>
    {
        let contents = config.modResults.contents;
        if (!contents.includes("class SceneDelegate: UIResponder, UIWindowSceneDelegate"))
        {
            if (!contents.includes(LEGACY_APP_DELEGATE_PROPERTIES))
            {
                throw new Error("Unable to add iOS scene lifecycle properties to AppDelegate.swift.");
            }
            if (!contents.includes(LEGACY_REACT_NATIVE_START))
            {
                throw new Error("Unable to move React Native startup into SceneDelegate.");
            }
            contents = contents
                .replace(LEGACY_APP_DELEGATE_PROPERTIES, APP_DELEGATE_PROPERTIES)
                .replace(LEGACY_REACT_NATIVE_START, SCENE_REACT_NATIVE_START)
                .concat(SCENE_DELEGATE);
        }
        config.modResults.contents = contents;
        return config;
    });
}

function withSceneManifest(config)
{
    return withInfoPlist(config, (config) =>
    {
        config.modResults.UIApplicationSceneManifest = {
            UIApplicationSupportsMultipleScenes: false,
            UISceneConfigurations: {
                UIWindowSceneSessionRoleApplication: [
                    {
                        UISceneClassName: "UIWindowScene",
                        UISceneConfigurationName: "Default Configuration",
                        UISceneDelegateClassName: "$(PRODUCT_MODULE_NAME).SceneDelegate"
                    }
                ]
            }
        };
        return config;
    });
}

module.exports = function withIosSceneLifecycle(config)
{
    return withSceneAppDelegate(withSceneManifest(config));
};
