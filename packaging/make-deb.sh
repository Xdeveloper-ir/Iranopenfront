#!/bin/bash
# usage: make-deb.sh <electron-linux-x64-dir> <output.deb>
set -euo pipefail
SRC="$1"; OUT="$2"; W=$(mktemp -d)
mkdir -p "$W/DEBIAN" "$W/opt/khatt" "$W/usr/bin" "$W/usr/share/applications" "$W/usr/share/pixmaps"
cp -a "$SRC"/. "$W/opt/khatt/"
ln -s /opt/khatt/khatt "$W/usr/bin/khatt"
cp resources/icons/icon512_rounded.png "$W/usr/share/pixmaps/khatt.png"
cat > "$W/usr/share/applications/khatt.desktop" <<EOF
[Desktop Entry]
Name=خط مقدم
Name[fa]=خط مقدم
Comment=Minesword Team
Exec=/opt/khatt/khatt --no-sandbox %U
Icon=khatt
Type=Application
Categories=Game;StrategyGame;
Terminal=false
EOF
SIZE=$(du -sk "$W" | cut -f1)
cat > "$W/DEBIAN/control" <<EOF
Package: khatt-e-moqaddam
Version: 1.0.0
Section: games
Priority: optional
Architecture: amd64
Installed-Size: $SIZE
Maintainer: Minesword Team <noreply@users.noreply.github.com>
Depends: libgtk-3-0 | libgtk-3-0t64, libnss3, libxss1, libasound2 | libasound2t64, libgbm1, libxtst6
Description: خط مقدم - بازی استراتژی آفلاین
 بازی استراتژی تسخیر سرزمین، کاملاً فارسی و آفلاین. ساخته‌ی Minesword Team.
EOF
cat > "$W/DEBIAN/postinst" <<'EOF'
#!/bin/sh
chmod 4755 /opt/khatt/chrome-sandbox 2>/dev/null || true
exit 0
EOF
chmod 755 "$W/DEBIAN/postinst"
dpkg-deb --root-owner-group -Zxz -z9 -Sextreme --build "$W" "$OUT"
rm -rf "$W"
