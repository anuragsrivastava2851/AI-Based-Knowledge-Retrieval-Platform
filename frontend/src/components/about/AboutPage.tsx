import {
  ArrowRight,
  BarChart3,
  Brain,
  ChevronDown,
  Database,
  Eraser,
  FileSearch,
  HelpCircle,
  Monitor,
  PenLine,
  Scissors,
  Search,
  Server,
  MessagesSquare,
  Sparkles,
  Upload,
  Waypoints,
  type LucideIcon,
} from "lucide-react";

import { FadeUp, PageIntro, pageWrap } from "@/components/app/parts";
import { cn } from "@/lib/utils";

function Node({ icon: Icon, title, text, tone = "plain" }: { icon: LucideIcon; title: string; text: string; tone?: "plain" | "side" }) {
  return (
    <div className={cn("card-app flex h-full items-center gap-3 px-4 py-3 text-left", tone === "side" && "border-dashed bg-tint-sky/50")}>
      <span className={cn("grid size-9 shrink-0 place-items-center rounded-xl", tone === "side" ? "bg-card text-brand-cyan" : "bg-app-violet-soft text-primary")}>
        <Icon className="size-4.5" aria-hidden="true" />
      </span>
      <span className="min-w-0">
        <span className="block text-sm font-bold">{title}</span>
        <span className="block text-xs text-muted-foreground">{text}</span>
      </span>
    </div>
  );
}

function Down({ label }: { label?: string }) {
  return (
    <div aria-hidden="true" className="flex flex-col items-center py-1 text-muted-foreground">
      <span className="h-5 w-px bg-border" />
      {label && <span className="my-0.5 rounded-full bg-card px-2 text-[0.6875rem] font-semibold">{label}</span>}
      {label && <span className="h-3 w-px bg-border" />}
      <ChevronDown className="-mt-1.5 size-4" />
    </div>
  );
}

const agents: { icon: LucideIcon; name: string; role: string; input: string; output: string }[] = [
  { icon: Brain, name: "Memory Agent", role: "Keeps track of the conversation so follow-up questions make sense.", input: "The new message and earlier turns", output: "A standalone question with the context filled in" },
  { icon: HelpCircle, name: "Clarification Agent", role: "Spots questions that are too vague to answer well.", input: "The standalone question", output: "A follow-up question, or a go-ahead" },
  { icon: Waypoints, name: "Query Understanding Agent", role: "Works out what kind of question it is and splits multi-part ones.", input: "The clear question and chosen domain", output: "Query type and a list of sub-queries" },
  { icon: Search, name: "Retrieval Agent", role: "Finds the passages most likely to hold the answer.", input: "The sub-queries", output: "Ranked passages with scores and citations" },
  { icon: PenLine, name: "Response Generation Agent", role: "Writes the answer only from the passages it was given.", input: "The question and retrieved passages", output: "A cited answer with a confidence level" },
];

const ingestion: { icon: LucideIcon; step: string; text: string }[] = [
  { icon: Upload, step: "Upload", text: "PDF, DOCX, TXT or CSV" },
  { icon: FileSearch, step: "Extract", text: "Pull out the text" },
  { icon: Eraser, step: "Clean", text: "Strip noise and blanks" },
  { icon: Scissors, step: "Chunk", text: "Split into passages" },
  { icon: Sparkles, step: "Embed", text: "Turn into vectors" },
  { icon: Database, step: "Index", text: "Store for search" },
];

const row = "grid w-full gap-3 sm:grid-cols-3";

export function AboutPage() {
  return (
    <div className={pageWrap}>
      <PageIntro title="From question to" word="cited answer" text="Every message passes through a small team of agents. Here is who does what, and how your documents get ready for them." />

      <FadeUp delay={0.05} className="card-app p-5 sm:p-8">
        <h3 className="text-lg font-bold tracking-tight">Architecture</h3>
        <figure className="mx-auto mt-5 flex max-w-3xl flex-col items-center">
          <figcaption className="sr-only">
            The web UI calls the API, which passes each message to the conversation service. The conversation service uses the Memory
            Agent, the Clarification Agent and the Orchestrator. The Orchestrator runs the Query Understanding Agent, the Retrieval
            Agent and the Response Generation Agent, which use the ChromaDB vector store and the LLM. The conversation service also
            logs every query to the analytics store.
          </figcaption>

          <div className="w-full sm:w-64">
            <Node icon={Monitor} title="Web UI" text="Chat, documents, analytics" />
          </div>
          <Down />
          <div className="w-full sm:w-64">
            <Node icon={Server} title="API" text="One endpoint per action" />
          </div>
          <Down />
          <div className="grid w-full items-center gap-3 sm:grid-cols-[1fr_16rem_1fr]">
            <div className="hidden sm:block" />
            <Node icon={MessagesSquare} title="Conversation service" text="Runs each turn of the chat" />
            <div className="flex flex-col items-center gap-2 sm:flex-row">
              <span aria-hidden="true" className="flex items-center text-muted-foreground max-sm:rotate-90">
                <span className="h-px w-6 border-t border-dashed border-muted-foreground/60" />
                <ArrowRight className="-ml-1 size-4" />
              </span>
              <div className="w-full min-w-0 sm:flex-1">
                <Node tone="side" icon={BarChart3} title="Analytics store" text="Logs every query" />
              </div>
            </div>
          </div>
          <Down label="calls" />
          <div className={row}>
            <Node icon={Brain} title="Memory Agent" text="Resolves follow-ups" />
            <Node icon={HelpCircle} title="Clarification Agent" text="Asks when unclear" />
            <Node icon={Waypoints} title="Orchestrator" text="Plans the answer steps" />
          </div>
          <Down label="runs" />
          <div className={row}>
            <Node icon={Waypoints} title="Query Understanding Agent" text="Type and sub-queries" />
            <Node icon={Search} title="Retrieval Agent" text="Finds passages" />
            <Node icon={PenLine} title="Response Generation Agent" text="Writes the cited answer" />
          </div>
          <Down label="use" />
          <div className="grid w-full gap-3 sm:grid-cols-2">
            <Node icon={Database} title="ChromaDB vector store" text="Indexed passages from your documents" />
            <Node icon={Sparkles} title="LLM" text="Understands and writes language" />
          </div>
        </figure>
      </FadeUp>

      <section aria-labelledby="agents-heading" className="space-y-4">
        <h3 id="agents-heading" className="text-lg font-bold tracking-tight">
          The five agents
        </h3>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
          {agents.map((agent, i) => (
            <FadeUp key={agent.name} delay={0.05 * i} className="card-app flex flex-col p-5">
              <span className="grid size-10 place-items-center rounded-xl bg-app-violet-soft text-primary">
                <agent.icon className="size-5" aria-hidden="true" />
              </span>
              <h4 className="mt-3 text-base font-bold">{agent.name}</h4>
              <p className="mt-1 text-sm text-muted-foreground">{agent.role}</p>
              <dl className="mt-4 space-y-2 border-t border-app-border pt-4 text-sm">
                <div>
                  <dt className="text-xs font-bold tracking-wide text-primary uppercase">Input</dt>
                  <dd>{agent.input}</dd>
                </div>
                <div>
                  <dt className="text-xs font-bold tracking-wide text-primary uppercase">Output</dt>
                  <dd>{agent.output}</dd>
                </div>
              </dl>
            </FadeUp>
          ))}
        </div>
      </section>

      <FadeUp delay={0.1} className="card-app p-5 sm:p-8">
        <h3 className="text-lg font-bold tracking-tight">Ingestion flow</h3>
        <p className="text-sm text-muted-foreground">What happens to a file after you upload it.</p>
        <ol className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
          {ingestion.map((item, i) => (
            <li key={item.step} className="relative rounded-2xl border border-app-border bg-app-violet-soft/40 p-4">
              <span className="flex items-center gap-2">
                <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-card text-primary shadow-soft">
                  <item.icon className="size-4" aria-hidden="true" />
                </span>
                <span className="text-xs font-bold text-muted-foreground tabular-nums">{i + 1}</span>
              </span>
              <p className="mt-3 text-sm font-bold">{item.step}</p>
              <p className="text-xs text-muted-foreground">{item.text}</p>
              {i < ingestion.length - 1 && (
                <ArrowRight aria-hidden="true" className="absolute top-1/2 -right-3 z-10 hidden size-4 -translate-y-1/2 rounded-full bg-card text-muted-foreground xl:block" />
              )}
            </li>
          ))}
        </ol>
      </FadeUp>
    </div>
  );
}
