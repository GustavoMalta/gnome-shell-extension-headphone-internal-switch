# gnome-shell-extension-headphone-internal-switch

- install extension:\
  https://extensions.gnome.org/extension/8089/switch-internalheadphone-audio/

- Test extension in wayland (Deprecated)
  - dbus-run-session -- gnome-shell --nested --wayland

- Test extension in Gnome49
  - dbus-run-session -- gnome-shell --devkit

- Extensions directory
  - ~/.local/share/gnome-shell/extensions/headphone-internal-switch@gustavomalta.github.com

- build schemas
  - glib-compile-schemas schemas/
