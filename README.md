<!--
	. . . . . . . .  . . . . . . . .
	. . . . . . . .  . . . . . . . .
	. .   . .   . .  . .            
	. .   . .   . .  . .
	. .   . .   . .              . .
	. .   . .   . .              . .
	. .   . .   . .  . . . . . . . .
	. .   . .   . .  . . . . . . . .
  -->

<p align="center">
	<img alt="OpenQR" src="assets/images/icon.png">
</p>

<h1 align="center">OpenQR</h1>

<p align="center">
	An open-source barcode reader and QR code scanner for Android and iOS.
</p>

<p align="center">
	<a href="https://apps.apple.com/app/id6777413509" target="_blank">App Store</a>
	 ·
	<a href="https://play.google.com/store/apps/details?id=com.murasanca.OpenQR" target="_blank">Google Play</a>
</p>

## Overview

OpenQR is an open-source barcode reader and QR code scanner for Android, iPad, and iPhone. Point the camera at a supported code to decode it on your device, preview the result, and decide what to do next.

The scanner opens without covering the camera preview with the sample QR code. The sample remains available from its button, and its image and text appear together when opened.

With **Look** selected by default, scanning displays the result without triggering an external action. **Copy**, **Link**, **Look**, **Search**, and **Share** are available before or after scanning. The decoded text stays in front of the blurred result panel, where it can be read, scrolled, and selected.

## Why OpenQR

- **Automatic Detection:** Read supported codes as soon as they come into view.
- **Barcode Support:** Scan Aztec, Codabar, Code 128, Code 39, Code 93, Data Matrix, EAN-13, EAN-8, ITF-14, PDF417, QR, UPC-A, and UPC-E codes.
- **Camera Controls:** Switch cameras and use the flashlight when available.
- **Full-Screen Camera:** Keep the viewfinder clear until a result appears.
- **Link Fallback:** Search the decoded content when it cannot be opened as a supported link.
- **Offline Scanning:** Decode supported codes without an internet connection.
- **On-Demand Sample:** Try the result view with the built-in QR example.
- **Open Source:** Contribute improvements or inspect the public source code.
- **Private by Design:** Use the app without accounts, ads, analytics, subscriptions, or tracking.
- **Session History:** Cycle through up to eight distinct recent results while the app is open.

## Built for Real Life

Copy a product barcode from a package, preview a QR link on a poster, or share text from a handout. For a product lookup, send the decoded number to your browser using **Search**.

## Simple by Design

OpenQR opens directly to the scanner. With **Look** selected, you can review a decoded value before choosing an action. Selecting **Copy**, **Link**, **Search**, or **Share** before scanning applies that action automatically to the next result. Recalling a recent result also applies the selected action. Dismiss the result to return to the camera.

**Link** opens supported URLs in a compatible app and treats a bare web domain as an HTTPS address. If no supported link can be opened, it falls back to a Google search. **Search** sends the decoded value to Google through your browser. Leave **Look** selected when scanning an unfamiliar code that you want to inspect first.

## Privacy

OpenQR requests camera access to scan codes. Detection runs on your device, and scan history is not saved between launches. Links and web searches may require internet access. **Share** lets you choose where to send the result.

If you denied camera access, tap the camera button in the scanner to request it again. When Android or iOS no longer allows another request, tapping the button opens OpenQR’s system settings. Enable camera access there, then reopen OpenQR.

Read the [OpenQR Privacy Policy](https://murasanca.com/PrivacyPolicyOpenQR/) for more information about how the app handles your data.

## Development

Use a supported Node.js version (for example, Node.js 24.3 or later in the Node.js 24 release line) with npm. Android development requires Android Studio and the Android SDK. iOS development requires macOS with Xcode and the iOS SDK.

Install the locked dependencies from a fresh checkout:

```bash
npm ci
```

Build and install a local development client on Android or iOS:

```bash
npm run android
npm run ios
```

Once a development client is installed, start the Metro development server with `npm run start`.

Check the TypeScript source without emitting files:

```bash
npm run typecheck
```

OpenQR uses Continuous Native Generation with Expo SDK 58. Commit the compatibility script, config plugins, and source configuration rather than generated native files.

## Tech

- Expo
- React Native
- TypeScript

## License

OpenQR is available under the [AGPL-3.0 license](LICENSE).

<hr>
<img alt="ms" src="https://raw.githubusercontent.com/murasanca/Database/main/MS/msW1024x256.png">
<p align="center">
	<a href="mailto:murasanca@pm.me" target="_blank">murasanca@pm.me</a>
	<br>
	Murat Sancak
	<br>
	<a href="https://www.murasanca.com" target="_blank">murasanca</a>
	<br>
	∞
</p>
