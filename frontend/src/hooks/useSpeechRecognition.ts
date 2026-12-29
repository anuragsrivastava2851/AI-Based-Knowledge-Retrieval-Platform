import { useCallback, useEffect, useRef, useState } from "react";

// Minimal typing for the Web Speech API recogniser (not in TypeScript's DOM library).
interface RecognitionEvent {
  results: ArrayLike<ArrayLike<{ transcript: string }>>;
}
interface Recognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onstart: (() => void) | null;
  onend: (() => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onresult: ((event: RecognitionEvent) => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}
type RecognitionCtor = new () => Recognition;

function getRecognitionCtor(): RecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as {
    SpeechRecognition?: RecognitionCtor;
    webkitSpeechRecognition?: RecognitionCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

/** Friendly text for each recogniser error; null for ones the user caused on purpose. */
export function speechErrorMessage(code: string): string | null {
  switch (code) {
    case "not-allowed":
    case "service-not-allowed":
      return "Microphone access is blocked. Allow it in your browser's site settings, then try again.";
    case "no-speech":
      return "I didn't hear anything. Press the mic and try speaking again.";
    case "audio-capture":
      return "No microphone was found. Plug one in or check your sound settings.";
    case "network":
      return "Voice input needs an internet connection. Check your connection and try again.";
    case "aborted":
      return null;
    default:
      return "Voice input stopped unexpectedly. Please try again, or type your question.";
  }
}

export function useSpeechRecognition({
  lang,
  onTranscript,
}: {
  lang: string;
  onTranscript: (text: string) => void;
}) {
  /** null until checked in the browser. */
  const [supported, setSupported] = useState<boolean | null>(null);
  const [listening, setListening] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const recRef = useRef<Recognition | null>(null);
  const onTranscriptRef = useRef(onTranscript);

  useEffect(() => {
    onTranscriptRef.current = onTranscript;
  }, [onTranscript]);

  useEffect(() => {
    setSupported(getRecognitionCtor() !== null);
    return () => recRef.current?.abort();
  }, []);

  const start = useCallback(() => {
    const Ctor = getRecognitionCtor();
    if (!Ctor) {
      setSupported(false);
      return;
    }
    setError(null);
    const rec = new Ctor();
    rec.lang = lang;
    rec.continuous = true;
    rec.interimResults = true;
    rec.onstart = () => setListening(true);
    rec.onresult = (event) => {
      let text = "";
      for (let i = 0; i < event.results.length; i += 1) {
        text += event.results[i]?.[0]?.transcript ?? "";
      }
      onTranscriptRef.current(text.replace(/\s+/g, " ").trim());
    };
    rec.onerror = (event) => {
      const message = speechErrorMessage(event.error);
      if (message) setError(message);
    };
    rec.onend = () => {
      setListening(false);
      if (recRef.current === rec) recRef.current = null;
    };
    recRef.current = rec;
    try {
      rec.start();
    } catch {
      setError("The microphone couldn't start. Please try again.");
    }
  }, [lang]);

  /** Stop listening and keep what was heard. */
  const stop = useCallback(() => recRef.current?.stop(), []);

  /** Stop listening and ignore anything still on its way. */
  const cancel = useCallback(() => {
    const rec = recRef.current;
    if (!rec) return;
    rec.onresult = null;
    rec.abort();
  }, []);

  return { supported, listening, error, start, stop, cancel };
}
