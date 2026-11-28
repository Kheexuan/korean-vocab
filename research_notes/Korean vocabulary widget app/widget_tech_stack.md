# Widget Tech Stack for a Korean Vocabulary App (iOS + Android, solo dev on Windows)

Research date: 2026-11-28. Sources fetched or searched in this session are cited inline. Items from background knowledge that I did not re-verify this session are labeled "(not re-verified)" and kept out of Cited Findings where possible.

## Q1. Native widget mechanics: iOS WidgetKit and Android Glance / RemoteViews

### Takeaway
On both platforms a widget is a separate, system-hosted UI process that renders a snapshot. It is not a live app screen. iOS widgets are SwiftUI views driven by a TimelineProvider under a dynamic refresh budget, which Apple estimates at about 40-70 reloads a day for frequently viewed widgets. Interactivity (buttons and toggles via App Intents) needs iOS 17. Android widgets are RemoteViews, which Jetpack Glance generates from Compose-style code. Android's periodic refresh floor is 30 minutes (`updatePeriodMillis`), and WorkManager handles faster or conditional updates. `actionRunCallback` handles taps.

### Cited Findings
**iOS WidgetKit**
- Apple says a frequently viewed widget gets "somewhere in the ballpark of around 40 to 70" background updates a day. Spread over active hours, that is about one every 15-30 minutes — [WWDC21 session 10048](https://developer.apple.com/videos/play/wwdc2021/10048?time=946)
- Apple DTS gave the same 40-70 range in the forums and said the 24-hour budget window adapts to each user's usage pattern rather than resetting at midnight — [Apple Forums 739794](https://developer.apple.com/forums/thread/739794). Other DTS replies cite about 72 refreshes a day, so the figure is approximate, not a quota — [Forums 758400](https://developer.apple.com/forums/thread/758400), [Forums 768739](https://developer.apple.com/forums/thread/768739)
- Apple's docs call the budget dynamic and recommend spacing timeline entries at least about 5 minutes apart. Reloads requested while the containing app is in the foreground don't count against the budget — [Keeping a widget up to date](https://developer.apple.com/documentation/widgetkit/keeping-a-widget-up-to-date)
- There is a forum thread on iOS 26 WidgetKit APNs push reloads and their budget allocation, so push-driven widget reloads exist as a newer mechanism — [Apple Forums 839182](https://developer.apple.com/forums/thread/839182)
- Lock Screen accessory families are `accessoryCircular`, `accessoryRectangular` and `accessoryInline`. Home families are `systemSmall`, `systemMedium`, `systemLarge` and `systemExtraLarge` (iPad only). The list comes from Expo's wrapper docs, which map 1:1 to WidgetKit families — [Expo Widgets docs](https://docs.expo.dev/versions/latest/sdk/widgets.md)
- From iOS 17 the root view needs the `containerBackground` modifier, or the system shows a placeholder — [Expo Widgets docs](https://docs.expo.dev/versions/latest/sdk/widgets.md)
- Widget buttons on iOS are backed by an `AppIntent` (`Button(intent:)`). Its `perform` runs in the background, and callbacks need iOS 17 — [home_widget interactive widgets docs](https://docs.page/abausg/home_widget/features/interactive-widgets)

**Android**
- `updatePeriodMillis` "can update the widget up to once every 30 minutes" and doesn't accept smaller values. For more frequent updates, set it to 0 and use WorkManager (for example every 15 minutes) — [Glance: Manage and update GlanceAppWidget](https://developer.android.com/develop/ui/compose/glance/glance-app-widget); [App widgets advanced guide](https://developer.android.com/develop/ui/views/appwidgets/advanced)
- Glance translates its composables into actual RemoteViews and sends them to the launcher (host) — [Create an app widget with Glance](https://developer.android.com/develop/ui/compose/glance/create-app-widget)
- `actionRunCallback<T : ActionCallback>()` creates an Action that runs custom code on tap. It is attached with `GlanceModifier.clickable` — [Glance user interaction](https://developer.android.com/jetpack/compose/glance/user-interaction); [Glance action package reference](https://developer.android.com/reference/kotlin/androidx/glance/appwidget/action/package-summary)
- Lock screen widgets came back to phones in the Android 16 QPR2 betas (August 2025), under Settings > Display & touch > "widgets on lock screen". Google said AOSP support for tablets and phones starts with the release after Android 16 QPR1. Non-Pixel OEMs may or may not adopt it — [Droid-Life, Aug 2025](https://www.droid-life.com/2025/08/20/android-16-qpr2-adds-lock-screen-widgets-to-phones-again/); [Droid-Life, Mar 2025](https://www.droid-life.com/2025/03/06/lock-screen-widgets-return-to-android-phones-with-android-16/); [Android Central](https://www.androidcentral.com/apps-software/google-is-bringing-widgets-to-phone-lock-screens-with-android-16-qpr1)

### Inferences
- A vocabulary widget doesn't need sub-minute refresh. A "word of the hour" on iOS can be built by pre-computing a timeline of, say, 24 entries (one per hour) in a single `getTimeline` call. That costs one reload of budget, not 24. Reload explicitly (`WidgetCenter.reloadAllTimelines()`) whenever the user reviews in the app, which is budget-free while the app is foregrounded.
- On Android, store the SRS queue locally and let a tap callback advance it. Each tap updates the widget immediately, and WorkManager only needs to handle the "new due words" refresh.
- Android lock screen widgets are a Pixel-first, OEM-dependent feature as of late 2026. Treat the iOS Lock Screen (`accessoryRectangular`, for word plus romanization) as the main lock screen target. Android lock screen is a bonus that a standard AppWidget may get for free where supported.
- Both platforms constrain widget UIs: no scrolling lists on iOS, no text input, a limited set of components. Design for "glance, tap, next".

### Gaps
- I found no Glance 1.1/1.2 release notes this session, so newer Glance versions may have changed something. The 30-minute floor is a framework rule and should still hold.
- I didn't fetch Apple's dedicated Lock Screen accessory widget page, and I didn't verify the iOS 18/26 rendering modes (tinted, "accented"/Liquid Glass) this session. From background knowledge (not re-verified): accessory widgets render monochrome or vibrant, and iOS 18+ adds tinted Home Screen rendering. Test the design in all modes.
- Whether Android 16 lock screen widgets need any manifest opt-in (for example a widget category flag) was not confirmed.

## Q2. Cross-platform options and how much must stay native

### Takeaway
No stack lets you skip native widget code entirely, because widgets are always native extensions or providers. Most stacks still have you write the widget UI in SwiftUI (iOS) and Glance/XML (Android). The exception is Expo SDK 56+ `expo-widgets`, where you write widget UI in React/JSX that maps to SwiftUI and Jetpack Compose (Glance). That is now the lowest-native-code route, though it comes with sandbox limits. Flutter + home_widget is the mature option: Dart owns data and logic, and you hand-write a small SwiftUI widget and a Glance/XML widget.

### Cited Findings
**Flutter + home_widget**
- home_widget lets native widgets call registered Dart callbacks in a background isolate. The callbacks must be top-level or static functions marked `@pragma("vm:entry-point")` — [home_widget interactive docs](https://docs.page/abausg/home_widget/features/interactive-widgets)
- iOS needs a Swift `AppIntent` with membership in both the Runner and WidgetExtension targets, calling `HomeWidgetBackgroundWorker.run(url:appGroup:)`. Plugins have to be registered in AppDelegate for the background worker. Below iOS 17, `registerInteractivityCallback` throws `PlatformException` with code -5 — [home_widget interactive docs](https://docs.page/abausg/home_widget/features/interactive-widgets)
- Android needs `HomeWidgetBackgroundReceiver` in the manifest plus a Kotlin `ActionCallback`. The docs' examples use SwiftUI on iOS and Glance on Android, which confirms the widget UI is native code — [home_widget interactive docs](https://docs.page/abausg/home_widget/features/interactive-widgets)
- Google publishes an official codelab on Flutter home screen widgets using home_widget — [Google Codelab](https://codelabs.developers.google.com/flutter-home-screen-widgets)
- The package author has a guide on interactive widgets — [Medium, ABausG](https://medium.com/@ABausG/interactive-homescreen-widgets-with-flutter-using-home-widget-83cb0706a417); [GitHub](https://www.github.com/ABausG/home_widget)
- Don't confuse home_widget with `flutter_home_widget` (iOS-only, App Intents listed as a roadmap item) or `glance_widget` (prebuilt widgets, still needs a one-time Xcode widget target on iOS) — [flutter_home_widget](https://pub.dev/packages/flutter_home_widget); [glance_widget](https://pub.dev/documentation/glance_widget/latest/)

**React Native / Expo**
- `expo-widgets` shipped as alpha in SDK 55 (March 2026) and became stable in SDK 56. The current docs are for SDK 58 (~58.0.x) — [Expo blog: iOS widgets and Live Activities](https://expo.dev/blog/ios-widgets-and-live-activities-in-expo); [Expo blog: Home screen widgets](https://expo.dev/blog/home-screen-widgets-and-live-activities-in-expo); [Expo Widgets docs (latest)](https://docs.expo.dev/versions/latest/sdk/widgets.md)
- `expo-widgets` supports home screen widgets on iOS and Android, with Android opt-in via `enableAndroid: true`. Live Activities, timelines and configurable widgets are iOS-only. Android supports only `updateSnapshot`/`reload`, and `environment` exposes only `colorScheme` — [Expo Widgets docs](https://docs.expo.dev/versions/latest/sdk/widgets.md)
- Widget code runs in an isolated runtime: no hooks, state, context, async or imports, and no module-scope values. It can only use `@expo/ui/swift-ui` (iOS) or `@expo/ui/jetpack-compose` (Android), not React Native components. Unsupported Android components render "View not found" — [Expo Widgets docs](https://docs.expo.dev/versions/latest/sdk/widgets.md)
- An interactive `Button` `onPress` returns new props, which the runtime persists and uses to reload the widget without the app process running (iOS 17+). `addUserInteractionListener` fires only while the app is alive — [Expo Widgets docs](https://docs.expo.dev/versions/latest/sdk/widgets.md)
- `expo-widgets` isn't available in Expo Go, so it needs a development build. It is configured through a config plugin (`plugins` in app.json) followed by `npx expo prebuild` — [Expo Widgets docs](https://docs.expo.dev/versions/latest/sdk/widgets.md)
- `@bacons/apple-targets` generates native Apple targets (about 45 types, including Widget/Live Activity) from a `/targets` folder outside `ios/`. Widget code is hand-written Swift. Docs list Xcode 16 / macOS 15, CocoaPods ≥1.16.2 and Expo SDK 53+. The author warns that most target types are untested, and the widget flow was tested end-to-end on one project — [expo-apple-targets GitHub](https://github.com/EvanBacon/expo-apple-targets)
- `react-native-android-widget` provides Android widgets written in RN-style JSX (rendered to RemoteViews) with an Expo config plugin. Custom fonts are supported via the plugin's `fonts` option — [react-native-android-widget docs](https://saleksovski.github.io/react-native-android-widget); [Register widget (Expo)](https://saleksovski.github.io/react-native-android-widget/docs/tutorial/register-widget-expo)
- `react-native-widget-extension` is an older iOS-only alternative — [GitHub](https://github.com/bndkt/react-native-widget-extension)

**Kotlin Multiplatform**
- No official JetBrains widget solution turned up. The usual pattern is shared Kotlin logic with native UIs: Glance on Android, WidgetKit/SwiftUI on iOS. WARP (experimental, about 7 stars) tries to write widget UI once in Kotlin and render it with Glance and SwiftUI — [WARP GitHub](https://github.com/DevAtrii/Warp); [Sessionize talk "Code Once, Pin Everywhere"](https://sessionize.com/s/andrea-della-porta/code-once-pin-everywhere-multiplatform-widgets-for/172508)
- Compose Multiplatform for iOS became Stable in 1.8.0 (May 2025). That covers app UI, not widget extensions — [JetBrains blog](https://blog.jetbrains.com/kotlin/2025/05/compose-multiplatform-1-8-0-released)

**.NET MAUI**
- MAUI has no official widget API. Microsoft's dev blog has guides for iOS widgets (Dec 2025), which say "creating an iOS Widget without macOS isn't possible", and Android widgets (Jan 2026), where an AppWidgetProvider and RemoteViews are written in C# under Platforms/Android — [iOS widgets with .NET MAUI](https://devblogs.microsoft.com/dotnet/how-to-build-ios-widgets-with-dotnet-maui/); [Android widgets with .NET MAUI](https://devblogs.microsoft.com/dotnet/how-to-build-android-widgets-with-dotnet-maui/)
- Plugin.Maui.Spine.Widgets claims cross-platform C# widgets: it serializes a view tree and renders it natively in SwiftUI or RemoteViews, targeting iOS 17+. It is a single, unvetted package — [NuGet](https://www.nuget.org/packages/Plugin.Maui.Spine.Widgets)

### Inferences
Estimated native portion for a simple vocabulary widget:

| Stack | iOS widget UI | Android widget UI | Data/logic sharing | Native code needed |
|---|---|---|---|---|
| Native (Swift + Kotlin) | SwiftUI | Glance | Two codebases | 100% |
| Flutter + home_widget | SwiftUI (small, ~100-300 lines) + AppIntent | Glance or XML + ActionCallback (small) | Dart writes to shared storage; Dart callbacks for taps | Widget UI and intent glue only |
| Expo SDK 56+ expo-widgets | JSX → @expo/ui/swift-ui | JSX → @expo/ui/jetpack-compose | updateSnapshot/updateTimeline from JS | Near zero; config plugin generates targets |
| Expo + apple-targets + react-native-android-widget | Swift (hand-written) | JSX → RemoteViews | ExtensionStorage / SharedPreferences | iOS Swift widget |
| KMP | SwiftUI | Glance (Kotlin) | Shared Kotlin module | iOS widget SwiftUI |
| .NET MAUI | Swift extension (Mac required) | C# RemoteViews | Manual | iOS widget, plus most friction |

- expo-widgets has two practical limits. Widget code can't do async work or imports, so the app must push precomputed props (current word, meaning, reveal state) via `updateSnapshot`/`updateTimeline`. Android support is a Compose subset and newer than iOS. Expect rough edges.
- MAUI and KMP have the weakest widget tooling, and both still need hand-written SwiftUI on a Mac. They are poor fits for this solo-dev project.

### Gaps
- I didn't confirm the current home_widget version number on pub.dev this session. Treat iOS 17 interactivity as GA, since the docs describe it without alpha caveats.
- I didn't measure how complete expo-widgets' Android Compose subset is, for example whether it supports Box overlays and clickable modifiers enough for flip/reveal UIs.
- I didn't check whether home_widget's `renderFlutterWidget` (render a Flutter widget to an image) is still supported. It isn't mentioned on the interactive docs page.

## Q3. Sharing data (current word, SRS queue) between app and widget

### Takeaway
iOS needs an App Group: the widget extension is a separate process and can't see the app sandbox. Data goes through `UserDefaults(suiteName: "group.…")` or a shared file or SQLite database in the group container. On Android the widget runs inside the app's own package, so it can read SharedPreferences, DataStore, Room or SQLite directly. Every cross-platform package wraps these primitives.

### Cited Findings
- Expo widgets require an App Group (`groupIdentifier`, default `group.<bundleId>`). Widgets can't access the app sandbox, and images must be placed in a shared `widgetsDirectory` — [Expo Widgets docs](https://docs.expo.dev/versions/latest/sdk/widgets.md)
- apple-targets: define `com.apple.security.application-groups` in app.json, mirror it in `expo-target.config.js`, write from JS via `ExtensionStorage` and read in Swift via `UserDefaults(suiteName:)` — [expo-apple-targets GitHub](https://github.com/EvanBacon/expo-apple-targets)
- home_widget's iOS background worker takes an `appGroup` parameter (`HomeWidgetBackgroundWorker.run(url:appGroup:)`), so shared storage goes through the App Group — [home_widget interactive docs](https://docs.page/abausg/home_widget/features/interactive-widgets)
- With MAUI on Android, sharing data is simpler than on iOS because the widget runs C# code in the same app — [MS DevBlog Android widgets](https://devblogs.microsoft.com/dotnet/how-to-build-android-widgets-with-dotnet-maui/)
- Glance's own docs (GlanceStateDefinition, PreferencesGlanceStateDefinition) cover per-widget state; see the "Manage and update" page — [Glance: Manage and update](https://developer.android.com/develop/ui/compose/glance/glance-app-widget)

### Inferences
- Recommended data design: the app owns the SRS database (SQLite/Drift/Room/expo-sqlite). After each review session, or on a schedule, it writes a small "widget payload" to shared storage: the next N due cards (Hangul, romanization, meaning, audio file path, card ID) and the reveal state. The widget only reads this payload and records tap results (for example "known/again" plus card ID) back to a small queue that the app merges on its next launch. This avoids SQLite locking between processes and fits Expo's no-async widget runtime.
- If the iOS widget must read SQLite directly (native Swift), put the database file in the App Group container. Note (not re-verified) that concurrent writers need WAL mode and that iOS can terminate processes holding locks in shared containers. The payload-file approach is safer.
- An App Group must be registered on both the app ID and the widget extension ID in the Apple Developer portal, each with its own provisioning profile. See Q5.

### Gaps
- I didn't fetch Apple's "Configuring App Groups" page this session. App Group mechanics here come from the wrapper libraries' docs.

## Q4. Audio pronunciation, Korean fonts, tap-to-reveal

### Takeaway
- **Tap-to-reveal works on both platforms.** On iOS 17+ an AppIntent button flips a stored flag and the widget reloads. On Android a click callback updates state and calls `update()`.
- **Audio is possible but fragile.** On iOS 17+ an `AudioPlaybackIntent` from a widget button can play audio, but setup is poorly documented and buggy. On Android a widget tap is an explicit exemption that allows starting a `mediaPlayback` foreground service from the background. The more robust fallback is a button that deep-links into the app and auto-plays.
- **Korean text displays fine with system fonts** (Apple SD Gothic Neo on iOS, Noto Sans CJK KR on Android). Custom Korean fonts are possible on iOS. On Android, Glance and RemoteViews can't load custom font files (except via bitmap rendering).

### Cited Findings
**Tap-to-reveal**
- Expo widget `Button` `onPress` returns new props, which are persisted, and the widget reloads with no app process (iOS 17+). That supports a "reveal meaning" toggle directly — [Expo Widgets docs](https://docs.expo.dev/versions/latest/sdk/widgets.md)
- home_widget: a button triggers an AppIntent (iOS) or ActionCallback (Android) that runs Dart in the background, which can update stored data and refresh the widget — [home_widget interactive docs](https://docs.page/abausg/home_widget/features/interactive-widgets)
- Glance `actionRunCallback` runs custom work on tap — [Glance user interaction](https://developer.android.com/jetpack/compose/glance/user-interaction)

**Audio**
- `AudioPlaybackIntent` is the App Intents protocol that "indicate[s]… your App Intent plays audio" so the system avoids interrupting it — [Apple docs: AudioPlaybackIntent](https://developer.apple.com/documentation/appintents/audioplaybackintent)
- Developers report the docs give little information. In one reported iOS 17 failure, playback from an interactive widget started working once the intent belonged to both the app and widget targets, because background audio otherwise doesn't work — [Forums 736967](https://developer.apple.com/forums/thread/736967); [Forums 736445](https://developer.apple.com/forums/thread/736445)
- Intent code from a widget runs in the widget extension unless the intent is in the app target. Talking to the app's audio player is an open question in the forums — [Forums 759517](https://developer.apple.com/forums/thread/759517)
- On iOS 18, `AudioPlaybackIntent` responded slowly when the app wasn't launched (control widget case) — [Forums 761677](https://developer.apple.com/forums/thread/761677)
- There is a forum thread on muting `AudioPlaybackIntent` audio when the device is in silent mode — [Forums 736841](https://developer.apple.com/forums/thread/736841)
- Android 12+ blocks foreground-service starts from the background, except when "the user performs an action on a UI element related to your app… [such as a] widget". Android 14+ requires declaring the FGS type (`mediaPlayback`) — [Android FGS background start restrictions](https://developer.android.com/develop/background-work/services/fgs/restrictions-bg-start); [Android 14 FGS types required](https://developer.android.com/about/versions/14/changes/fgs-types-required)
- Google Play's FGS policy says media playback must be user-initiated. A widget tap qualifies — [Play Console FGS policy](https://support.google.com/googleplay/android-developer/answer/13392821)

**Fonts**
- Glance can't load custom font files. A named family is used only if it already exists on the system (built-in families are sans-serif, serif, monospace, cursive). The workaround renders text as a bitmap, which loses accessibility and dynamic sizing — [ProAndroidDev: Jetpack Glance no way to custom fonts](https://proandroiddev.com/jetpack-glance-no-way-to-custom-fonts-e761b789567d); [Voltra custom fonts](https://www.use-voltra.dev/android/development/custom-fonts)
- react-native-android-widget advertises custom fonts for `TextWidget` via its config plugin's `fonts` option, likely through bitmap rendering — [react-native-android-widget docs](https://saleksovski.github.io/react-native-android-widget)
- WidgetKit can use custom fonts bundled in the widget extension, though developers report memory footprint concerns and registration issues when fonts sit in a shared framework — [Forums 715287](https://developer.apple.com/forums/thread/715287); [Forums 653775](https://developer.apple.com/forums/thread/653775); [Forums 654408](https://developer.apple.com/forums/thread/654408)

### Inferences
- Use system fonts for Hangul in widgets. Both OSes ship full Korean fonts and render Hangul natively, so no special work is needed. Reserve custom fonts for the in-app UI.
- Widget extensions have a small memory limit (commonly cited as ~30 MB, not re-verified), so bundling a large CJK font file (Noto Sans KR is several MB per weight) in an iOS widget is risky.
- Audio approach for v1:
  - (a) Android: a widget button starts a short `mediaPlayback` FGS, or plays via MediaPlayer directly inside the broadcast/callback for sub-second clips. Verify that the callback stays alive long enough.
  - (b) iOS: try `AudioPlaybackIntent` with the intent in both targets and pre-downloaded audio files in the App Group container. Keep a fallback "🔊 open app" deep link.
  - Treat widget audio as best-effort on iOS. Under expo-widgets, `onPress` can only return props (no async), so widget-initiated audio likely isn't possible without custom native code.
- Lock screen (iOS accessory) widgets are monochrome and tiny. Show Hangul and a short gloss. Lock Screen widgets can also be tapped (on iOS 17+ interactive controls work there too, not re-verified), but keep the reveal flow on the Home Screen widget.

### Gaps
- I found no official Apple sample of a widget button playing audio. All evidence is community forum reports, so prototype early.
- I didn't verify the exact iOS widget extension memory limit or the Android callback execution time limits.

## Q5. Developing iOS from Windows 11

### Takeaway
Shipping iOS widgets from Windows is possible: cloud macOS builds (EAS Build, Codemagic) compile and sign every target, including the widget extension, and a $99/yr Apple Developer account is required. Writing and debugging native SwiftUI widget code without Xcode is painful, though, and SwiftUI previews and the simulator need a Mac. expo-widgets avoids hand-written Swift. For Flutter, KMP or native, budget for a cloud Mac (MacinCloud, etc.) or a cheap used Mac mini for widget work.

### Cited Findings
- EAS Build compiles iOS apps on Expo's macOS infrastructure from any OS. It runs `expo prebuild`, installs CocoaPods, builds all targets and signs them with provisioning profiles — [Expo: work without a Mac](https://docs.expo.dev/preview/simulators/how-to/work-without-a-mac/); [Expo app extensions build reference](https://docs.expo.dev/build-reference/app-extensions/)
- Expo has a blog post on building iOS apps on Windows using cloud simulators — [Expo blog](https://expo.dev/blog/build-ios-apps-on-windows-with-cloud-simulators); [Expo article: test iOS app without a Mac](https://expo.dev/articles/testing-and-previewing/test-ios-app-without-mac)
- apple-targets lists Xcode 16 / macOS 15 for developing targets and edits widget Swift in Xcode (`xed ios`). Signing through EAS Build is supported, and each target needs its own provisioning profile under the same Team ID — [expo-apple-targets GitHub](https://github.com/EvanBacon/expo-apple-targets)
- One report describes an EAS iOS build failing on Windows with "iTunes service key is empty" during credential setup, worked around by using an App Store Connect API key — [Apple Forums 845368](https://developer.apple.com/forums/thread/845368)
- Codemagic says you don't need a Mac to sign iOS apps. Each app extension needs its own provisioning profile, which Codemagic matches by bundle ID — [Codemagic iOS code signing (Flutter)](https://docs.codemagic.io/flutter-code-signing/ios-code-signing/); [Codemagic signing iOS (yaml)](https://docs.codemagic.io/yaml-code-signing/signing-ios/)
- A Flutter widget extension with a Live Activity hit CodeSign failures because of missing ActivityKit entitlements. Extension signing is a common pain point — [Apple Forums 808712](https://developer.apple.com/forums/thread/808712)
- Microsoft says flatly that creating an iOS widget (MAUI) without macOS isn't possible — [MS DevBlog iOS widgets](https://devblogs.microsoft.com/dotnet/how-to-build-ios-widgets-with-dotnet-maui/)
- expo-widgets needs a development build, not Expo Go — [Expo Widgets docs](https://docs.expo.dev/versions/latest/sdk/widgets.md)

### Inferences
- With Flutter + home_widget, the widget extension target is created once in Xcode, which edits `project.pbxproj`. You can't do that on Windows. Options: rent a cloud Mac for a few hours to create the target, App Group and AppIntent, then iterate on Swift files from Windows and build on Codemagic. Each iteration is a cloud build plus a TestFlight or ad-hoc install, which makes the loop slow (minutes per change).
- With Expo + expo-widgets, the config plugin generates the iOS target during `prebuild` on EAS. Day-to-day work can happen on Windows with an EAS development build installed on a physical iPhone. This is the smoothest Windows-only workflow. Widget rendering bugs can still only be seen on device.
- A physical iPhone is effectively required for testing from Windows. Cloud simulators are an option but cost extra.
- Apple Developer Program ($99/yr) is mandatory for App Groups, extension provisioning and TestFlight. Free accounts don't cover this, per the per-target profile requirements cited above.

### Gaps
- I didn't check current EAS Build free-tier build limits or Codemagic pricing for late 2026.
- I didn't confirm the current minimum Xcode/SDK for App Store submission in late 2026. From background knowledge (not re-verified), Apple requires the latest SDK (Xcode 26 / iOS 26 SDK) for submissions from spring 2026. Cloud build images should already handle this.

## Q6. Recommended stack for a solo dev (iOS + Android, Windows host)

### Takeaway
**Primary recommendation: Expo (React Native) SDK 56+ with `expo-widgets`.** It is the only option where a solo developer on Windows can write both platforms' widget UIs in one language and build iOS in the cloud without opening Xcode. It covers iOS Home and Lock Screen accessory families and iOS 17 interactive buttons (tap-to-reveal). **Strong alternative: Flutter + home_widget.** It is more mature and battle-tested, but you hand-write roughly 200-500 lines of SwiftUI/AppIntent and Kotlin/Glance and need occasional Mac access. Choose native Swift + Kotlin only if widgets are the entire product and you have a Mac. Avoid MAUI and KMP for this project.

### Cited Findings
- expo-widgets is stable since SDK 56. It writes widgets and Live Activities as React components via Expo UI (SwiftUI and Jetpack Compose bindings) and has Android opt-in — [Expo blog](https://expo.dev/blog/home-screen-widgets-and-live-activities-in-expo); [Expo Widgets docs](https://docs.expo.dev/versions/latest/sdk/widgets.md)
- expo-widgets limits: isolated runtime with no async, imports or hooks. Timelines and configurable widgets are iOS-only. Android is a Compose subset — [Expo Widgets docs](https://docs.expo.dev/versions/latest/sdk/widgets.md)
- home_widget is used in Google's official Flutter codelab. Interactivity is supported on iOS 17+ and Android via Dart background callbacks, with the widget UI native — [Google Codelab](https://codelabs.developers.google.com/flutter-home-screen-widgets); [home_widget docs](https://docs.page/abausg/home_widget/features/interactive-widgets)
- The Kotlin Multiplatform widget-sharing library (WARP) is experimental — [WARP](https://github.com/DevAtrii/Warp)
- MAUI iOS widgets require macOS — [MS DevBlog](https://devblogs.microsoft.com/dotnet/how-to-build-ios-widgets-with-dotnet-maui/)

### Inferences
**Tradeoff summary**

| Criterion | Expo + expo-widgets | Flutter + home_widget | Native Swift + Kotlin |
|---|---|---|---|
| Windows-only feasibility | Best (EAS generates and signs targets) | Medium (one-time Mac setup, cloud builds) | Poor (Xcode needed daily for iOS) |
| Widget code languages | TS/JSX only | Dart + Swift + Kotlin | Swift + Kotlin |
| Maturity of widget path | New (stable since SDK 56, 2026) | Mature (several years, Google codelab) | Most mature |
| iOS interactive tap-to-reveal | Yes (onPress → props) | Yes (AppIntent → Dart) | Yes |
| Widget-initiated audio | Unlikely without custom native module | Possible via native AppIntent/FGS | Possible |
| Android widget feature depth | Compose subset, no timelines | Full Glance/XML | Full |
| Lock screen (iOS accessory) | Yes (families supported) | Yes (in SwiftUI) | Yes |
| App UI quality/perf | Good | Excellent, strong custom UI | Excellent |

- **Decision rule:**
  - Pick Expo if staying on Windows is non-negotiable and you're comfortable with TypeScript, and accept that widget audio may need a deep link into the app.
  - Pick Flutter if you want maximum control over widgets, including audio, and can get a few hours of Mac time (cloud Mac rental) for initial target setup and occasional SwiftUI debugging.
- **Hybrid escape hatch with Expo:** if expo-widgets hits a limit (audio, Android complexity), swap the iOS side to `@bacons/apple-targets` (hand-written Swift) and the Android side to `react-native-android-widget` or a custom Glance module, keeping the same JS data layer.
- **Suggested MVP widget scope:**
  - iOS: `systemSmall` (Hangul plus tap to reveal meaning), `systemMedium` (word, example, Again/Good buttons) and `accessoryRectangular` (lock screen word plus gloss).
  - Android: one resizable Glance/Compose widget with the same reveal and grade buttons.
  - Data: an app-written payload of the next ~20 due cards. Widget taps append grade events, which the app merges into the SRS on launch.

### Gaps
- No independent 2026 benchmarks or production case studies of expo-widgets on Android turned up, so its real-world maturity is unverified.
- No direct comparison of developer-hours across stacks for widgets was found. The line-count estimates above are rough judgments, not sourced figures.
