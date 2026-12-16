import { useEffect, useState } from "react";
import { useInstall, persist } from "./pwa";

// Everything (app + all 1184 entries) is precached by the service worker; speech uses the device's own voice.
export default function Offline() {
  const inst = useInstall(); const [ready, setReady] = useState(null);
  useEffect(() => {
    persist();
    if (!("caches" in window)) { setReady(false); return; }
    caches.match(new URL("data/cards.json", document.baseURI).href, { ignoreSearch: true, ignoreVary: true }).then((m) => setReady(!!m)).catch(() => setReady(false));
  }, []);
  return (
    <section className="card"><h3>Offline</h3>
      <p className="muted small">{ready ? "✓ Every word, example and exercise is saved on this device — Nuance works without internet." : ready === false ? "Open Nuance once while online and it saves itself for offline use." : ""}</p>
      {inst.installed ? <p className="small"><b>App installed ✓</b></p>
        : inst.canPrompt ? <div className="row"><button className="btn" onClick={inst.prompt}>Install the app</button></div>
          : <p className="muted small">{inst.ios ? "To install: in Safari tap Share ↑, then “Add to Home Screen”." : "To install: choose “Install app” or “Add to Home screen” in the browser menu."}</p>}
      <p className="muted small">Audio uses your device's built-in English voice, which also works offline on most phones.</p>
    </section>
  );
}
