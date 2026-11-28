# Zero-cost routes to a Korean vocab quiz + home-screen widget on a personal iPhone (Windows 11 only, no Mac)

Research date: 2026-11-28. About 15 tool calls. Several primary docs (Scriptable ListWidget page, Apple capability table, SideStore docs) could not be fetched or rendered, so those points are flagged.

## Ranked comparison (summary for report writer)

| Rank | Route | Quiz | Home-screen widget | Mac needed | Weekly upkeep | Reuse toward real app |
|---|---|---|---|---|---|---|
| 1 | **PWA quiz (GitHub Pages) + Scriptable widget reading the same JSON** | Yes (PWA, offline via service worker) | Yes (Scriptable, small/medium/large, plus Lock Screen accessory) | No | None | High: JSON data + TS logic carry over to Expo |
| 2 | Scriptable only (widget + UITable/WebView/Alert quiz) | Yes, basic | Yes | No | None | Medium (JS logic reusable, UI is not) |
| 3 | Expo Go app (quiz only) | Yes | **No**: Expo Go cannot run widgets | No | None | High (same codebase) |
| 4 | Native/Expo app built on GitHub Actions macOS runner as an unsigned IPA, signed by Sideloadly/SideStore with a free Apple ID | Yes | Probably, but unverified: widget extension uses extra App IDs, App Groups on free accounts is disputed | No (cloud Mac) | Re-sign every 7 days | Highest (this is the real app) |
| 5 | Xcode Personal Team (free provisioning) | Yes | Yes | **Yes** (rules it out) | Rebuild every 7 days | Highest |
| n/a | EAS device build, TestFlight, App Store | needs $99 | | | | Upgrade path |
| n/a | EU alternative marketplaces | Only for EU users, and still need a paid developer account to publish. Not applicable | | | | |

## Free Apple ID "Personal Team" provisioning via Xcode

### Takeaway
Free provisioning works, but it needs Xcode, which means a Mac. Apps expire after 7 days. The account allows 3 apps per device and 10 App IDs per 7 days. Expo says App Groups (which widgets need for data sharing) work on a free account. Apple DTS forum answers suggest some capabilities are missing for Personal Teams, so App Groups on free accounts should be treated as "probably works, verify".

### Cited Findings
- Free Personal Team: apps stop opening after 7 days ("free provisioning profiles expire 7 days after they are created"). Limit of 3 apps per iPhone, own devices only. — [Expo blog: Apple Developer Program free vs paid](https://expo.dev/blog/apple-developer-program-explained-free-vs-paid)
- Expo lists the capabilities that work on a free account: App Groups, Background Modes, HealthKit, HomeKit, Keychain Sharing, Maps. It says `expo-widgets` relies on App Groups. Push, IAP, Sign in with Apple, NFC, iCloud, Apple Pay and associated domains need the paid program. Local notifications are free. — [Expo blog](https://expo.dev/blog/apple-developer-program-explained-free-vs-paid)
- A development build on a physical iPhone needs Xcode on a Mac, but a free Apple account is enough for it. — [Expo blog](https://expo.dev/blog/apple-developer-program-explained-free-vs-paid)
- Apple DTS engineer, on capabilities missing from Xcode: "I suspect you're using free provisioning, aka a Personal Team. The Personal Team feature has significant limitations." — [Apple Developer Forums 764682](https://developer.apple.com/forums/thread/764682); similar answer in [776139](https://developer.apple.com/forums/thread/776139)
- Old Stack Overflow thread: one answer says App Groups "can't work" on free accounts, while a commenter reports connecting an app and widget with a free account through Xcode. — [SO 38412414 mirror](https://kiwix.lema.org/stackoverflow.com_en_all_2023-11/questions/38412414/xcode-ios-how-to-enable-app-groups-without-developer-account)
- Apple's capability reference has an "Apple Developer" (free) column, defined as free Apple Account holders who accepted the Apple Developer Agreement and cannot distribute. The checkmarks did not render when fetched. — [Apple supported capabilities (iOS)](https://developer.apple.com/help/account/reference/supported-capabilities-ios)
- 10 App IDs per 7 days is an Apple limit on free developer accounts. — [Sideloadly via search summary](https://sideloadly.io); [AltStore App IDs FAQ](https://faq.altstore.io/altstore-classic/app-ids)

### Inferences
- With no Mac, the Xcode route is closed. The same free-signing rules still apply through Sideloadly or SideStore, which use Apple's personal development provisioning.
- Expo (newer source, 2025–26) and the old SO thread disagree with the DTS caution on App Groups. The safest design does not depend on App Groups: the widget gets its data from bundled JSON or a URL rather than from app-shared storage. That avoids the question entirely.
- After the 7-day expiry, the app will not launch. The widget extension sits in the same signed bundle, so it most likely stops rendering or updating too. No source confirmed this.

### Gaps
- No authoritative, rendered Apple table confirming App Groups or WidgetKit extensions for free accounts in late 2026.
- No source on how a widget behaves after the profile expires.

## Sideloading from Windows (AltStore / SideStore / Sideloadly) with a free Apple ID

### Takeaway
All three tools sign with your free Apple ID, so the same limits apply: 7-day expiry, 3 active apps, 10 App IDs per week. Each app extension, such as a widget, needs its own App ID. An app with one widget therefore uses 2 App IDs per signing. SideStore also takes one of the 3 app slots itself. Sideloadly is Windows-native and can auto-refresh from the PC. No source explicitly confirmed that widget extensions keep working under free signing, and one guide warns they may not.

### Cited Findings
- AltStore: "Every app you sideload with AltStore requires a certain number of App IDs... depends on the number of app extensions each app contains." It allows "up to 10 App IDs at a time", and each "expires after one week". — [AltStore FAQ: App IDs](https://faq.altstore.io/altstore-classic/app-ids)
- Sideloadly: runs on Windows 7+ and requires the web (non-Microsoft Store) versions of iTunes and iCloud. A background daemon "automatically re-signs your apps every few days to prevent them from expiring". It can "remove individual or all app extensions (PlugIns) before install". Free-account apps are valid for 7 days. — [sideloadly.io](https://sideloadly.io/)
- Sideloadly's FAQ (via search summary) gives the limit as 10 App IDs per 7 days and shows remaining weekly App IDs per Apple ID. Corellium says the reset is every 4 days, which conflicts. — [Corellium Sideloadly doc](https://support.corellium.com/features/apps/sideloadly); [Sideloadly changelog](https://sideloadly.io/changelog)
- Free signing guide: "some features such as widgets, keyboards, share extensions, or watch apps may not work correctly when using free signing". — [cagecellag sideloading docs: pc-free](https://cagecellag.github.io/sideloading-docs/side/pc-free)
- SideStore: free Apple ID limits apply, and SideStore itself takes a slot, leaving 2 for other apps. It refreshes on-device over Wi-Fi using the free LocalDevVPN App Store app. A computer is needed once for setup (iloader). — [LiveContainer docs: SideStore](https://livecontainer.github.io/docs/installation/lc_sidestore); [SideStore GitHub](https://github.com/SideStore/SideStore)
- EU alternative marketplaces: applicable only to EU users. Not researched further.

### Inferences
- For one custom vocab app with a widget, the most practical Windows choice is **Sideloadly** (app plus widget = 2 App IDs, 1 slot, PC auto-refresh while on the same network). The alternative is **SideStore**, which avoids needing the PC each week but uses an extra slot.
- If the widget fails under free signing, Sideloadly can strip the extension so the quiz app still installs. That makes the widget the risky part of this route.
- iOS 16+ requires Developer Mode to run developer-signed apps (general knowledge; not confirmed by a fetched source this session).

### Gaps
- No first-hand 2025–26 report confirming a WidgetKit extension renders when signed by Sideloadly or SideStore with a free ID.
- AltServer for Windows exists (AltStore Classic), but its current limits were not re-verified this session.

## Building an iOS .ipa without a Mac (GitHub Actions, Codemagic, Expo EAS)

### Takeaway
A cloud macOS runner can compile an **unsigned** IPA with `CODE_SIGNING_ALLOWED=NO`, zipped as `Payload/App.app`, and Sideloadly can then sign it with a free Apple ID. GitHub Actions is free for public repos, and private repos get $12/month of compute, which buys only about 190 macOS minutes. EAS can compile in the cloud, but **device signing via EAS requires the paid program**. EAS simulator builds are free but do not run on an iPhone. Expo Go cannot run widgets.

### Cited Findings
- GitHub-hosted standard runners are free in public repos. GitHub Free includes $12 of compute per month for private repos. macOS (3–4 core) costs $0.062/min, about 10x Linux at $0.006/min. — [GitHub Docs: Actions billing](https://docs.github.com/en/billing/concepts/product-billing/github-actions)
- Unsigned build pattern: `CODE_SIGN_IDENTITY="" CODE_SIGNING_REQUIRED=NO CODE_SIGNING_ALLOWED=NO`. — [Codemagic iOS simulator builds](https://docs.codemagic.io/yaml-code-signing/ios-simulator-builds); [Apple forum 756119](https://developer.apple.com/forums/thread/756119)
- To build an unsigned IPA for Sideloadly, zip the `Payload` folder. — [DEV: build unsigned iOS IPA for Sideloadly](https://dev.to/oivoodoo/build-unsigned-ios-ipa-to-install-via-sideloadly-236f)
- Including widget extensions in unsigned CI builds is an open question in at least one Flutter issue. — [flutter/flutter#113977](https://github.com/flutter/flutter/issues/113977)
- EAS: simulator builds are unsigned and need no credentials (`ios.simulator: true`). — [Expo simulator builds](https://docs.expo.dev/build-reference/simulators/)
- EAS: compiling works without the paid program, but installing on an iPhone needs the paid program for cloud signing. Ad hoc and App Store signing need a distribution certificate, which is paid-only. — [Expo blog](https://expo.dev/blog/apple-developer-program-explained-free-vs-paid)
- Expo Go has a fixed native library set. Home-screen widgets and Live Activities (`expo-widgets`) and Siri/App Intents do not work in it. — [Expo blog](https://expo.dev/blog/apple-developer-program-explained-free-vs-paid)
- `expo-widgets` (SDK 58 docs) needs a development build and a config plugin. It uses an App Group (default `group.<bundleId>`) and a widget extension target `<bundleId>.ExpoWidgetsTarget`. It supports systemSmall/Medium/Large plus Lock Screen accessoryCircular/Rectangular/Inline. Data reaches the widget via `updateSnapshot`/`updateTimeline`. — [Expo widgets docs](https://docs.expo.dev/versions/latest/sdk/widgets/)

### Inferences
- A workable but fiddly zero-cost native path: Expo prebuild, then a GitHub Actions macOS job on a public repo running `xcodebuild archive` unsigned, then zip `Payload`, then Sideloadly on Windows. Sideloadly re-signs the app and its extension with new free-account bundle IDs. The App Group ID in the entitlements may need rewriting, and that is where breakage is likely.
- Codemagic's free tier offers macOS build minutes (exact current quota not verified) and could replace GitHub Actions for private repos.
- A public repo exposes your source. That is acceptable for a personal vocab app; keep any API keys out of it.

### Gaps
- Codemagic free-tier minutes for late 2026 not verified.
- No end-to-end report of an Expo + expo-widgets unsigned IPA working after Sideloadly free signing.

## No-dev-account options that run on iPhone today (Scriptable, Widgy, Shortcuts)

### Takeaway
Scriptable is a free App Store app that runs JavaScript. It provides real WidgetKit widgets (home screen, and Lock Screen accessory families on iOS 16+), HTTP fetch, iCloud file access, and in-app UI (UITable, WebView, Alert). That is enough for both a word-of-the-day widget and a simple quiz, with no signing or 7-day expiry. Refresh timing is controlled by iOS: `refreshAfterDate` is a request, and the system allows roughly 40–70 refreshes per day for a widget the user views often.

### Cited Findings
- The Scriptable API index includes ListWidget, WidgetStack, WidgetText, WidgetImage, WidgetSpacer, WidgetDate, UITable/UITableRow/UITableCell, WebView, Alert, TextField, Request, FileManager, Notification, Speech, Keychain, Script, args, config, importModule, ShareSheet, URLScheme, CallbackURL, Timer, Dictation. — [Scriptable docs index](https://scriptable.app/docs/)
- `config.widgetFamily` gives the widget size the script runs in. accessoryRectangular, accessoryInline and accessoryCircular are available from iOS 16. `config.runsInAccessoryWidget` is true on Lock Screen accessory widgets. — [Scriptable config docs (search summary)](https://docs.scriptable.app/config)
- WidgetKit refresh budget: a frequently viewed widget typically gets 40–70 refreshes per day. Apple advises avoiding very frequent reloads. — [Apple: Keeping a widget up to date](https://developer.apple.com/documentation/widgetkit/keeping-a-widget-up-to-date)
- Informal Scriptable test: with `refreshAfterDate` set to 30 s, the observed refresh interval was 61 s to about 3 min. Without it, 4–7 min. This was a small, informal test. — [Automators forum: Refresh Interval (Widget)](https://talk.automators.fm/t/refresh-interval-widget/9011/)
- Lock Screen widgets render in a vibrant, monochrome style. Use simple, high-contrast layouts. — [Apple WidgetKit: preparing widgets for additional contexts](https://developer.apple.com/tutorials/data/documentation/widgetkit/preparing-widgets-for-additional-contexts-and-appearances.md)

### Inferences
- Widget design: medium or large shows the Korean word in a large font, the English meaning(s) and 1–2 example sentences. Small shows the word and meaning. Lock Screen rectangular shows the word and a short gloss. Pick a word deterministically (for example, a hash of date plus hour) so it rotates without a server.
- A widget's `url` property (tap action) can open the PWA quiz at `https://<user>.github.io/vocab/#quiz?word=...`, or run a Scriptable quiz script via `scriptable:///run/Quiz`. This is from general knowledge of the ListWidget API, since the ListWidget page returned 404 when fetched.
- A Scriptable quiz can use Alert (multiple-choice buttons), UITable (lists) or WebView (`loadHTML` for a richer HTML quiz). That makes it workable, but the PWA gives a nicer quiz experience.
- Widgy (a free widget designer) and Shortcuts are weaker fits: no good JSON-driven text layout and no quiz. Not researched further.
- Each widget instance can take a "Parameter" string in the widget config (for example, a deck name). The `args.widgetParameter` detail is unverified from fetched docs.

### Gaps
- The Scriptable ListWidget and WidgetText docs pages could not be fetched (404 at the tried paths), so exact method names (`presentAccessoryRectangular`, `refreshAfterDate`, `url`) are from prior knowledge, not cited.
- Interactive widget buttons (iOS 17 App Intents) are probably not supported in Scriptable. Not verified.

## Progressive Web App (PWA) on the iPhone home screen

### Takeaway
A PWA hosted free on GitHub Pages and added via Safari "Add to Home Screen" works well for the quiz, including offline use via a service worker and IndexedDB/localStorage progress. A PWA **cannot** provide a home-screen widget. Home-screen web apps have their own storage counter that resets with use. Call `navigator.storage.persist()` and export or backup progress to be safe.

### Cited Findings
- Home-screen web apps "are not part of Safari and thus have their own counter of days of use", which resets with actual use, so the 7-day script-storage cap does not simply delete their data. — [OSNews quoting the WebKit clarification](https://www.osnews.com/story/131566/apple-just-killed-offline-web-apps-while-purporting-to-protect-your-privacy/)
- WebKit storage policy (iOS 17+): a standalone home-screen app gets the same origin and quota rules as the browser. An origin may be excluded from eviction if its storage is in persistent mode. Persistent-mode requests are granted by heuristics, such as whether the site is opened as a Home Screen Web App. — [WebKit: Updates to Storage Policy](https://webkit.org/?p=14403)
- Mixed developer reports: JS-set cookies were deleted after 7 days in home-screen apps, while HTML storage was said not to be deleted for the main domain. — [WebKit bug 237350](https://bugs.webkit.org/show_bug.cgi?id=237350); [Apple forum 710157](https://developer.apple.com/forums/thread/710157)

### Inferences
- Store progress in IndexedDB, not cookies. Request persistence. Offer a JSON export/import button. Scriptable could also store a progress copy in iCloud Drive.
- The PWA and the Scriptable widget can share the same `vocab.json` on GitHub Pages. They cannot share local progress (separate sandboxes), unless the PWA exports it or a free backend is added later.

### Gaps
- No primary source in this session stating "PWAs cannot add WidgetKit widgets". This is standard platform knowledge: there is no web API for iOS widgets.

## Recommended zero-cost architecture (reusable for a future native/Expo app and a "Kimchi Reader"-style reader)

### Takeaway
Keep the data and logic platform-neutral. The source of truth is a versioned JSON vocabulary file plus a small TypeScript core library (word selection, spaced-repetition scheduling, quiz generation, tokenizing Korean text into known/unknown words). Phase 1 ships it as a PWA on GitHub Pages plus a Scriptable widget that fetches the same JSON. Later, the same JSON and TS core go straight into an Expo app with `expo-widgets` once the $99 program is paid.

### Cited Findings
- `expo-widgets` takes data via `updateSnapshot`/`updateTimeline` props and an App Group container, so the native widget only needs serialized word objects. The JSON schema maps directly onto it. — [Expo widgets docs](https://docs.expo.dev/versions/latest/sdk/widgets/)
- The paid program adds cloud signing via EAS, TestFlight (up to 10,000 external testers), development profiles lasting up to a year, and App Store publishing. — [Expo blog](https://expo.dev/blog/apple-developer-program-explained-free-vs-paid)

### Inferences (proposed design)
- Repo layout (one public GitHub repo):
  - `data/vocab.json`: each entry has `{id, ko, romanization?, en: [..], pos, examples: [{ko, en}], tags, level, lemma, forms: [..]}`. Including `lemma` and `forms` lets a future reader match conjugated words to known lemmas.
  - `core/` (TypeScript, no DOM): `pickWordOfTheMoment(date, list)`, `buildQuiz(list, n)`, an SM-2/FSRS scheduler, `tokenize(text)`/`markKnown(text, knownSet)` for the reader.
  - `web/`: Vite PWA (manifest plus service worker) that imports `core/`, deployed to GitHub Pages by a free Actions workflow (Linux runner).
  - `scriptable/VocabWidget.js`: fetches `https://<user>.github.io/<repo>/data/vocab.json`, caches it to `FileManager.iCloud()` for offline use, and renders per `config.widgetFamily`. A tap opens the PWA quiz URL. Build `core/` to a single ES bundle so Scriptable can `importModule` it, or copy the small pick function.
  - Later, `app/`: an Expo app importing `core/` and `data/`, with `expo-widgets` for small/medium/large and Lock Screen widgets.
- Progress lives per platform (IndexedDB in the PWA). Use the export format `progress.json` so the future native app can import it.

### Gaps
- Korean morphological tokenization for the reader (particles, conjugation) needs separate research, for example open-source Korean analyzers that run in JS or WASM. Out of scope here.

## Concrete step-by-step for the recommended route (Windows 11 + iPhone, $0)

### Takeaway
About 1–2 hours of setup. No Apple developer account, no Mac, no weekly re-signing.

### Steps (inferred from the cited capabilities above; commands are standard tooling)
1. **On Windows:** install Git, Node.js LTS and VS Code. Create a free GitHub account and a **public** repo (for example `korean-vocab`).
2. Add `data/vocab.json` with 20–50 words in the schema above. Validate it with a JSON schema or a tiny test.
3. Scaffold the PWA: `npm create vite@latest web -- --template vanilla-ts`, then add `vite-plugin-pwa` (manifest with name, icons, `display: standalone`, service worker precaching `vocab.json`). Build a quiz page with multiple choice ko to en and en to ko, plus a word-detail page for `#word=<id>`. Store progress in IndexedDB and call `navigator.storage.persist()`.
4. Add a GitHub Actions workflow (`ubuntu-latest`, free for public repos) that builds `web/` and deploys to GitHub Pages. In repo Settings > Pages, set Source to GitHub Actions. Make sure `data/vocab.json` is also published at a stable URL.
5. **On iPhone:** open the Pages URL in Safari, tap Share > Add to Home Screen, then open it once online so the service worker caches everything. Test in airplane mode.
6. Install **Scriptable** (free) from the App Store. Create the script `VocabWidget`: fetch the JSON URL with `new Request(url).loadJSON()`, falling back to a cached copy in `FileManager.iCloud()` when offline. Pick a word from date and hour. Build a `ListWidget` with large Korean text, the English meanings, and 1–2 examples (count depends on `config.widgetFamily`). Set `widget.url` to the PWA's `#word=<id>` or quiz URL and `widget.refreshAfterDate` to about 1 hour ahead. Call `Script.setWidget(widget)`, and `presentMedium()` when run in the app for preview.
7. Long-press the home screen > + > Scriptable > choose a size > Edit Widget > Script: VocabWidget. Optionally set a Parameter such as a deck or tag. Repeat for a Lock Screen rectangular widget (iOS 16+).
8. Optional: add a Scriptable `Quiz` script (Alert with 4 choices, or WebView `loadHTML`) for an offline quiz without the PWA.
9. To add words, edit `vocab.json` on Windows and push. The PWA and the widget pick up changes on the next fetch or refresh.

### Upgrade path
- **Still free, higher effort:** an Expo app with `expo-widgets`, prebuilt and built unsigned on a GitHub Actions macOS runner, then signed on Windows with Sideloadly using a free Apple ID (2 App IDs, re-sign every 7 days, widget plus App Groups unverified). Use this as a test bed, not for daily use.
- **Paid ($99/yr):** `eas build -p ios` with cloud signing, then TestFlight, then the App Store. Reuse `data/` and `core/` as-is, and replace the Scriptable widget with an `expo-widgets` widget that reads the same JSON via `updateTimeline`.

### Gaps
- None of the steps were executed or tested on a device in this session.
