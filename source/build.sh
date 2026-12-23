#!/bin/bash
# Builds MsWorldWide.apk and the update files. Usage: ./build.sh
# To push new screens or questions: raise the number in web/version.json, run this, then upload everything in dist.
set -e
cd "$(dirname "$0")"; FW=/usr/share/android-framework-res/framework-res.apk; AJ=/usr/lib/android-sdk/platforms/android-23/android.jar
export JAVA_TOOL_OPTIONS=
rm -rf work && mkdir -p work/{gen,cls,stub} dist android/assets
if [ ! -f msworldwide.jks ]; then P=$(head -c 24 /dev/urandom | base64 | tr -dc A-Za-z0-9); echo "pass=$P" > signing.properties; keytool -genkeypair -keystore msworldwide.jks -storepass "$P" -keypass "$P" -alias app -keyalg RSA -keysize 3072 -validity 12000 -dname "CN=Ms. World Wide" 2>/dev/null; fi
. ./signing.properties
rm -rf android/assets/www && cp -r web android/assets/www
aapt package -f -m -J work/gen -M android/AndroidManifest.xml -S android/res -A android/assets -I $FW -F work/a.apk -0 woff2
javac -nowarn -source 8 -target 8 -bootclasspath $AJ -d work/stub $(find android/stub -name '*.java') 2>&1 | grep -v warning || true
javac -nowarn -Xlint:-options -source 8 -target 8 -bootclasspath $AJ -cp work/stub -d work/cls $(find android/src work/gen -name '*.java')
dalvik-exchange --dex --min-sdk-version=26 --output=work/classes.dex work/cls
(cd work && aapt add a.apk classes.dex >/dev/null)
zipalign -f 4 work/a.apk work/b.apk
apksigner sign --ks msworldwide.jks --ks-pass pass:$pass --out dist/MsWorldWide.apk work/b.apk
V=$(python3 -c "import json;print(json.load(open('web/version.json'))['v'])"); rm -f dist/bundle-*.zip
(cd web && zip -qr -X ../dist/bundle-$V.zip .)
S=$(grep -o 'SHELL = [0-9]*' android/src/com/msworldwide/app/MainActivity.java | grep -o '[0-9]*')
H=$(sha256sum dist/bundle-$V.zip | cut -d' ' -f1)
cat > dist/update.json <<J
{"v":$V,"needsShell":1,"zip":"bundle-$V.zip","sha256":"$H","apkShell":$S,"apk":"https://raw.githubusercontent.com/TheeSwindler/Ms.-World-Wide/main/MsWorldWide.apk"}
J
rm -f dist/*.idsig; ls -la dist
