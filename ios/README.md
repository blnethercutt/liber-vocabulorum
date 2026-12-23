# Vocabula: the native iPad app

A real iPad/iPhone app with its own icon. It contains the whole Latin log and the Whitaker's Words dictionary, so it works with no internet. Words are saved on the iPad in `lexicon.json`, which you can see in the Files app under On My iPad > Vocabula.

## Install it on your iPad (free, with your Apple ID)

You need a Mac with Xcode (free from the Mac App Store) and a USB cable for the iPad.

1. Download this repository: on GitHub, tap Code > Download ZIP, and unzip it on the Mac.
2. Open `ios/Vocabula.xcodeproj` in Xcode.
3. Xcode > Settings > Accounts: add your Apple ID (a free account is fine).
4. Click the Vocabula project in the left sidebar, then the Vocabula target > Signing & Capabilities. Choose your name under Team. If Xcode says the bundle identifier is taken, change `com.blnethercutt.vocabula` to something unique, such as `com.yourname.vocabula`.
5. Plug in the iPad and unlock it. Choose it in the device menu at the top of the Xcode window, then press Run (the triangle).
6. The first time, the iPad blocks the app. On the iPad: Settings > General > VPN & Device Management, tap your Apple ID, then Trust. On iPadOS 16 or later, also turn on Settings > Privacy & Security > Developer Mode and restart when asked.
7. Open Vocabula from the Home Screen.

### The 7-day limit

With a free Apple ID, Apple makes apps you install yourself stop opening after 7 days. To renew, plug the iPad in and press Run in Xcode again. **Your words are kept**, as long as the bundle identifier stays the same. A paid Apple Developer account ($99 a year) would extend this to a year; nothing here requires it.

### Older iPads

The project targets iPadOS 15. If your iPad runs an older version, change Minimum Deployments in the target's General tab to match it (Xcode allows back to iOS 12 or so, depending on your Xcode version).

## Updating the app

The app's screens come from the web version at the root of this repository. After changing those files, run `ios/sync-www.sh`, then press Run in Xcode again.
