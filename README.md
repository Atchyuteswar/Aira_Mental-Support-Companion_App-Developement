# Aira — Mental Support Companion (Mobile App)

Cross-platform Expo / React Native mobile application for **Aira**, a private mental-support companion with hybrid **on-device** (`llama.rn` GGUF) and **cloud** AI chat, encrypted journaling, daily mood check-ins, personal memory, and guided breathing.

---

## Features

- **Hybrid AI Chat (`Today` & `Chat`):**
  - **On-Device Mode:** Runs a quantized GGUF model locally via `llama.rn` with tokenless OTA model downloads and atomic version updates from the Aira backend.
  - **Cloud AI Mode:** Falls back to or switches seamlessly to the Aira backend's cloud LLM endpoint with streaming/clean reply formatting and crisis-safety resource cards.
  - **Thread History:** Searchable past conversation history accessible directly from the Chat header.
- **Encrypted Journal (`Journal`):** Private daily entries with writing prompts, word count, inline editing, and cloud sync.
- **Mood Check-ins & Calm (`Today` & `Calm`):** One-tap mood logging with optional notes, 7-day history strip, mood pattern insights, personal memory management, and a 4-4-4-4 Box Breathing exercise.
- **Adaptive Warm Paper / Warm Obsidian UI:**
  - Light, dark, and system themes.
  - Responsive layouts across compact phones, standard phones, landscape mode, and tablets (bottom tab bar with spring-animated sliding indicator on phones; side navigation rail on tablets).
  - Smooth 60 fps native-driver animations (`FadeInView`, `ScalePressable`, `BreathingOrb`).
- **Accounts & Guest Mode:** Email/password sign-in with `expo-secure-store` (and safe filesystem fallback) or offline guest usage.

---

## Tech Stack

- **Framework:** Expo (`~58.1.0`), React Native (`0.88.1`), React (`19.3.0`), TypeScript (`~6.0.3`)
- **On-Device Inference:** `llama.rn` (`^0.13.0-rc.12`)
- **Storage & Security:** `expo-secure-store`, `expo-file-system`
- **Build & Distribution:** EAS Build (`preview` profile configured for installable Android `.apk`)

---

## Project Structure

```text
companion-mobile/
├── App.tsx                     # Root state, navigation, sync, model lifecycle, error boundary
├── app.json                    # Expo app config (name: "Aira", adaptive icons, plugins)
├── eas.json                    # EAS build profiles (development, preview APK, production)
├── assets/                     # Concentric mineral-teal icon, splash, adaptive icon assets
└── src/
    ├── api.ts                  # Backend API client (auth, sync, chat, moods, journal, models)
    ├── authStorage.ts          # Secure token storage with safe fallback
    ├── deviceId.ts             # Persistent anonymous device ID for guest mode
    ├── journalStorage.ts       # Local journal persistence
    ├── llm.ts                  # llama.rn inference + OTA GGUF download & atomic swap
    ├── moodStorage.ts          # Mood check-in definitions & streak calculation
    ├── navigation.ts           # Tab + overlay stack navigation
    ├── replyStyle.ts           # Response cleanup & formatting
    ├── theme.ts                # Warm Paper (light) & Warm Obsidian (dark) palettes
    ├── useResponsive.ts        # Viewport breakpoints (compact, tablet, desktop, landscape)
    ├── components/
    │   ├── Icons.tsx           # Bespoke geometric icons
    │   ├── Motion.tsx          # FadeInView, ScalePressable, BreathingOrb
    │   ├── ScreenView.tsx      # Animated tab screen transitions
    │   ├── TabBar.tsx          # Sliding-pill bottom bar & tablet side rail
    │   └── TypingDots.tsx      # Animated typing indicator
    └── screens/
        ├── AuthScreen.tsx      # Sign in / register / guest entry
        ├── HomeScreen.tsx      # Today dashboard (greeting, hero chat card, check-in, prompts)
        ├── ChatScreen.tsx      # Responsive AI chat + composer
        ├── HistoryScreen.tsx   # Past messages archive
        ├── JournalScreen.tsx   # Private journal editor & entries
        ├── WellnessScreen.tsx  # Box breathing, mood insights, personal memory
        └── SettingsScreen.tsx  # Theme, AI engine/tone, OTA model manager, account, data
```

---

## Getting Started

### Prerequisites

- Node.js 20+
- Expo / EAS CLI (`npx expo`, `npx eas-cli@latest`)
- Because this app includes native modules (`llama.rn`, `expo-secure-store`), use a **development build** rather than Expo Go.

### Install & Run

```bash
npm install
npx expo start
```

Run locally on Android or iOS:

```bash
npx expo run:android
npx expo run:ios
```

### Typecheck

```bash
npx tsc --noEmit
```

---

## Building an Android APK

The `preview` profile in `eas.json` outputs a directly installable `.apk`:

```bash
npx eas-cli@latest build --platform android --profile preview
```

If building locally with Gradle after changing `app.json` or icon assets, regenerate the native project first:

```bash
npx expo prebuild --clean
```

---

## Related Repositories

- **Backend API:** `companion-backend` (FastAPI + Turso + Hugging Face Space LLM)
- **Admin Console:** `companion-admin` (React 19 + TypeScript + Vite + Tailwind CSS v4)
