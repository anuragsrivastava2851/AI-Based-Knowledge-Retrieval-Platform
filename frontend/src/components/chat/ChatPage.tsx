import { useQueryClient } from "@tanstack/react-query";
import { motion } from "framer-motion";
import {
  AlertTriangle, HelpCircle, Mic, MicOff, Pause, Play, Plus, RotateCw, Send, Sparkles, Square,
  Trash2, Volume2,
} from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { toast } from "sonner";

import { Switch } from "@/components/ui/switch";
import { useSpeechRecognition } from "@/hooks/useSpeechRecognition";
import { useSpeechSynthesis } from "@/hooks/useSpeechSynthesis";
import { ApiError, chat, resetChat } from "@/lib/api";
import { getSession } from "@/lib/authService";
import { supabase } from "@/lib/supabase";
import type { ChatResponse, InputMode } from "@/lib/types";
import { cn } from "@/lib/utils";

import { TransparencyPanel } from "./TransparencyPanel";

type Message =
  | { id: number; role: "user"; text: string }
  | { id: number; role: "assistant"; response: ChatResponse };

interface SavedChat {
  messages: Message[];
  sessionId: string | null;
  domain: string;
  lang: string;
  autoRead: boolean;
}

type LoadedChat = SavedChat & { savedAt: number };

const languages = ["en-IN", "en-US", "en-GB", "hi-IN"];
const MAX_SAVED_MESSAGES = 60;

const examples = [
  "What is the daily meal allowance for domestic travel?",
  "How do I submit an expense claim?",
  "How much is it?",
];

const rise = {
  initial: { opacity: 0, y: 16 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.3, ease: "easeOut" as const },
};

const storageKey = () => `ka.chat.${getSession()?.id ?? "guest"}`;

function loadChat(): LoadedChat {
  const empty: LoadedChat = {
    messages: [], sessionId: null, domain: "", lang: "en-IN", autoRead: false, savedAt: 0,
  };
  try {
    const raw = localStorage.getItem(storageKey());
    if (!raw) return empty;
    const parsed = JSON.parse(raw) as Partial<LoadedChat>;
    return {
      messages: Array.isArray(parsed.messages) ? parsed.messages : [],
      sessionId: typeof parsed.sessionId === "string" ? parsed.sessionId : null,
      domain: typeof parsed.domain === "string" ? parsed.domain : "",
      lang: typeof parsed.lang === "string" ? parsed.lang : "en-IN",
      autoRead: parsed.autoRead === true,
      savedAt: typeof parsed.savedAt === "number" ? parsed.savedAt : 0,
    };
  } catch {
    return empty;
  }
}

function saveChat(data: SavedChat) {
  try {
    localStorage.setItem(
      storageKey(),
      JSON.stringify({ ...data, messages: data.messages.slice(-MAX_SAVED_MESSAGES), savedAt: Date.now() }),
    );
  } catch {
    // Storage full or blocked: the chat still works.
  }
}

async function pushRemote(messages: Message[], last: { current: string }): Promise<void> {
  const uid = getSession()?.id;
  if (!uid) return;
  const trimmed = messages.slice(-MAX_SAVED_MESSAGES);
  const key = JSON.stringify(trimmed);
  if (key === last.current) return;
  last.current = key;
  const { error } = await supabase.from("chat_state").upsert({
    user_id: uid,
    messages: trimmed,
    updated_at: new Date().toISOString(),
  });
  if (error) {
    last.current = "";
    console.warn("Chat could not be saved online:", error.message);
  }
}

function explainError(err: unknown): string {
  if (err instanceof ApiError) return `The server returned an error (${err.status}). Please try again.`;
  return "Can't reach the server. Check that the backend is running, then try again.";
}

function speakable(text: string): string {
  return text.replace(/\*\*/g, "").replace(/\[\d+\]/g, "").replace(/\s{2,}/g, " ").trim();
}

function AnswerText({ text }: { text: string }) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return (
    <p className="text-[0.9375rem] leading-relaxed whitespace-pre-wrap">
      {parts.map((part, i) =>
        part.length > 4 && part.startsWith("**") && part.endsWith("**") ? (
          <strong key={i}>{part.slice(2, -2)}</strong>
        ) : (
          part
        ),
      )}
    </p>
  );
}

/** The last question that got a real answer before this message. */
function lastTopic(messages: Message[], index: number): string {
  for (let i = index - 1; i >= 0; i--) {
    const m = messages[i];
    if (m?.role === "assistant" && m.response.status === "answered") {
      return (m.response.transparency?.resolved_query ?? "").split("?")[0]?.trim() ?? "";
    }
  }
  return "";
}

const choices = [
  { label: "Explain in points", ask: "Answer in points." },
  { label: "Explain in simple words", ask: "Use simple words." },
  { label: "Give an example", ask: "Give an example." },
];

/** Tick-box choices about the topic already being discussed. */
function TopicOptions({
  topic, disabled, onAsk,
}: {
  topic: string;
  disabled: boolean;
  onAsk: (text: string) => void;
}) {
  const [picked, setPicked] = useState<string[]>([]);
  const [custom, setCustom] = useState("");

  const toggle = (ask: string) =>
    setPicked((old) => (old.includes(ask) ? old.filter((o) => o !== ask) : [...old, ask]));

  const submit = () => {
    const wanted = [...picked, custom.trim()].filter(Boolean).join(" ");
    if (disabled || !wanted) return;
    onAsk(`${topic}? ${wanted}`);
    setPicked([]);
    setCustom("");
  };

  return (
    <fieldset className="mt-4 space-y-2">
      <legend className="mb-2 text-sm font-semibold">About “{topic}”, do you want:</legend>
      {choices.map(({ label, ask }) => (
        <label
          key={label}
          className={cn(
            "flex cursor-pointer items-center gap-3 rounded-xl border border-app-border px-4 py-3 text-sm transition-colors hover:bg-app-violet-soft",
            picked.includes(ask) && "border-app-violet bg-app-violet-soft",
          )}
        >
          <input
            type="checkbox"
            checked={picked.includes(ask)}
            onChange={() => toggle(ask)}
            className="size-4 shrink-0 accent-violet-600"
          />
          <span>{label}</span>
        </label>
      ))}
      <input
        value={custom}
        onChange={(e) => setCustom(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            submit();
          }
        }}
        placeholder="Or type what you want…"
        aria-label="Type what you want"
        className="input-app w-full py-2 text-sm"
      />
      <button
        type="button"
        disabled={disabled || (picked.length === 0 && !custom.trim())}
        onClick={submit}
        className="btn-violet rounded-full px-5 py-2 text-sm"
      >
        Ask
      </button>
    </fieldset>
  );
}

export function ChatPage() {
  const queryClient = useQueryClient();
  const [saved] = useState<LoadedChat>(loadChat);

  const [messages, setMessages] = useState<Message[]>(saved.messages);
  const [sessionId, setSessionId] = useState<string | null>(saved.sessionId);
  const [input, setInput] = useState("");
  const [domain, setDomain] = useState(saved.domain);
  const [lang, setLang] = useState(saved.lang);
  const [autoRead, setAutoRead] = useState(saved.autoRead);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState<{ text: string; mode: InputMode; reason: string } | null>(null);

  const nextId = useRef(saved.messages.reduce((max, m) => Math.max(max, m.id), 0) + 1);
  const epoch = useRef(0);
  const mounted = useRef(true);
  const messagesRef = useRef<Message[]>(saved.messages);
  const sessionRef = useRef<string | null>(saved.sessionId);
  const fromSpeech = useRef(false);
  const baseText = useRef("");
  const endRef = useRef<HTMLDivElement>(null);
  const remoteReady = useRef(false);
  const lastRemote = useRef("");
  const syncTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const tts = useSpeechSynthesis();
  const mic = useSpeechRecognition({
    lang,
    onTranscript: (text) => {
      fromSpeech.current = true;
      setInput(baseText.current ? `${baseText.current} ${text}` : text);
    },
  });

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    const initial = messagesRef.current;

    (async () => {
      const uid = getSession()?.id;
      if (!uid) return;
      const { data, error } = await supabase
        .from("chat_state")
        .select("messages, updated_at")
        .eq("user_id", uid)
        .maybeSingle();

      if (cancelled) return;
      if (error) {
        console.warn("Chat could not be loaded online:", error.message);
        return;
      }

      const remote = data && Array.isArray(data.messages) ? (data.messages as Message[]) : null;
      const remoteTime = data?.updated_at ? new Date(data.updated_at).getTime() : 0;
      const untouched = messagesRef.current === initial;
      if (remote) lastRemote.current = JSON.stringify(remote.slice(-MAX_SAVED_MESSAGES));
      remoteReady.current = true;

      if (remote && untouched && remoteTime > saved.savedAt) {
        nextId.current = Math.max(nextId.current, remote.reduce((max, m) => Math.max(max, m.id), 0) + 1);
        messagesRef.current = remote;
        setMessages(remote);
        return;
      }
      if (messagesRef.current.length > 0) void pushRemote(messagesRef.current, lastRemote);
    })();

    return () => {
      cancelled = true;
    };
  }, [saved]);

  useEffect(() => {
    messagesRef.current = messages;
    sessionRef.current = sessionId;
    saveChat({ messages, sessionId, domain, lang, autoRead });

    if (!remoteReady.current) return;
    if (syncTimer.current) clearTimeout(syncTimer.current);
    const snapshot = messages;
    syncTimer.current = setTimeout(() => {
      void pushRemote(snapshot, lastRemote);
    }, 600);
  }, [messages, sessionId, domain, lang, autoRead]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end" });
  }, [messages, loading, failed]);

  const readAloud = (text: string, id: number) => {
    if (!tts.speak(speakable(text), lang, id)) toast.info("Read aloud isn't supported in this browser.");
  };

  const request = async (text: string, mode: InputMode) => {
    const mine = epoch.current;
    setLoading(true);
    setFailed(null);
    try {
      const response = await chat({
        session_id: sessionRef.current,
        message: text,
        domain: domain.trim().toLowerCase() || null,
        input_mode: mode,
      });
      if (epoch.current !== mine) return;

      const id = nextId.current++;
      const next: Message[] = [...messagesRef.current, { id, role: "assistant", response }];
      messagesRef.current = next;
      sessionRef.current = response.session_id;
      saveChat({ messages: next, sessionId: response.session_id, domain, lang, autoRead });
      if (remoteReady.current) void pushRemote(next, lastRemote);
      void queryClient.invalidateQueries();

      if (mounted.current) {
        setSessionId(response.session_id);
        setMessages(next);
        const say = response.answer ?? response.clarification_question;
        if (autoRead && say) tts.speak(speakable(say), lang, id);
      }
    } catch (err) {
      if (epoch.current === mine && mounted.current) setFailed({ text, mode, reason: explainError(err) });
    } finally {
      if (epoch.current === mine && mounted.current) setLoading(false);
    }
  };

  const send = (raw: string, forcedMode?: InputMode) => {
    const text = raw.trim();
    if (!text || loading) return;
    mic.cancel();
    const mode = forcedMode ?? (fromSpeech.current ? "voice" : "text");
    fromSpeech.current = false;
    baseText.current = "";
    setInput("");
    const next: Message[] = [...messagesRef.current, { id: nextId.current++, role: "user", text }];
    messagesRef.current = next;
    setMessages(next);
    void request(text, mode);
  };

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    send(input);
  };

  const toggleMic = () => {
    if (mic.listening) {
      mic.stop();
      return;
    }
    tts.stop();
    baseText.current = input.trim();
    mic.start();
  };

  const newChat = async () => {
    const previous = sessionRef.current;
    epoch.current += 1;
    tts.stop();
    mic.cancel();
    fromSpeech.current = false;
    baseText.current = "";
    messagesRef.current = [];
    sessionRef.current = null;
    setMessages([]);
    setSessionId(null);
    setFailed(null);
    setLoading(false);
    setInput("");
    if (previous) {
      try {
        await resetChat(previous);
      } catch {
        toast.error("The chat was cleared here, but the server couldn't be reset.");
      }
    }
  };

  const clearAll = async () => {
    if (messages.length === 0 && !sessionId) {
      toast.info("There are no chats to clear.");
      return;
    }
    if (!window.confirm("Clear all chats? This cannot be undone.")) return;
    await newChat();
    try {
      localStorage.removeItem(storageKey());
    } catch {
      // ignore
    }
    const uid = getSession()?.id;
    if (uid) {
      const { error } = await supabase.from("chat_state").delete().eq("user_id", uid);
      if (error) {
        toast.error("Cleared here, but the saved copy online couldn't be removed.");
        return;
      }
      lastRemote.current = "[]";
    }
    toast.success("All chats cleared.");
  };

  const micNotice =
    mic.supported === false
      ? "Voice input isn't supported in this browser. You can still type your question."
      : mic.listening
        ? "Listening… press the mic again to stop. Review the text, then press Send."
        : mic.error;

  const empty = messages.length === 0 && !loading && !failed;

  return (
    <div className="flex h-[calc(100dvh-4rem)] flex-col">
      <div className="border-b border-app-border bg-card/70 px-4 py-3 backdrop-blur sm:px-6">
        <div className="mx-auto flex max-w-3xl flex-wrap items-end gap-3">
          <label className="w-36 min-w-0 sm:w-40">
            <span className="mb-1 block text-xs font-semibold text-muted-foreground">Domain (optional)</span>
            <input
              value={domain}
              onChange={(e) => setDomain(e.target.value)}
              placeholder="e.g. finance"
              autoCapitalize="none"
              className="input-app py-2 text-sm"
            />
          </label>
          <label className="w-28 min-w-0 sm:w-32">
            <span className="mb-1 block text-xs font-semibold text-muted-foreground">Language</span>
            <select value={lang} onChange={(e) => setLang(e.target.value)} className="input-app py-2 text-sm">
              {languages.map((l) => (
                <option key={l} value={l}>{l}</option>
              ))}
            </select>
          </label>
          <div className="flex items-center gap-2 py-2">
            <Switch id="auto-read" checked={autoRead} onCheckedChange={setAutoRead} />
            <label htmlFor="auto-read" className="text-sm font-medium whitespace-nowrap">
              Read answers aloud
            </label>
          </div>
          <div className="ml-auto flex items-center gap-2">
            <button
              type="button"
              onClick={() => void clearAll()}
              aria-label="Clear all chats"
              title="Clear all chats"
              className="btn-outline px-3 py-2 text-sm"
            >
              <Trash2 className="size-4" aria-hidden="true" />
            </button>
            <button type="button" onClick={() => void newChat()} className="btn-outline px-4 py-2 text-sm">
              <Plus className="size-4" aria-hidden="true" />
              New chat
            </button>
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto">
        <div className="mx-auto w-full max-w-3xl space-y-5 px-4 py-6 sm:px-6" aria-live="polite">
          {empty && (
            <motion.div {...rise} className="pt-6 sm:pt-12">
              <div className="card-app animate-float p-6 text-center sm:p-10">
                <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-violet-gradient text-primary-foreground">
                  <Sparkles className="size-6" aria-hidden="true" />
                </span>
                <h2 className="mt-5 text-2xl font-semibold tracking-tight sm:text-3xl">
                  What would you like to <span className="pill-word">know</span>?
                </h2>
                <p className="mt-2 text-sm text-muted-foreground sm:text-base">
                  Ask a question, or start with one of these.
                </p>
                <ul className="mt-6 space-y-2.5 text-left">
                  {examples.map((q) => (
                    <li key={q}>
                      <button
                        type="button"
                        onClick={() => send(q, "text")}
                        className="btn-outline w-full justify-start px-4 py-3 text-left text-sm"
                      >
                        <HelpCircle className="size-4 shrink-0 text-primary" aria-hidden="true" />
                        {q}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            </motion.div>
          )}

          {messages.map((m, index) => {
            if (m.role === "user") {
              return (
                <motion.div key={m.id} {...rise} className="flex justify-end">
                  <p className="max-w-[85%] rounded-2xl rounded-br-md bg-violet-gradient px-4 py-2.5 text-[0.9375rem] font-medium wrap-break-word text-primary-foreground shadow-soft">
                    {m.text}
                  </p>
                </motion.div>
              );
            }
            const r = m.response;
            if (r.status === "clarification") {
              return (
                <motion.div key={m.id} {...rise} className="flex justify-start">
                  <div className="max-w-[85%] rounded-2xl rounded-bl-md bg-warning-soft px-4 py-3 text-warning">
                    <p className="flex items-center gap-1.5 text-xs font-bold tracking-wide uppercase">
                      <HelpCircle className="size-3.5" aria-hidden="true" />
                      Quick question
                    </p>
                    <p className="mt-1 text-[0.9375rem] font-medium">{r.clarification_question}</p>
                  </div>
                </motion.div>
              );
            }
            const reading = tts.activeId === m.id && tts.status !== "idle";
            const topic = r.status === "no_answer" ? lastTopic(messages, index) : "";
            return (
              <motion.article key={m.id} {...rise} className="card-app p-4 sm:p-5">
                <AnswerText text={r.answer ?? ""} />
                {topic && <TopicOptions topic={topic} disabled={loading} onAsk={(text) => send(text, "text")} />}
                {r.answer && (
                  <button
                    type="button"
                    onClick={() => readAloud(r.answer ?? "", m.id)}
                    className={cn(
                      "mt-3 inline-flex items-center gap-1.5 rounded-full border border-app-border px-3 py-1 text-xs font-semibold transition-colors hover:bg-app-violet-soft",
                      reading ? "bg-app-violet-soft text-primary" : "text-muted-foreground",
                    )}
                  >
                    <Volume2 className="size-3.5" aria-hidden="true" />
                    {reading ? "Reading…" : "Read aloud"}
                  </button>
                )}
                {r.transparency && <TransparencyPanel data={r.transparency} />}
              </motion.article>
            );
          })}

          {loading && (
            <div className="card-app space-y-3 p-5" role="status" aria-label="Finding an answer">
              <div className="h-3 w-2/3 animate-pulse rounded-full bg-muted" />
              <div className="h-3 w-full animate-pulse rounded-full bg-muted" />
              <div className="h-3 w-5/6 animate-pulse rounded-full bg-muted" />
            </div>
          )}

          {failed && (
            <div role="alert" className="card-app flex flex-wrap items-center justify-between gap-3 p-4">
              <p className="flex min-w-0 items-center gap-2 text-sm font-medium text-danger">
                <AlertTriangle className="size-4 shrink-0" aria-hidden="true" />
                {failed.reason}
              </p>
              <button
                type="button"
                onClick={() => void request(failed.text, failed.mode)}
                className="btn-outline px-4 py-2 text-sm"
              >
                <RotateCw className="size-4" aria-hidden="true" />
                Retry
              </button>
            </div>
          )}
          <div ref={endRef} />
        </div>
      </div>

      <div className="border-t border-app-border bg-card/85 px-4 py-3 backdrop-blur sm:px-6">
        <div className="mx-auto max-w-3xl">
          {tts.status !== "idle" && (
            <div className="mb-3 flex flex-wrap items-center gap-2 rounded-xl bg-app-violet-soft px-3 py-2">
              <Volume2 className="size-4 text-primary" aria-hidden="true" />
              <span className="mr-auto text-sm font-semibold text-primary">
                {tts.status === "paused" ? "Reading paused" : "Reading aloud"}
              </span>
              {tts.status === "speaking" ? (
                <button type="button" onClick={tts.pause} className="btn-outline px-3 py-1 text-xs">
                  <Pause className="size-3.5" aria-hidden="true" />
                  Pause
                </button>
              ) : (
                <button type="button" onClick={tts.resume} className="btn-outline px-3 py-1 text-xs">
                  <Play className="size-3.5" aria-hidden="true" />
                  Resume
                </button>
              )}
              <button type="button" onClick={tts.stop} className="btn-outline px-3 py-1 text-xs">
                <Square className="size-3.5" aria-hidden="true" />
                Stop
              </button>
            </div>
          )}

          <form onSubmit={onSubmit} className="flex items-center gap-2">
            <input
              value={input}
              onChange={(e) => {
                setInput(e.target.value);
                if (!e.target.value) fromSpeech.current = false;
              }}
              placeholder="Ask about your documents…"
              aria-label="Your question"
              className="input-app min-w-0 flex-1 rounded-full px-5 py-3"
            />
            <button
              type="button"
              onClick={toggleMic}
              disabled={mic.supported === false}
              aria-pressed={mic.listening}
              aria-label={mic.listening ? "Stop listening" : "Speak your question"}
              className={cn(
                "relative grid size-12 shrink-0 place-items-center rounded-full border border-app-border bg-card text-primary transition-colors hover:bg-app-violet-soft disabled:cursor-not-allowed disabled:opacity-50",
                mic.listening && "border-app-violet bg-app-violet-soft",
              )}
            >
              {mic.supported === false ? (
                <MicOff className="size-5" aria-hidden="true" />
              ) : (
                <Mic className="size-5" aria-hidden="true" />
              )}
            </button>
            <button
              type="submit"
              disabled={!input.trim() || loading}
              className="btn-violet h-12 shrink-0 rounded-full px-5 text-sm"
            >
              <Send className="size-4" aria-hidden="true" />
              Send
            </button>
          </form>
          {micNotice && (
            <p role="status" className="mt-2 text-xs font-medium text-muted-foreground">
              {micNotice}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}