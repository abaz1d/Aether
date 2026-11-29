/* Runs in <head> before the first paint (external file: extension CSP blocks inline scripts).
   Applies the last known theme and wallpaper so the very first frame already matches the app,
   instead of flashing the default light background until React hydrates. */
(function () {
  var root = document.documentElement;
  try {
    var theme = localStorage.getItem("lgtab_theme");
    if (theme === "light" || theme === "dark" || theme === "auto") root.setAttribute("data-theme", theme);
    root.setAttribute("data-boot-wp", localStorage.getItem("lgtab_wp") || "orbit");
  } catch (e) {
    root.setAttribute("data-boot-wp", "orbit");
  }
})();
