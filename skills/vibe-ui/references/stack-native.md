---
name: stack-native
owns: [React Native and Expo screens, SwiftUI, Compose, Flutter, system bars in native apps, on-screen keyboard in native apps, native lists and chats, system text size, screen transitions in native apps]
open_when: "expo, React Native, SwiftUI, Compose, Flutter, their motion included"
not_here: {a web page on a phone: mobile, feel of a drag or throw: gestures, words on screen: words}
---
# Native apps
## Decide
1. The platform's own navigation, sheets, pickers, back gesture and haptics are the default look. A web-style modal or a custom back button feels wrong.
2. No browser script of this skill measures a native app, and a React Native or Flutter page in the browser shows the layout only. Use simulator screenshots and the platform's accessibility tools, and say in the report which checks you did not run.
3. Which system does the app target? From Android 16 (API 36) the app always draws behind the status and navigation bars; the way out worked only on Android 15. Each screen needs its insets.

## Traps
### All toolkits
- **Motion:** what people see many times a day stays short (150 to 300 ms) and small (scale from .96, a few degrees at most). A big effect belongs to one rare moment, such as the start or end of a session. The next screen takes taps at once.
- Text follows the system size. Test at the largest setting; let rows grow and stack instead of fixing heights. Do not turn scaling off.
- Sizes are points (iOS, 44 minimum) and dp (Android, 48 minimum), not pixels.
- A number keyboard has a comma in some countries and a point in others. Accept both and format on blur. On iOS it has no Done key, so give a way to close it.

### React Native and Expo
- **Keyboard:** Expo apps are edge to edge, so on Android the window no longer gets smaller for the keyboard. `KeyboardAvoidingView` needs a `behavior` on **both** systems; `padding` fits most screens. The old `Platform.OS === 'ios' ? 'padding' : undefined` leaves Android fields covered. Under a header pass `keyboardVerticalOffset={useHeaderHeight()}`. For several fields or a bar on top of the keyboard use `react-native-keyboard-controller`.
- A `ScrollView` with fields needs `keyboardShouldPersistTaps="handled"`, or the first tap on Save only closes the keyboard.
- `SafeAreaView` from `react-native` is deprecated and only for iOS. Take `useSafeAreaInsets()` from `react-native-safe-area-context`: top without a header, bottom for the last button, and the end of each list as `contentContainerStyle`.
- Every `Pressable` with an icon has `accessibilityRole="button"` and `accessibilityLabel`; a button that waits has `accessibilityState={{ busy: true, disabled: true }}` and starts nothing a second time.
- `accessibilityLiveRegion` works on Android only. On iOS call `AccessibilityInfo.announceForAccessibility()`.
- `hitSlop` cannot extend past the parent's bounds, and a sibling on top takes the touch.
- Limit growth with `maxFontSizeMultiplier` on tight labels; do not set `allowFontScaling={false}`.
- Reanimated follows the system's reduced-motion setting by default; `Animated` needs `isReduceMotionEnabled()`.
- Reanimated 4: call React code from a worklet with `scheduleOnRN(setOpen, false)` from `react-native-worklets`. `runOnJS(setOpen)(false)` is deprecated. With React Compiler use `sv.get()` and `sv.set()`; reading or writing `sv.value` breaks its rules.
- FlashList 2 measures by itself: `estimatedItemSize` does nothing, remove it. It keeps the position when rows come in above, so a chat needs no `inverted` list: `maintainVisibleContentPosition={{ startRenderingFromBottom: true, autoscrollToBottomThreshold: 0.2 }}`.

### SwiftUI
- `.font(.custom(name, size:))` scales with Dynamic Type; `fixedSize:` does not. Scale icons and paddings with `@ScaledMetric`.
- Read `accessibilityReduceMotion` and replace large movement with a fade. Zoom, spin and parallax over the full screen make some people dizzy, so this is not optional there.
- `.transition` runs only when a view is inserted or removed inside an animation: `withAnimation` around the state change, or `.animation(_:value:)` on the container that stays. It does nothing to a `NavigationStack` push, a sheet or a tab. There the choice is the system's: `.navigationTransition(.zoom(sourceID:in:))` with `matchedTransitionSource`, from iOS 18.
- A custom one: `AnyTransition.modifier(active:identity:)` works from iOS 13, the `Transition` protocol from iOS 17. Use `.asymmetric` so that the old screen leaves with less movement.
- Switching screens with `.id(...)` makes a new view and loses its `@State`. Switch on an enum in a `ZStack`, and keep running things (audio, timers) above it.
- A full screen that turns or shrinks shows what is behind its corners: put the same background on the container, with `.ignoresSafeArea()`.
- Empty space in a row may not take taps. Set `.contentShape(Rectangle())` on the label.

### Compose
- Material 3 `Scaffold` only hands you `innerPadding`; you apply it.
- With target API 36, Android 16 ignores a locked orientation on displays whose smallest width is 600dp or more (games excepted). Design the wide layout.
- Compose expands small touch targets beyond the drawn size, so close neighbors overlap. `minimumInteractiveComponentSize()` reserves 48dp.
- `clickable` merges the text inside it into one name. Give decorative icons `contentDescription = null`.

### Flutter
- `AnimationController` shortens itself when the system disables animations, but `repeat()` keeps running. iOS Reduce Motion is a separate flag: also read `PlatformDispatcher.instance.accessibilityFeatures.reduceMotion`.
- Widget tests can check `androidTapTargetGuideline`, `iOSTapTargetGuideline`, `labeledTapTargetGuideline` and `textContrastGuideline`.

## Defaults
- **A form screen:** title in the native header, fields in a scroll view, the main button after the last field or fixed above the keyboard, never both. While it saves: text stays, button busy. When it fails: a message at the button, nothing typed is lost.
- **A choice from a short list** opens the platform's menu or sheet, a date the platform's picker.
- **Lists:** pull to refresh, the end of the list above the home bar, and an empty state with one action.

## Prove
- Each screen with the keyboard open, on a small iPhone and on Android with three-button navigation. Fail: a field or the main button is covered.
- Largest text, dark theme, screen reader on, smallest and widest device. Fail: cut text, content under a system bar, an unnamed control.
- Press the main button twice quickly, then once without a network. Fail: two records, or lost text.
