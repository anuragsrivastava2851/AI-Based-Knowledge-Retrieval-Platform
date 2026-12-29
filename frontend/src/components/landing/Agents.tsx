import {
  BrainCircuit,
  FileSearch,
  HelpCircle,
  History,
  PenLine,
  type LucideIcon,
} from "lucide-react";
import { container, Reveal, SectionHeading } from "./shared";

type Agent = { icon: LucideIcon; name: string; role: string; input: string; output: string };

const agents: Agent[] = [
  {
    icon: BrainCircuit,
    name: "Query Understanding",
    role: "Works out what you are really asking.",
    input: "Your raw question",
    output: "A clear search query",
  },
  {
    icon: FileSearch,
    name: "Retrieval",
    role: "Finds the passages that matter.",
    input: "The search query",
    output: "Ranked source chunks",
  },
  {
    icon: PenLine,
    name: "Response Generation",
    role: "Writes the answer from evidence only.",
    input: "Question and chunks",
    output: "A cited answer",
  },
  {
    icon: HelpCircle,
    name: "Clarification",
    role: "Asks before guessing.",
    input: "A vague question",
    output: "A short follow-up",
  },
  {
    icon: History,
    name: "Conversation Memory",
    role: "Keeps the thread of the chat.",
    input: "Earlier messages",
    output: "Context for follow-ups",
  },
];

const tiles = ["tile", "tile tile-sky", "tile tile-mint", "tile tile-peach", "tile"];

export function Agents() {
  return (
    <section id="agents" className={`${container} py-20 sm:py-28`}>
      <SectionHeading
        eyebrow="Meet the agents"
        title="Five specialists,"
        accent="one answer"
        text="Each agent has a single job. Here is what goes in and what comes out."
      />
      <div className="mt-14 grid gap-6 sm:grid-cols-2 lg:grid-cols-5">
        {agents.map((agent, i) => (
          <Reveal key={agent.name} index={i} className="h-full">
            <article className="card-soft flex h-full flex-col bg-card p-5">
              <span className={tiles[i % tiles.length]}>
                <agent.icon className="size-5" aria-hidden="true" />
              </span>
              <h3 className="mt-4 text-base font-bold">{agent.name}</h3>
              <p className="mt-1 text-sm text-muted-foreground">{agent.role}</p>
              <dl className="mt-auto space-y-2 pt-4 text-sm">
                <div className="border-t pt-3">
                  <dt className="text-xs font-bold tracking-wide text-primary uppercase">Input</dt>
                  <dd>{agent.input}</dd>
                </div>
                <div>
                  <dt className="text-xs font-bold tracking-wide text-primary uppercase">Output</dt>
                  <dd>{agent.output}</dd>
                </div>
              </dl>
            </article>
          </Reveal>
        ))}
      </div>
    </section>
  );
}
