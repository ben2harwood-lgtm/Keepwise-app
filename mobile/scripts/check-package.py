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
    if live:
        check_ios_share_rule(extension)
    print(f"Verified iOS share settings for KWCheckerLive={live}")


# Q03 J01-8: what "Check with KeepWise" accepts in the iPhone share sheet: text, one web link or one picture. Nothing
# else (files, videos, several pictures) may bring the share extension up.
IOS_SHARE_RULE = {
    "NSExtensionActivationSupportsText": True,
    "NSExtensionActivationSupportsWebURLWithMaxCount": 1,
    "NSExtensionActivationSupportsImageWithMaxCount": 1,
}


def check_ios_share_rule(extension):
    try:
        with (extension / "Info.plist").open("rb") as source:
            info = plistlib.load(source)
    except (OSError, plistlib.InvalidFileException, ValueError):
        sys.exit("Missing or invalid CheckThis.appex/Info.plist")
    point = info.get("NSExtension") if isinstance(info, dict) else None
    if not isinstance(point, dict) or point.get("NSExtensionPointIdentifier") != "com.apple.share-services":
        sys.exit("CheckThis.appex is not a share extension")
    rule = (point.get("NSExtensionAttributes") or {}).get("NSExtensionActivationRule")
    # Exact keys, types and counts: True is not 1, and a predicate string is refused.
    if (not isinstance(rule, dict) or set(rule) != set(IOS_SHARE_RULE)
            or any(type(rule[key]) is not type(value) or rule[key] != value for key, value in IOS_SHARE_RULE.items())):
        sys.exit("Invalid CheckThis.appex NSExtensionActivationRule (expected text, one link and one picture)")


def proto_fields(data):
    """Minimal protobuf reader: (field number, wire type, value) for each field of one message."""
    at, fields = 0, []

    def varint():
        nonlocal at
        shift = result = 0
        while True:
            if at >= len(data):
                sys.exit("Invalid Android bundle manifest")
            byte = data[at]
            at += 1
            result |= (byte & 0x7F) << shift
            if not byte & 0x80:
                return result
            shift += 7

    while at < len(data):
        key = varint()
        number, wire = key >> 3, key & 7
        if wire == 0:
            value = varint()
        elif wire == 1:
            value, at = data[at:at + 8], at + 8
        elif wire == 2:
            size = varint()
            value, at = data[at:at + size], at + size
        elif wire == 5:
            value, at = data[at:at + 4], at + 4
        else:
            sys.exit("Invalid Android bundle manifest")
        if at > len(data):
            sys.exit("Invalid Android bundle manifest")
        fields.append((number, wire, value))
    return fields


def proto_element(data):
    """aapt2's XmlElement (Resources.proto) as an ElementTree element. Attribute values keep their source strings."""
    element = ElementTree.Element("")
    namespace = name = ""
    for number, wire, value in proto_fields(data):
        if wire != 2:
            continue
        if number == 2:
            namespace = value.decode()
        elif number == 3:
            name = value.decode()
        elif number == 4:
            attribute = {n: v for n, w, v in proto_fields(value) if w == 2 and n in (1, 2, 3)}
            uri = attribute.get(1, b"").decode()
            key = attribute.get(2, b"").decode()
            element.set("{%s}%s" % (uri, key) if uri else key, attribute.get(3, b"").decode())
        elif number == 5:
            for child_number, child_wire, child in proto_fields(value):
                if child_number == 1 and child_wire == 2:
                    element.append(proto_element(child))
    element.tag = "{%s}%s" % (namespace, name) if namespace else name
    return element


def bundle_manifest(data):
    """J01-8: the manifest as built into the bundle (base/manifest/AndroidManifest.xml, aapt2 proto XmlNode)."""
    for number, wire, value in proto_fields(data):
        if number == 1 and wire == 2:
            return proto_element(value)
    sys.exit("Invalid Android bundle manifest")


# Q03 J01-8: ways another app can hand the app something to share, besides the one SEND alias. None may exist.
OTHER_SHARE_ROUTES = (
    "android.intent.action.SEND_MULTIPLE",
    "android.intent.action.SENDTO",
    "android.intent.action.PROCESS_TEXT",
    "android.intent.action.CHOOSER",
)


def check_android_shares(root, live):
    android = "{http://schemas.android.com/apk/res/android}"
    if root.tag != "manifest" or root.find("application") is None:
        sys.exit("Invalid merged manifest")
    for route in OTHER_SHARE_ROUTES:
        if root.findall(f".//action[@{android}name='{route}']"):
            sys.exit(f"Unexpected Android share route {route}")
    aliases = root.findall("application/activity-alias")
    sends = root.findall(f".//action[@{android}name='android.intent.action.SEND']")
    if not live:
        if aliases or sends:
            sys.exit("Unexpected Android SEND entry with the checker off")
        return
    if len(aliases) != 1 or len(sends) != 2:
        sys.exit("Expected one Android SEND alias with two filters")
    alias = aliases[0]
    # The checker is on, so its alias must be on too (a disabled one would hide it while the build says it ships).
    if alias.get(android + "enabled", "true") != "true":
        sys.exit("Android SEND alias is disabled while the checker is on")
    for activity in root.findall("application/activity"):
        if (activity.get(android + "name") in (".MainActivity", "uk.keepwise.app.MainActivity")
                and activity.get(android + "enabled", "true") != "true"):
            sys.exit("Android SEND alias points at a disabled MainActivity")
    types = []
    for intent in alias.findall("intent-filter"):
        data = intent.findall("data")
        actions = [action.get(android + "name") for action in intent.findall("action")]
        categories = [category.get(android + "name") for category in intent.findall("category")]
        if len(data) != 1 or actions != ["android.intent.action.SEND"]:
            sys.exit("Invalid Android SEND filter")
        # Without DEFAULT, the share sheet's implicit SEND never matches, so the checker would not show.
        if categories != ["android.intent.category.DEFAULT"]:
            sys.exit("Android SEND filter needs exactly the DEFAULT category")
        types.append(data[0].get(android + "mimeType", ""))
    if (alias.get(android + "name") not in (".CheckThis", "uk.keepwise.app.CheckThis")
            or alias.get(android + "targetActivity") not in (".MainActivity", "uk.keepwise.app.MainActivity")
            or alias.get(android + "exported") != "true"
            or sorted(types) != ["image/*", "text/plain"]):
        sys.exit("Invalid Android SEND alias or MIME types")


def check_bundle(bundle):
    # J01-8: everything checked comes from inside the bundle itself, never from build folders beside it.
    with zipfile.ZipFile(bundle) as archive:
        paths = set(archive.namelist())
        if "base/manifest/AndroidManifest.xml" not in paths:
            sys.exit("Missing base manifest in Android bundle")
        live = checker_live(archive.read("base/assets/public/site.js").decode())
        manifest = bundle_manifest(archive.read("base/manifest/AndroidManifest.xml"))
    check_android_shares(manifest, live)
    print(f"Verified Android share settings for KW_CHECKER_LIVE={live}")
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
    # roll-112 Q03 J01-7: KeepWise ships no native code, so every Android 15+ device with 16 KB memory pages runs it.
    # A native library appearing (a new plugin) stops the release until its 16 KB alignment is checked and allowed here.
    if libraries:
        sys.exit("Native libraries in the bundle: check each is 16 KB aligned (zipalign -c -P 16, llvm-objdump) before allowing them")


if len(sys.argv) != 2:
    sys.exit("Usage: check-package.py <archived .app or final .aab> (the manifest is read from inside the bundle)")
package = Path(sys.argv[1])
if package.suffix == ".app":
    check_app(package)
elif package.suffix == ".aab":
    check_bundle(package)
else:
    sys.exit("Expected an archived .app or a final .aab")
