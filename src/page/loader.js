// Content scripts cannot be modules, so this one line loads the module that does the work.
import(chrome.runtime.getURL("src/page/main.js")).then((m) => m.start()).catch((err) => console.warn("[Callout]", err));
