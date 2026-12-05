/* global window, document */
const splash = document.getElementById("app-splash");

if (splash && window.matchMedia("(display-mode: standalone)").matches) {
  splash.classList.add("app-splash--visible");
}
