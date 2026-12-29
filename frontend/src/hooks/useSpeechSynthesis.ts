import { useCallback, useEffect, useRef, useState } from "react";

/** Split long text into sentence-sized pieces so browsers don't cut speech off midway. */
export function splitIntoChunks(text: string, max = 220): string[] {
  const sentences = text.replace(/\s+/g, " ").trim().split(/(?<=[.!?])\s+/);
  const chunks: string[] = [];
  let current = "";
  for (const sentence of sentences) {
    if (current && current.length + sentence.length + 1 > max) {
      chunks.push(current);
      current = sentence;
    } else {
      current = current ? `${current} ${sentence}` : sentence;
    }
  }
  if (current) chunks.push(current);
  return chunks;
}

type Status = "idle" | "speaking" | "paused";

const getSynth = () =>
  typeof window !== "undefined" && "speechSynthesis" in window ? window.speechSynthesis : null;

export function useSpeechSynthesis() {
  const [status, setStatus] = useState<Status>("idle");
  /** Which message is being read, if the caller passed an id. */
  const [activeId, setActiveId] = useState<number | null>(null);
  const run = useRef(0);

  const stop = useCallback(() => {
    run.current += 1;
    getSynth()?.cancel();
    setStatus("idle");
    setActiveId(null);
  }, []);

  /** Returns false when the browser can't speak. */
  const speak = useCallback((text: string, lang: string, id?: number): boolean => {
    const synth = getSynth();
    if (!synth) return false;
    run.current += 1;
    const mine = run.current;
    synth.cancel();
    const chunks = splitIntoChunks(text);
    if (chunks.length === 0) return true;
    const finish = () => {
      if (run.current !== mine) return;
      setStatus("idle");
      setActiveId(null);
    };
    chunks.forEach((chunk, i) => {
      const utterance = new SpeechSynthesisUtterance(chunk);
      utterance.lang = lang;
      utterance.onend = () => {
        if (i === chunks.length - 1) finish();
      };
      utterance.onerror = finish;
      synth.speak(utterance);
    });
    setStatus("speaking");
    setActiveId(id ?? null);
    return true;
  }, []);

  const pause = useCallback(() => {
    getSynth()?.pause();
    setStatus((s) => (s === "speaking" ? "paused" : s));
  }, []);

  const resume = useCallback(() => {
    getSynth()?.resume();
    setStatus((s) => (s === "paused" ? "speaking" : s));
  }, []);

  useEffect(() => () => getSynth()?.cancel(), []);

  return { status, activeId, speak, pause, resume, stop };
}
