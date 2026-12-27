# Ms. World Wide

A daily geography and trivia app for one Pixel. Four games: Outline is built in, and MapTap, Farflung and Daily Orbs are the live sites.

## Pushing an update
1. Change the files in `web/` (screens and games) or `data/` (questions; then run `python3 pack.py` inside `data/`).
2. Raise the number in `web/version.json`.
3. Run `./build.sh`.
4. Copy everything in `dist/` to the top level of the GitHub repo `TheeSwindler/Ms.-World-Wide`, branch `main`, and the changed project files to `source/`. The repo has to be public for phones to see updates.

Phones check when the app opens (at most every 3 hours) and use the new version the next time it starts. If a new version fails to start twice, the app goes back to the last one that worked.

If you change anything in `android/`, also raise `SHELL` in MainActivity.java and `versionCode` in AndroidManifest.xml. Settings then shows "Get new version", which downloads the new APK.

## Temporary gift lock
The app asks for a code until it is entered after 6am on December 25, 2026. The lock ends by itself on January 1, 2027. It lives under "Temporary gift lock" in `web/app.js` and can be deleted after that.

## Keep private
`msworldwide.jks` and `signing.properties` are the signing key. Without them you can't update the installed app without losing its scores. Never upload them to the repo. When you work from a fresh copy of the repo, put both files next to `build.sh` first; otherwise the script makes a new key, and phones will refuse the new APK.

## Where things are
- `web/sites.json`: which addresses the live sites may contact, and how their scores are read. If a site stops working, fix it here and push an update.
- `data/trivia.txt`: one question per country. `data/prompts.py`, `prompts.json` and `map.json` belong to Long Shot, a game removed in version 2.5, and are no longer packed into the app. `data/cityfix.txt`: city order corrections. The raw map downloads aren't included, so `build.py` needs them again only if you regenerate the country data.
- `data/globe-src.mjs`: the home screen globe and ring effects. After changing it, run `data/globe.sh` to rebuild `web/globe.js`.
- `shots.py`, `fuzz.py`, `bridge.py`: automatic checks.

## Building
Ubuntu packages: aapt apksigner zipalign dalvik-exchange android-sdk-platform-23 android-framework-res, plus a JDK.

## Credits
Natural Earth (public domain), GeoNames (CC BY 4.0), World Bank (CC BY 4.0), mledoze/countries (ODbL), flag-icons (MIT), Archivo (OFL).
