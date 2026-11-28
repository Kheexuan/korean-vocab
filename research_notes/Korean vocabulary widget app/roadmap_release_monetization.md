# Roadmap: Idea to App Store / Google Play Release + Monetization (Korean vocab widget app, solo dev on Windows, late 2026)

Research date: 2026-11-28. About 15 tool calls. Items marked "[background, not re-verified]" come from prior knowledge and were not confirmed against a live source in this session. The report writer should treat them as lower confidence.

## Developer accounts, identity verification, and Google Play's 12-tester rule

### Takeaway
Google Play personal accounts created after 13 Nov 2023 cannot publish to production until they run a closed test with at least 12 testers opted in continuously for 14 days, followed by a production-access application that Google reviews in about 7 days or less. Plan roughly 3 to 4 weeks of calendar time for this step. Separately, Android developer verification (ID plus phone) is now mandatory and being enforced region by region starting 30 Sep 2026. Play Console verification already covers Play-distributed apps.

### Cited Findings
- Personal Play Console accounts created after 13 Nov 2023 must run a closed test with at least 12 testers who stay opted in continuously for at least 14 days. Production and Pre-registration stay disabled until this is met. — [Google Play Console Help 14151465](https://support.google.com/googleplay/android-developer/answer/14151465)
- To apply for production, go to Dashboard > "Apply for production" and answer three groups of questions. (1) About the closed test: how you recruited testers, their engagement, and their feedback. (2) About the app: target audience, value proposition, and expected installs. (3) Production readiness: what you changed after testing. Review usually takes 7 days or less. Google may tell you to keep testing if there are fewer than 12 opted-in testers or engagement is "insufficient". — [Google Play Console Help 14151465](https://support.google.com/googleplay/android-developer/answer/14151465)
- Third-party guides disagree on details. Some say organization accounts are exempt from the 12-tester rule. They also disagree on whether a tester dropping out resets the 14-day clock or only pausing the track does. An official help-page summary says the 14 days must be consecutive for a tester who opts out and back in. Rejections for "insufficient engagement" are a recurring complaint in 2026. — [Choicely](https://www.choicely.com/blog/google-play-12-tester-rule); [Testers Community](https://www.testerscommunity.com/blog/google-play-closed-testing-requirements-2026); [DEV: rejected for insufficient engagement 2026](https://dev.to/tizoc_araujo_3cd9fb67191f/google-play-closed-testing-rejected-for-insufficient-engagement-what-that-actually-means-in-2026-ion); [ProAndroidDev: how to get 12 testers](https://proandroiddev.com/how-to-get-12-testers-for-google-play-closed-testing-and-actually-pass-6a2ab52a0779)
- Paid "12 testers for 14 days" services exist on Fiverr and similar sites. They are vendor offerings and their quality and policy risk are unverified. — [Fiverr listing](https://fiverr.com/androidtesters/12-testers-for-14-days)
- Android developer verification official timeline: verifier in system settings April 2026; early access for limited-distribution accounts June 2026; global limited-distribution accounts and an "advanced sideloading flow" August 2026; regional enforcement 30 Sep 2026 in Brazil, Indonesia, Singapore, and Thailand; worldwide expansion in 2027 and later. Developers who completed Play Console verification are already verified, and their eligible Play apps are registered automatically. — [Android developer verification guides](https://developer.android.com/developer-verification/guides); [Understanding Android developer verification](https://support.google.com/android-developer-console/answer/16561738)
- Verification for off-Play distribution uses a separate Android Developer Console. It requires a government ID and phone verification. Organizations pay $25 and individuals pay nothing. — [Understanding Android developer verification](https://support.google.com/android-developer-console/answer/16561738); [TechCrunch](https://techcrunch.com/2025/08/25/google-will-require-developer-verification-for-android-apps-outside-the-play-store/)
- Fees and requirements not re-verified this session [background, not re-verified]:
  - Apple Developer Program costs US$99/year. Individual enrollment needs an Apple Account with 2FA and legal-name ID verification. Organization enrollment needs a D-U-N-S number (free from Dun & Bradstreet but can take days to weeks) and a legal entity. An individual account shows the developer's personal legal name as the seller on the App Store.
  - The Google Play Console registration fee is US$25 one-time.
  - Google Play individual accounts must verify identity and contact details. Developers must also publish a public contact address and phone if they monetize (Play's 2024–25 developer info display rules).

### Inferences
- A solo dev who wants no personal name or address shown on store listings has to weigh an LLC plus D-U-N-S (cost and weeks of lead time, but exempt from the 12-tester rule according to third parties) against an individual account (cheap and fast, but the 14-day closed test applies and personal details are displayed).
- Start recruiting closed testers early, for example from Korean-learning subreddits, Discord servers, and friends. Keep the closed-test track running without pausing for at least 14 days, and log feedback so you can answer the production-access questionnaire.

### Gaps
- I did not fetch the official Apple enrollment page or the D-U-N-S lookup page this session, so the $99 fee and D-U-N-S timing are unverified here.
- No official confirmation that organization accounts are exempt from the 12-tester rule. Only third-party sources say so.

## App Review / store policy: education apps, privacy labels, Data Safety, privacy policy, account deletion, kids/age rules

### Takeaway
If the app has user accounts (needed for cloud sync), Apple requires in-app account deletion. Deactivation does not count, and neither does an email or support flow. Age-assurance laws are a moving target. Texas SB2420 enforcement is enjoined, and Apple paused its Texas plans in Dec 2025. Utah and Louisiana laws take effect in 2026, and Apple's Declared Age Range API is the tool for them. An offline-first, account-less MVP avoids most of this compliance burden.

### Cited Findings
- Guideline 5.1.1(v): apps that support account creation must let users start account deletion inside the app, usually in account settings. Deletion must cover the account record and associated personal data. Temporary deactivation is not sufficient. — [Apple: Offering account deletion in your app](https://developer.apple.com/support/offering-account-deletion-in-your-app/)
- Other Apple account-deletion rules:
  - Apps outside highly regulated industries generally may not require a phone call, email, or support flow to delete an account.
  - Re-authentication and confirmation codes are allowed.
  - Guest accounts created automatically must also be deletable.
  - Deletion must be available in every region, not only GDPR or CCPA regions.
  - With auto-renewing subscriptions, the app must tell users that billing continues through Apple. It can link to `showManageSubscriptions`, and `beginRefundRequest` may be offered.
  - With Sign in with Apple, tokens must be revoked through the REST API.
  — [Apple: Offering account deletion in your app](https://developer.apple.com/support/offering-account-deletion-in-your-app/)
- Texas SB2420 (app store age assurance): Apple's post of 23 Dec 2025 says a district court injunction suspended enforcement and Apple paused its Texas implementation plans. The Declared Age Range API, the Significant Change API (PermissionKit), the StoreKit age-rating property, and App Store Server Notifications remain available. Apple says these tools can help with Utah and Louisiana laws taking effect in 2026. The Declared Age Range API is available worldwide on iOS/iPadOS/macOS 26 and later. — [Apple Developer News: Update on age requirements for apps distributed in Texas](https://developer.apple.com/news/?id=8jzbigf4)
- Apple says a change to an app's age rating is a "significant change" under Texas law, so developers should keep their age-rating answers current in App Store Connect. — [Apple Developer News: New requirements for apps available in Texas](https://developer.apple.com/news/?id=btkirlj8)
- A secondary source says Apple turned on social-media questions in the App Store Connect age-rating questionnaire on 9 Jul 2026. Not verified with Apple. — [DEV Community](https://dev.to/mr_manushukla/app-store-social-media-declarations-are-mandatory-from-september-2026-your-age-assurance-checklist-4hfi)
- Google published "Delivering safer, age-appropriate experiences on Google Play" (29 Jul 2026), which covers the Play Age Signals API. I did not read its content. — [Android Developers Blog listing](https://developer.android.com/blog/posts/expanded-billing-choice-and-lower-fees-on-google-play)
- Requirements not re-verified this session [background, not re-verified]:
  - Both stores require a publicly reachable privacy policy URL.
  - Apple requires App Privacy "nutrition labels" in App Store Connect. They must include data collected by third-party SDKs such as analytics, crash reporting, RevenueCat, and ads.
  - Google Play requires the Data Safety form for every app, including apps that collect no data. Google Play also requires a web link for account-deletion requests when the app supports accounts.
  - Apple requires a privacy manifest (PrivacyInfo.xcprivacy) with required-reason API declarations, and third-party SDKs must ship their own manifests.
  - Apple's Kids Category (Guideline 1.3) forbids third-party analytics and ads in most cases and requires parental gates. If you don't target under-13s, avoid the Kids Category and choose an age audience of 13+ (Play Target Audience: 13+ or 18+) to stay out of COPPA and the Play Families policy.
  - Guideline 4.2 (minimum functionality) can reject apps that are thin wrappers. Guideline 3.1.1 requires IAP for digital content unlocks. Guidelines 3.1.2 and 3.1.2(a) require that subscriptions provide ongoing value and that the paywall clearly discloses price and terms.

### Inferences
- For the MVP, use no account, local SQLite storage, and only privacy-light SDKs. Privacy labels then become near "Data Not Collected" (crash or diagnostic data only), and the account-deletion requirement doesn't apply.
- Don't market the app to children and select a 13+ audience. A Korean vocab app aimed at K-pop fans skews teen, so expect age-signal obligations in Utah and Louisiana in 2026 and adopt the Declared Age Range API if required.

### Gaps
- I did not fetch the full App Review Guidelines, Google's Data Safety help page, or the Play Families policy this session.
- The specifics of the Utah and Louisiana obligations for developers, as opposed to app stores, were not researched.

## Testing: TestFlight and Play testing tracks

### Takeaway
iOS uses TestFlight (internal testers, then external testers, which needs a beta app review). Android uses internal testing first, then a closed test that is mandatory for new personal accounts. Run both in parallel during the 14-day Play closed test.

### Cited Findings
- The Play closed-test track must stay active, and testers must stay opted in for 14 consecutive days. Google asks how you recruited testers and gathered feedback. — [Google Play Console Help 14151465](https://support.google.com/googleplay/android-developer/answer/14151465)
- TestFlight details [background, not re-verified]:
  - Up to 100 internal testers who are App Store Connect users, with no review needed.
  - Up to 10,000 external testers through email or a public link. The first build for external testing goes through Beta App Review, typically within about a day.
  - Builds expire after 90 days.
- Play internal testing [background, not re-verified]: up to 100 testers, builds available almost instantly, and it does NOT count toward the 12-tester/14-day requirement. Only a closed track counts.

### Inferences
- Get a public TestFlight link and a Play closed-test opt-in link at the same time, and post both in recruiting threads.

### Gaps
- I did not fetch the official TestFlight docs this session.

## Windows-only development: implications for iOS builds and widgets

### Takeaway
A Windows dev can ship iOS with cloud builds, using Expo EAS Build for React Native or Codemagic or GitHub Actions macOS runners for Flutter. The home-screen widget is the hard part. iOS widgets must be written in SwiftUI/WidgetKit as an app extension, and Android widgets need native Kotlin (Glance or RemoteViews). Debugging an iOS widget without a Mac or iPhone is painful, so budget for a used Mac mini, a cloud Mac, or at least a physical iPhone.

### Cited Findings
- `@bacons/apple-targets` (expo-apple-targets) is an Expo config plugin that generates native Apple targets such as Widgets and App Clips, with source in a root `/targets` folder outside `/ios`. You scaffold a target with `npx create-target widget`. — [GitHub: expo-apple-targets](https://github.com/EvanBacon/expo-apple-targets)
- EAS Build runs `npx expo prebuild`, installs CocoaPods, builds all targets, signs them with provisioning profiles, and syncs entitlements automatically. Requirements include CocoaPods 1.16.2 or later, the same Apple Team ID on all targets, and a provisioning profile per target. — [expo-apple-targets docs (mintlify)](https://www.mintlify.com/EvanBacon/expo-apple-targets/advanced/troubleshooting)
- One source describes the package as "highly experimental" and not part of any official Expo workflow. — [npm @bacons/apple-targets](https://www.npmjs.com/package/%40bacons%2Fapple-targets)
- Expo has an official blog guide on iOS widgets in Expo apps. — [Expo blog: How to implement iOS widgets in Expo apps](https://expo.dev/blog/how-to-implement-ios-widgets-in-expo-apps)
- Not re-verified this session [background, not re-verified]:
  - Sharing data between the app and the widget requires an App Group (iOS) or SharedPreferences/DataStore (Android).
  - Widgets refresh on a timeline budget, roughly dozens of refreshes per day on iOS, so a "word of the day/hour" design fits well.
  - Uploading to App Store Connect from Windows works through EAS Submit, Transporter on a cloud Mac, or the App Store Connect API.

### Inferences
- Writing and debugging Swift widget code with no local Xcode means slow iteration (cloud build, then TestFlight install). A practical setup is a $5–20/month cloud Mac rental or a used M1 Mac mini (about $300–400 used) used only for widget work.
- Flutter has a similar path: the `home_widget` package plus native widget code, built on Codemagic. That was not researched this session.

### Gaps
- Not confirmed whether any expo-apple-targets step strictly requires a Mac, for example `xed ios`.
- Current EAS Build free-tier limits and pricing were not fetched.

## Monetization: model, IAP implementation, commissions, pricing, ads

### Takeaway
Commissions are now low for a small developer. Apple charges 15% under the Small Business Program, falling to 10% for subscriptions after the first year. Google's new structure in the US, UK, and EEA (since 30 Jun 2026) is a 10% service fee on auto-renewing subscriptions and on the first $1M, plus a 5% Play Billing fee. RevenueCat's 2026 Education benchmarks give median prices of $9.99/month and $44.99/year, with annual plans dominant. The most common Education trial length is 5–9 days, but longer trials convert better across categories. A freemium widget app with a subscription (or a lifetime unlock) handled through RevenueCat is the pragmatic choice.

### Cited Findings
- Apple Small Business Program:
  - Developers with up to $1M in proceeds in the prior calendar year, and new developers, get a 15% commission on paid apps and IAP.
  - Developers on the EU alternative terms, and subscriptions after their first year, get a further reduced 10%.
  - Proceeds are counted across Associated Developer Accounts. Going over $1M during the year reverts future sales to the standard rate.
  - To enroll, the Account Holder accepts the Paid Apps agreement and submits the enrollment form. The new rate applies 15 days after the end of the fiscal month in which enrollment is approved.
  — [Apple Small Business Program](https://developer.apple.com/app-store/small-business-program/)
- Apple bonus: enrolled developers with fewer than 2 million first-time downloads can use Apple Foundation Models on Private Cloud Compute at no API cost. This needs a PCC entitlement. — [Apple Small Business Program](https://developer.apple.com/app-store/small-business-program/)
- Google Play fee restructure (blog of 24 Jun 2026):
  - The service fee is separated from the billing fee starting 30 Jun 2026 in the US, EEA, and UK. Other markets follow on a staggered schedule.
  - The service fee is 10% on the first $1M of annual earnings, and 10% applies to all auto-renewing subscriptions.
  - Transactions through Play Billing add a 5% billing fee in the US, UK, and EEA. Alternative billing and external web links skip the billing fee.
  - Other transactions are priced by whether the user is a "new" or "existing" install relative to the regional launch date.
  - The Apps Experience program rate cards became available 30 Sep 2026.
  — [Android Developers Blog: Expanded billing choice and lower fees](https://developer.android.com/blog/posts/expanded-billing-choice-and-lower-fees-on-google-play)
- Google Play help page:
  - Rollout dates are 30 Jun 2026 for the EEA, UK, and US, and 30 Sep 2026 for Australia and Japan.
  - In other markets until the rollout reaches them, the old structure applies: 15% on the first $1M then 30% for the 15% tier, and subscriptions at 15% regardless of revenue.
  - In South Korea and India, alternative billing is 4 points cheaper.
  — [Google Play Console Help: Service fees](https://support.google.com/googleplay/android-developer/answer/112622)
- Conflict: secondary reports and the help page cite 15% for new installs and 20% for existing installs on non-recurring SKUs above certain thresholds, with "more details to come". The full rate table is an image I could not read. — [Google Play Help 16954621](https://support.google.com/googleplay/android-developer/answer/16954621); [PocketGamer.biz](https://www.pocketgamer.biz/google-play-expands-billing-options-and-lowers-fees-for-developers/)
- RevenueCat State of Subscription Apps 2026, Education category:
  - Pricing and plan mix: median yearly price $44.99 (highest of any category); median monthly price $9.99 (tied for highest). Annual plans make up 59–66% of sales in Education, Travel, and Shopping.
  - Trials: 50.3% of Education trials are 5–9 days long. 78.5% of trial starts happen on Day 0, the lowest of the categories listed. Median download-to-trial (D30) is 6.5%.
  - Conversion: only 28.5% of conversions happen on Day 0.
  - Revenue: median revenue per install (D14) is $0.30. Median yearly realized LTV per payer after Year 1 is $22.82.
  — [RevenueCat SOSA 2026 Education](https://www.revenuecat.com/state-of-subscription-apps-2026-education)
- Cross-category RevenueCat benchmarks:
  - Trials of 17–32 days have a median trial-to-paid conversion of 42.5%, versus 25.5% for trials under 4 days.
  - Hard paywalls show a median Day-35 download-to-paid conversion of 10.7%, versus 2.1% for freemium.
  — [RevenueCat: subscription app trends & benchmarks 2026](https://revenuecat.com/blog/growth/subscription-app-trends-benchmarks-2026)
- Education is named among the hardest categories to break into, alongside Productivity, Travel, Shopping, and Business. For annual plans, about 30% of Education cancellations happen in month one. — [9to5Mac on RevenueCat 2026 report](https://9to5mac.com/2026/03/04/new-report-looks-into-the-sustainability-of-the-subscription-app-market-for-2026/)
- Adapty's separate 2026 dataset finds a +50.4% trial premium in Education. It also finds that 23.5% of Education trial starts happen 31 or more days after install, the highest late-start rate of any category. — [Adapty: State of in-app subscriptions 2026](https://adapty.io/blog/mobile-app-monetization-2026/)
- Not re-verified this session [background, not re-verified]:
  - StoreKit 2 (Swift async API) and Play Billing Library (v7/v8 required by Play's deadlines) are the native IAP APIs.
  - RevenueCat wraps both, offers React Native and Flutter SDKs, and is free up to about $2.5k monthly tracked revenue, then charges about 1% of tracked revenue.
  - Competitor reference prices: Duolingo Super about $12.99/month or about $84/year; Drops about $13/month or about $70/year; Memrise about $8–15/month.
  - Ads (AdMob) in a study or widget app pay little at small scale, force ATT/UMP consent flows, worsen privacy labels, and are disallowed in the Kids Category.

### Inferences
- Suggested model: a free core (daily widget words, a limited deck such as TOPIK I basics) plus a "Pro" tier covering all decks (TOPIK II, K-drama/K-pop themed), widget customization, unlimited SRS reviews, and audio.
  - Price Pro around $4.99/month or $29.99–39.99/year, with a 7-day trial on annual plans.
  - Optionally add a lifetime unlock around $59–79, which indie audiences like.
  - These prices are deliberately below Duolingo and the $44.99 Education median, because a single-feature vocab app has a narrower value proposition.
- Net revenue example: a $29.99/yr sub in the US nets about $25.49 on iOS under the 15% SBP rate, and about $25.49 on Play (10% service fee plus 5% billing fee). Taxes are ignored.
- The Education RPI of $0.30 at D14 implies that 10k installs might yield about $3k early revenue at the median. Most indie apps sit below the median, so treat this as optimistic.
- Skip ads in v1. Revisit only for a non-paying segment, and only if it doesn't hurt retention.

### Gaps
- The Google Play new/existing-install rate table (an image) could not be read.
- No Education-specific trial-to-paid rate was found, and the rest of the RevenueCat report is gated.
- RevenueCat's current pricing page was not fetched.

## Backend choices: offline-first vs cloud sync, analytics, crash reporting

### Takeaway
An offline-first local SQLite database with the vocab bundled in the app fits the MVP. It needs no accounts, has near-zero hosting cost, gives the widget instant data, and keeps privacy labels simple. Add Supabase or Firebase sync in a later phase. Supabase Pro costs $25/month, and free projects pause after about a week of inactivity, which is fine for development but risky in production.

### Cited Findings
- Supabase Pro is $25/month and includes 100K MAU, 8 GB disk per project, 250 GB bandwidth, and daily backups with 7-day retention. Compute is billed on top, minus a $10 credit. — [Supabase Pricing](https://supabase.com/pricing.md)
- Free Supabase projects pause after a week of low activity. The free tier gives 2 active projects with a 500 MB database each. Third-party sources disagree on free-tier MAU and egress figures (for example 50k MAU and 5 GB egress). — [Supabase pricing KB](https://supabase.com/kb/faqs/platform/database-only-cost); [DEV: Supabase free tier limits 2026](https://dev.to/mahdi_benrhouma_fe1c6005/supabase-free-tier-limits-in-2026-what-you-actually-get-and-when-you-will-hit-them-4mhe)
- Not re-verified this session [background, not re-verified]:
  - Firebase Spark (free) covers Auth, Firestore within quotas, Crashlytics (free), and Analytics (free).
  - Sentry has a free developer tier.
  - PostHog and TelemetryDeck are privacy-friendlier analytics options.
  - expo-sqlite, op-sqlite, and drift/sqflite (Flutter) are the local DB options.

### Inferences
- Phase 1: SQLite plus bundled JSON decks, crash reporting through Sentry or Crashlytics, and minimal or no analytics. Phase 2: optional account sign-in with Supabase sync for streaks and progress across devices. Adding accounts triggers the account-deletion and privacy-label obligations described above.

### Gaps
- Current Firebase quotas and Sentry/PostHog free-tier limits were not fetched.

## MVP scope, timeline, ASO, marketing

### Takeaway
No sourced, quantified solo-dev timeline was found this session. The estimates below are inferences. Store-imposed delays are hard facts and should be built into the schedule: at least 14 days of Play closed testing plus up to 7 days of production review, Apple review (typically 1–3 days), and lead times for D-U-N-S and account verification if you go the organization route.

### Cited Findings
- Store-imposed minimums: 14 days of closed testing plus about 7 days or less of production-access review on Play for new personal accounts. — [Google Play Console Help 14151465](https://support.google.com/googleplay/android-developer/answer/14151465)
- Education apps are among the hardest categories to break into, so distribution and marketing matter. — [9to5Mac](https://9to5mac.com/2026/03/04/new-report-looks-into-the-sustainability-of-the-subscription-app-market-for-2026/)
- Google Play is pushing off-store discovery and new engagement surfaces, such as the "You" tab with over 250M MAU (Oct 2026). — [Android Developers Blog index](https://developer.android.com/blog/posts/expanded-billing-choice-and-lower-fees-on-google-play)
- ASO basics [background, not re-verified]:
  - iOS fields: 30-character title, 30-character subtitle, 100-character hidden keyword field, screenshots, and Custom Product Pages.
  - Play fields: 30-character title, 80-character short description, and a 4,000-character full description that is indexed for keywords.
  - Keyword targets: "learn Korean", "Korean vocabulary", "Hangul", "TOPIK", "Korean widget", "K-drama Korean", "Korean flashcards".
  - Show the widget in the first screenshot.
  - Localize listings, for example into Spanish, Portuguese, Indonesian, and Vietnamese, because Korean learners are concentrated in Latin America and Southeast Asia.

### Inferences
- MVP scope:
  - About 1,000–2,000 words (Hangul plus TOPIK I) with romanization, English gloss, example sentence, and optional TTS audio.
  - Small and medium home-screen widgets on iOS and Android with word-of-the-day rotation.
  - Simple SRS flashcards, favorites, and streaks.
  - Paywall through RevenueCat, onboarding, a privacy policy page, and crash reporting.
- Timeline for a solo dev working part-time (about 15–20 h/week). This is an estimate, not sourced.

| Weeks | Phase |
|---|---|
| 0–2 | Accounts, privacy policy, content sourcing and licensing for the word list |
| 2–10 | Core app plus widgets. iOS widget via cloud build is the long pole. |
| 10–14 | TestFlight and the Play closed test (14 days or more), with feedback fixes |
| 14–16 | Production review on both stores, then launch |

  Full-time work could compress this to about 6–8 weeks.
- Marketing channels:
  - Reddit: r/Korean, r/kpop, r/KDRAMA, r/languagelearning. Follow each subreddit's self-promotion rules.
  - TikTok, Reels, and YouTube Shorts: "word from today's K-drama episode" or "Korean in K-pop lyrics" content. Avoid copyrighted clips and lyrics. Use original voice-over and text.
  - K-pop fan Discords, X/Twitter fandom communities, and Product Hunt.
  - Recruit closed-test testers from these same communities so they become day-one reviewers.
- Phased roadmap:
  - MVP: offline, Korean only, widgets, freemium plus subscription.
  - Beta: TestFlight plus a Play closed test of 12 or more testers for 14 days or more, used to tune the paywall and widget design.
  - Launch: Product Hunt and Reddit posts, ASO localized to 3–5 languages.
  - Post-launch:
    - Cloud sync and accounts (add in-app deletion)
    - TOPIK II decks and audio
    - Lock Screen and StandBy widgets
    - Apple Foundation Models features, such as example-sentence generation at no API cost under the SBP
    - More languages (Japanese, Chinese) reusing the same engine
    - Web checkout links on Play (US, UK, EEA) to avoid the 5% billing fee

### Gaps
- No sourced indie-dev timelines or case studies for language or widget apps were found within the tool-call budget.
- No sourced ASO keyword-volume data for Korean-learning terms.
- Competitor pricing (Duolingo, Drops, Memrise, Lingodeer) was not verified this session.
- Word-list licensing was not researched, for example the NIKL (National Institute of Korean Language) vocabulary lists and their reuse terms.
