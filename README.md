# Můj sad

Mobilní aplikace pro evidenci ovocných stromů v sadu. Závěrečný projekt předmětu AP5PM
(Programování mobilních aplikací), Univerzita Tomáše Bati ve Zlíně, Fakulta aplikované informatiky.

Autoři: Martin Hábl, Lukáš Šmach

## Funkce

- **Více sadů** - každý sad má název, rozměry, poznámku a polohu. Sad jde smazat i poslední.
- **Mapa sadu** - stromy jako obdélníčky ve skutečném měřítku, posun a přiblížení prsty, přidání
  stromu klepnutím, přesun dlouhým podržením (s vibrací), změna rozměrů sadu tažením, barvení
  podle druhu nebo stavu, měřítko a mřížka po metrech.
- **Stromy** - seznam s hledáním (i bez diakritiky) a filtrem podle druhu, detail stromu s QR
  štítkem, skenování QR kamerou.
- **Úkoly** - řez, postřik, sklizeň… k sadu nebo ke konkrétnímu stromu, rozdělené podle termínu,
  odznak s počtem úkolů po termínu.
- **Přehled** - statistiky sadu, nejbližší úkoly, stromy vyžadující pozornost, stáří stromů.
- **Počasí** - 7denní předpověď z Open-Meteo pro polohu sadu a varování před mrazem.
- **Poloha sadu** - z GPS telefonu, hledáním adresy nebo výběrem na mapě (Mapy.com).
- **Účet a cloud** - data ve Firebase (Cloud Firestore), anonymní přihlášení nebo účet s e-mailem,
  živá synchronizace mezi zařízeními, offline režim.
- **Vzhled** - světlý a tmavý režim, prázdné stavy, animace, přístupnost (popisy pro čtečku,
  dotykové plochy 44 px).

## Technologie

Ionic 9, Angular 22 (standalone komponenty, signály), Capacitor 8 (Preferences, Haptics,
Barcode Scanner, Geolocation), Firebase (Auth, Firestore), Open-Meteo API, Mapy.com API + Leaflet,
Vitest a Playwright.

## Spuštění na webu

Potřeba je Node.js 26.

```bash
npm install
npm start
```

Aplikace poběží na <http://localhost:4200>.

## Sestavení pro Android

Potřeba je Android Studio s Android SDK Platform 36 (v SDK Manageru i Build-Tools, Platform-Tools
a Command-line Tools). Postup podle CV6 a bonusového cvičení PhotoGallery:

```bash
ionic build
npx cap sync android
npx cap open android      # otevře projekt v Android Studiu
```

Debug APK z příkazové řádky (Windows):

```powershell
Set-Location android
.\gradlew.bat assembleDebug
Set-Location ..
```

Výsledek: `android/app/build/outputs/apk/debug/app-debug.apk`

`npx cap add android` se spouští jen jednou - adresář `android/` je v repozitáři. Po každé změně
v `src/` znovu `ionic build` a `npx cap sync android`.

## Testy a kontrola kódu

```bash
npm run test:unit   # unit testy (Vitest)
npm run test:e2e    # e2e testy (Playwright)
npm run lint        # ESLint + Prettier
```

## Klíče

Konfigurace Firebase a API klíč Mapy.com jsou v `src/environments/`. Oba klíče jsou veřejné
klientské klíče (aplikace je posílá z prohlížeče), data chrání přihlášení a pravidla Firestore
(`firestore.rules`). Klíč Mapy.com je dobré mít v konzoli Mapy.com omezený na povolené adresy.
