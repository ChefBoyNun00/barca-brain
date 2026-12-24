/**
 * Next runs this as soon as the app starts, before React does. It tells the script in layout.tsx that
 * the switch to Hebrew is on its way, so a slow phone does not get the English page in the meantime.
 */
document.documentElement.dataset.appAwake = "";
