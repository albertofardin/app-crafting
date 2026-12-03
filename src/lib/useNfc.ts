import { useEffect, useRef } from "react";
import { normalizzaTag } from "./data";

// Due sorgenti:
// 1. lettore USB/Bluetooth in modalità tastiera: "digita" l'UID e preme Invio;
// 2. Web NFC (Chrome Android, NFC integrato nel tablet): parte al primo tocco
//    sullo schermo perché il browser richiede un gesto dell'utente.
// Per provare senza lettore basta digitare l'UID (es. PG-001) e premere Invio.
export function useNfc(onScan: (tag: string) => void) {
  const cb = useRef(onScan);
  cb.current = onScan;

  useEffect(() => {
    let buf = "";
    let last = 0;
    const onKey = (e: KeyboardEvent) => {
      // si sta scrivendo in un campo (es. password del registro): non è un cartellino
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return;
      const now = Date.now();
      if (now - last > 2000) buf = ""; // ponytail: buffer azzerato dopo 2s di pausa
      last = now;
      if (e.key === "Enter") {
        e.preventDefault(); // l'Invio del lettore non deve "cliccare" il bottone con il focus
        if (buf.length >= 3) cb.current(normalizzaTag(buf));
        buf = "";
      } else if (e.key.length === 1) buf += e.key;
    };
    window.addEventListener("keydown", onKey);

    const abort = new AbortController();
    const startWebNfc = async () => {
      window.removeEventListener("pointerdown", startWebNfc);
      try {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const reader = new (window as any).NDEFReader();
        reader.onreading = (ev: { serialNumber: string }) =>
          ev.serialNumber && cb.current(normalizzaTag(ev.serialNumber));
        await reader.scan({ signal: abort.signal });
      } catch (err) {
        console.warn("Web NFC non disponibile", err);
      }
    };
    if ("NDEFReader" in window)
      window.addEventListener("pointerdown", startWebNfc);

    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("pointerdown", startWebNfc);
      abort.abort();
    };
  }, []);
}
