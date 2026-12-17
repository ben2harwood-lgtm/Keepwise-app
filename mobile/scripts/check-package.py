"""Inspect the built store artifact before export or upload."""
import plistlib
import sys
import zipfile
from pathlib import Path


def check_app(app):
    with (app / "Info.plist").open("rb") as source:
        info = plistlib.load(source)
    live = info.get("KWCheckerLive")
    if not isinstance(live, bool):
        sys.exit("Missing or invalid KWCheckerLive in archived app")
    settings = (app / "public/site.js").read_text().splitlines()
    switches = [line for line in settings if "KW_CHECKER_LIVE" in line]
    if switches != [f"window.KW_CHECKER_LIVE = {str(live).lower()};"]:
        sys.exit("Archived site.js disagrees with KWCheckerLive")
    schemes = [scheme for item in info.get("CFBundleURLTypes", [])
               for scheme in item.get("CFBundleURLSchemes", [])]
    if ("keepwise" in schemes) != live:
        sys.exit("Archived wake-up scheme disagrees with KWCheckerLive")
    extension = app / "PlugIns/CheckThis.appex"
    if (live and not extension.is_dir()) or (not live and extension.exists()):
        sys.exit(f"CheckThis.appex presence disagrees with KWCheckerLive={live}")
    print(f"Verified iOS share settings for KWCheckerLive={live}")


def check_bundle(bundle):
    with zipfile.ZipFile(bundle) as archive:
        paths = set(archive.namelist())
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
    check_bundle(package)
else:
    sys.exit("Expected an archived .app or a final .aab")
