import { useCallback, useEffect, useRef, useState } from "react";
import type { VoiceLang } from "../types";

/** Minimal Web Speech API typing (not shipped in TypeScript's lib.dom). */
interface SpeechAlternative {
  transcript: string;
}
interface SpeechResult {
  readonly isFinal: boolean;
  readonly length: number;
  [index: number]: SpeechAlternative;
}
interface SpeechResultEvent {
  readonly resultIndex: number;
  readonly results: { readonly length: number; [index: number]: SpeechResult };
}
interface SpeechErrorEvent {
  readonly error: string;
}
interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: SpeechResultEvent) => void) | null;
  onerror: ((event: SpeechErrorEvent) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}
type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

export const VOICE_LANG_LABEL: Record<VoiceLang, { short: string; name: string }> = {
  "id-ID": { short: "ID", name: "Indonesia" },
  "en-US": { short: "EN", name: "English" },
};

/** Hash that turns the page into a one-off "grant microphone" tab. */
export const MIC_GRANT_HASH = "#izin-mic";

function getRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

function errorMessage(code: string, lang: VoiceLang): string | null {
  switch (code) {
    case "aborted":
      return null;
    case "no-speech":
      return "Tidak terdengar suara, coba lagi";
    case "audio-capture":
      return "Mikrofon tidak ditemukan";
    case "network":
      return "Input suara butuh koneksi internet";
    case "language-not-supported":
      return `Bahasa ${VOICE_LANG_LABEL[lang].name} belum didukung`;
    case "not-allowed":
    case "service-not-allowed":
      return "Izin mikrofon ditolak";
    default:
      return "Input suara gagal, coba lagi";
  }
}

/** Ask for mic access in a normal extension tab, where Chrome can show its prompt. */
function openMicGrantTab() {
  const url = `${location.origin}${location.pathname}${MIC_GRANT_HASH}`;
  if (typeof chrome !== "undefined" && chrome?.tabs?.create) {
    void chrome.tabs.create({ url });
  } else {
    window.open(url, "_blank", "noopener");
  }
}

interface UseVoiceSearchOptions {
  lang: VoiceLang;
  onTranscript: (text: string, isFinal: boolean) => void;
}

export function useVoiceSearch({ lang, onTranscript }: UseVoiceSearchOptions) {
  const [listening, setListening] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const recRef = useRef<SpeechRecognitionLike | null>(null);
  const onTranscriptRef = useRef(onTranscript);
  useEffect(() => {
    onTranscriptRef.current = onTranscript;
  }, [onTranscript]);
  const supported = getRecognitionCtor() !== null;

  // Clear the transient message after a few seconds.
  useEffect(() => {
    if (!message) return;
    const id = window.setTimeout(() => setMessage(null), 4000);
    return () => window.clearTimeout(id);
  }, [message]);

  // Stop listening if the component unmounts.
  useEffect(() => () => recRef.current?.abort(), []);

  // Grant tab: request the mic once, then tell the user they can close it.
  useEffect(() => {
    if (location.hash !== MIC_GRANT_HASH) return;
    history.replaceState(null, "", location.pathname + location.search);
    navigator.mediaDevices
      ?.getUserMedia({ audio: true })
      .then((stream) => {
        stream.getTracks().forEach((track) => track.stop());
        setMessage("Mikrofon diizinkan. Tutup tab ini dan coba lagi");
      })
      .catch(() => setMessage("Izin mikrofon ditolak"));
  }, []);

  const stop = useCallback(() => {
    recRef.current?.stop();
  }, []);

  const start = useCallback(() => {
    const Ctor = getRecognitionCtor();
    if (!Ctor) {
      setMessage("Browser ini belum mendukung input suara");
      return;
    }
    recRef.current?.abort();

    const rec = new Ctor();
    rec.lang = lang;
    rec.continuous = false;
    rec.interimResults = true;
    rec.maxAlternatives = 1;

    rec.onresult = (event) => {
      let text = "";
      let isFinal = false;
      for (let i = 0; i < event.results.length; i += 1) {
        const result = event.results[i];
        text += result[0]?.transcript ?? "";
        if (result.isFinal) isFinal = true;
      }
      onTranscriptRef.current(text.trim(), isFinal);
    };
    rec.onerror = (event) => {
      const msg = errorMessage(event.error, lang);
      if (event.error === "not-allowed" || event.error === "service-not-allowed") {
        openMicGrantTab();
        setMessage("Izinkan mikrofon di tab yang terbuka, lalu coba lagi");
      } else if (msg) {
        setMessage(msg);
      }
    };
    rec.onend = () => {
      setListening(false);
      if (recRef.current === rec) recRef.current = null;
    };

    recRef.current = rec;
    setMessage(null);
    try {
      rec.start();
      setListening(true);
    } catch {
      setListening(false);
      setMessage("Input suara gagal, coba lagi");
    }
  }, [lang]);

  return { supported, listening, message, start, stop };
}
