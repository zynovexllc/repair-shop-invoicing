#!/usr/bin/env bash
# A 1920x1080 screen in memory with a window manager and a normal Chrome window. Stop it with Ctrl+C.
# Needs: xvfb openbox xdotool dmz-cursor-theme google-chrome
set -euo pipefail
export DISPLAY=${SCREEN:-:77}
profile=$(mktemp -d)
mkdir -p "$profile/Default"
# No "save password?", "translate?" or "restore pages?" bubbles in the picture.
echo '{"credentials_enable_service":false,"profile":{"password_manager_enabled":false,"exit_type":"Normal"},"translate":{"enabled":false},"autofill":{"enabled":false,"profile_enabled":false},"browser":{"window_placement":{"maximized":true}}}' > "$profile/Default/Preferences"
trap 'kill $(jobs -p) 2>/dev/null; rm -rf "$profile"' EXIT
Xvfb "$DISPLAY" -screen 0 1920x1080x24 -nolisten tcp &
until xdpyinfo >/dev/null 2>&1; do sleep 0.2; done
# A large black mouse pointer that stands out on white pages.
export XCURSOR_THEME=DMZ-Black XCURSOR_SIZE=48 XDG_CONFIG_HOME=$profile/config
for v in 3.0 4.0; do
  mkdir -p "$XDG_CONFIG_HOME/gtk-$v"
  printf '[Settings]\ngtk-cursor-theme-name=DMZ-Black\ngtk-cursor-theme-size=48\n' > "$XDG_CONFIG_HOME/gtk-$v/settings.ini"
done
printf 'Xcursor.theme: DMZ-Black\nXcursor.size: 48\n' | xrdb -merge -
openbox &
TZ=America/Chicago google-chrome --user-data-dir="$profile" --remote-debugging-port=9333 --no-first-run --no-default-browser-check --start-maximized \
  --force-device-scale-factor=1.35 --password-store=basic --disable-sync --disable-search-engine-choice-screen \
  --disable-features=Translate,AutofillServerCommunication --host-resolver-rules="MAP n8n 127.0.0.1" --lang=en-US about:blank
