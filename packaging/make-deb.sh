#!/bin/bash
# usage: make-deb.sh <electron-linux-x64-dir> <output.deb>
set -euo pipefail
SRC="$1"; OUT="$2"; W=$(mktemp -d)
mkdir -p "$W/DEBIAN" "$W/opt/akharinmarz" "$W/usr/bin" "$W/usr/share/applications" "$W/usr/share/pixmaps"
cp -a "$SRC"/. "$W/opt/akharinmarz/"
ln -s /opt/akharinmarz/akharinmarz "$W/usr/bin/akharinmarz"
cp resources/icons/icon512_rounded.png "$W/usr/share/pixmaps/akharinmarz.png"
cat > "$W/usr/share/applications/akharinmarz.desktop" <<EOF
[Desktop Entry]
Name=آخرین مرز
Name[fa]=آخرین مرز
Comment=Minesword Team
Exec=/opt/akharinmarz/akharinmarz --no-sandbox %U
Icon=akharinmarz
Type=Application
Categories=Game;StrategyGame;
Terminal=false
EOF
SIZE=$(du -sk "$W" | cut -f1)
cat > "$W/DEBIAN/control" <<EOF
Package: akharin-marz
Version: 1.0.0
Section: games
Priority: optional
Architecture: amd64
Installed-Size: $SIZE
Maintainer: Minesword Team <noreply@users.noreply.github.com>
Depends: libgtk-3-0 | libgtk-3-0t64, libnss3, libxss1, libasound2 | libasound2t64, libgbm1, libxtst6
Description: آخرین مرز - بازی استراتژی آفلاین
 بازی استراتژی تسخیر سرزمین، کاملاً فارسی و آفلاین. ساخته‌ی Minesword Team.
EOF
cat > "$W/DEBIAN/postinst" <<'EOF'
#!/bin/sh
chmod 4755 /opt/akharinmarz/chrome-sandbox 2>/dev/null || true
exit 0
EOF
chmod 755 "$W/DEBIAN/postinst"
dpkg-deb --root-owner-group -Zxz -z9 -Sextreme --build "$W" "$OUT"
rm -rf "$W"
