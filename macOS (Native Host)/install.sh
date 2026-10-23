#!/bin/zsh
#
#  install.sh
#  macOS (Native Host)
#
#  Builds HolanNativeHost, copies it to a stable location and registers it with
#  every installed Chrome- and Firefox-family browser. Without this, the
#  extensions fail with "Specified native messaging host not found" (Chrome) /
#  "No such native application" (Firefox): a browser only launches a host it
#  has a manifest for, and that manifest needs an absolute path that won't move
#  — not a DerivedData build product.
#
#  usage: ./install.sh              build, copy, register
#         ./install.sh --uninstall  remove the manifests and the copied binary
#
#  When Holan.app is installed in /Applications, its embedded host is used
#  instead of building one (pass --build to force a fresh build anyway).
#

set -euo pipefail

SRC_DIR="${0:A:h}"
DEST_DIR="$HOME/Library/Application Support/Holan"
DEST="$DEST_DIR/HolanNativeHost"
APP_HOST="/Applications/Holan.app/Contents/MacOS/HolanNativeHost"

if [[ "${1:-}" == "--uninstall" ]]; then
    if [[ -x "$DEST" ]]; then
        "$DEST" --uninstall
    elif [[ -x "$APP_HOST" ]]; then
        "$APP_HOST" --uninstall
    fi
    rm -f "$DEST"
    echo "Holan native host uninstalled."
    exit 0
fi

if [[ -x "$APP_HOST" && "${1:-}" != "--build" ]]; then
    # The app bundle is already a stable location; point the manifests at it.
    HOST="$APP_HOST"
else
    echo "Building HolanNativeHost…"
    mkdir -p "$DEST_DIR"
    BUILD="$(mktemp -d)/HolanNativeHost"
    xcrun swiftc -O -o "$BUILD" \
        "$SRC_DIR/NativeMessaging.swift" "$SRC_DIR/OnDeviceEngine.swift" \
        "$SRC_DIR/Install.swift" "$SRC_DIR/main.swift"
    # Replace rather than overwrite in place: the browser may have the old
    # binary running, and rewriting a mapped executable invalidates its
    # code signature.
    rm -f "$DEST"
    mv "$BUILD" "$DEST"
    # Ad-hoc sign so Gatekeeper and the kernel accept it when the browser
    # spawns it; drop quarantine in case the sources came from a download.
    codesign --force --sign - "$DEST"
    xattr -d com.apple.quarantine "$DEST" 2>/dev/null || true
    HOST="$DEST"
fi

"$HOST" --install --path "$HOST"

# Prove the host answers before telling the user to go try the browser.
python3 -I - "$HOST" <<'EOF'
import json, struct, subprocess, sys
p = subprocess.Popen([sys.argv[1]], stdin=subprocess.PIPE, stdout=subprocess.PIPE,
                     stderr=subprocess.DEVNULL)
body = json.dumps({"type": "ping"}).encode()
out, _ = p.communicate(struct.pack('<I', len(body)) + body, timeout=15)
reply = json.loads(out[4:4 + struct.unpack('<I', out[:4])[0]])
if reply.get("available"):
    print("Foundation Models: available ✓")
else:
    print("Foundation Models: unavailable —", reply.get("reason"))
EOF

echo "Done. Reload the Holan extension in your browser (chrome://extensions or about:debugging)."
