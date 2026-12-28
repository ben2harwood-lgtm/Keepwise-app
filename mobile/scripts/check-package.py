"""Inspect the built store artifact before export or upload."""
import plistlib
import sys
import zipfile
from pathlib import Path
from xml.etree import ElementTree


def checker_live(settings):
    switches = [line for line in settings.splitlines() if "KW_CHECKER_LIVE" in line]
    if switches == ["window.KW_CHECKER_LIVE = false;"]:
        return False
    if switches == ["window.KW_CHECKER_LIVE = true;"]:
        return True
    sys.exit("Missing or invalid KW_CHECKER_LIVE in bundled site.js")


def check_app(app):
    with (app / "Info.plist").open("rb") as source:
        info = plistlib.load(source)
    live = info.get("KWCheckerLive")
    if not isinstance(live, bool):
        sys.exit("Missing or invalid KWCheckerLive in archived app")
    if checker_live((app / "public/site.js").read_text()) != live:
        sys.exit("Archived site.js disagrees with KWCheckerLive")
    schemes = [scheme for item in info.get("CFBundleURLTypes", [])
               for scheme in item.get("CFBundleURLSchemes", [])]
    # Registered in every build: widget taps use it. The app refuses the wake-up route while the checker is off.
    if "keepwise" not in schemes:
        sys.exit("Archived app is missing the keepwise:// scheme (widget taps)")
    extension = app / "PlugIns/CheckThis.appex"
    if (live and not extension.is_dir()) or (not live and extension.exists()):
        sys.exit(f"CheckThis.appex presence disagrees with KWCheckerLive={live}")
    print(f"Verified iOS share settings for KWCheckerLive={live}")


def check_android_shares(manifest, live):
    android = "{http://schemas.android.com/apk/res/android}"
    root = ElementTree.parse(manifest).getroot()
    if root.tag != "manifest" or root.find("application") is None:
        sys.exit("Invalid merged manifest")
    aliases = root.findall("application/activity-alias")
    sends = root.findall(f".//action[@{android}name='android.intent.action.SEND']")
    if not live:
        if aliases or sends:
            sys.exit("Unexpected Android SEND entry with the checker off")
        return
    if len(aliases) != 1 or len(sends) != 2:
        sys.exit("Expected one Android SEND alias with two filters")
    alias = aliases[0]
    types = []
    for intent in alias.findall("intent-filter"):
        data = intent.findall("data")
        if len(data) != 1 or intent.find(f"action[@{android}name='android.intent.action.SEND']") is None:
            sys.exit("Invalid Android SEND filter")
        types.append(data[0].get(android + "mimeType", ""))
    if (alias.get(android + "name") not in (".CheckThis", "uk.keepwise.app.CheckThis")
            or alias.get(android + "targetActivity") not in (".MainActivity", "uk.keepwise.app.MainActivity")
            or alias.get(android + "exported") != "true"
            or sorted(types) != ["image/*", "text/plain"]):
        sys.exit("Invalid Android SEND alias or MIME types")


def check_bundle(bundle, manifests):
    if not manifests:
        sys.exit("Missing merged manifest for Android bundle")
    with zipfile.ZipFile(bundle) as archive:
        paths = set(archive.namelist())
        live = checker_live(archive.read("base/assets/public/site.js").decode())
    for manifest in manifests:
        check_android_shares(manifest, live)
    if "base/manifest/AndroidManifest.xml" not in paths:
        sys.exit("Missing base manifest in Android bundle")
    pairs = {"armeabi-v7a": "arm64-v8a", "x86": "x86_64"}
    libraries = sorted(p for p in paths if p.endswith(".so"))
    print("\n".join(libraries) or "No native libraries in the Android bundle")
    for path in libraries:
        parts = path.split("/")
        if len(parts) != 4 or parts[1] != "lib":
            sys.exit(f"Review unexpected native library location: {path}")
        module, _, abi, name = parts
        if abi in pairs:
            expected = f"{module}/lib/{pairs[abi]}/{name}"
            if expected not in paths:
                sys.exit(f"Missing 64-bit counterpart: {expected}")
        elif abi not in pairs.values():
            sys.exit(f"Review unrecognised native ABI: {path}")


package = Path(sys.argv[1])
if package.suffix == ".app":
    check_app(package)
elif package.suffix == ".aab":
    check_bundle(package, sys.argv[2:])
else:
    sys.exit("Expected an archived .app or a final .aab")
