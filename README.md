# Můj sad

Aplikace na evidenci ovocných stromů v sadu. Závěrečný projekt z AP5PM na FAI UTB.

Autoři: Martin Hábl, Lukáš Šmach

## Co umí

- více sadů s rozměry a polohou
- mapa sadu, kam se klepnutím přidávají stromy a dají se přesouvat
- seznam stromů s hledáním a filtrem, QR štítky a jejich skenování
- úkoly (řez, postřik, sklizeň...) k sadu nebo ke stromu
- přehled se statistikami a předpověď počasí s varováním před mrazem
- poloha sadu z GPS, podle adresy nebo z mapy
- účet a data ve Firebase, funguje i offline
- světlý a tmavý režim

## Technologie

Ionic 9, Angular 22, Capacitor 8, Firebase (Auth, Firestore), Open-Meteo, Mapy.com + Leaflet,
testy ve Vitestu a Playwrightu.

## Spuštění

Potřeba je Node.js a Ionic CLI (`npm install -g @ionic/cli`).

```bash
npm install
ionic serve
```

## Android

Potřeba je Android Studio (SDK 36) a JDK 21+. Android Studio má JDK v sobě, takže z něj se to
sestaví samo.

```bash
ionic build
npx cap sync android
npx cap open android
```

Nebo APK přímo z příkazové řádky:

```powershell
cd android
.\gradlew.bat assembleDebug
```

APK je pak v `android/app/build/outputs/apk/debug/app-debug.apk`. Pokud máš v systému starší Javu,
nastav předtím `JAVA_HOME` na `C:\Program Files\Android\Android Studio\jbr`.

## Testy

```bash
npm run test:unit
npm run test:e2e
npm run lint
```

## Klíče

Klíče k Firebase a Mapy.com jsou v `src/environments/`. Jsou to veřejné klíče, data chrání
přihlášení a pravidla ve `firestore.rules`.

## Kdo co dělal

Každý jsme dělali na svých částech ve vlastních větvích a pak to spojovali přes pull requesty.

Martin Hábl

- první verze aplikace, na které jsme pak oba stavěli
- založení projektu a navigace mezi záložkami
- stromy - přidání a úprava, seznam s hledáním a filtrem, detail stromu
- QR štítky ke stromům a skenování kamerou
- mapa sadu - posun a zoom prsty, přidání stromu klepnutím, přesouvání stromů
- Firebase - přihlášení, databáze a pravidla pro přístup k datům
- offline režim, převod starých dat do cloudu a synchronizace mezi zařízeními
- účet s e-mailem a testy k tomu

Lukáš Šmach

- více sadů - přidání, úprava, přepínání, mazání a změna rozměrů i tažením na mapě
- úkoly k sadu nebo ke stromu
- přehled se statistikami a nejbližšími úkoly
- počasí z Open-Meteo a upozornění na mráz
- poloha sadu z GPS, podle adresy nebo z mapy (Mapy.com)
- vzhled - barvy, tmavý režim, prázdné stavy, animace a přístupnost
- validace formulářů a testy k tomu
- sestavení pro Android, ikona a úvodní obrazovka
