import { container, Reveal, SectionHeading } from "./shared";

const gaps = [
  {
    topic: "Parental leave for contractors",
    count: 14,
    tip: "Add the contractor policy to HR",
  },
  {
    topic: "Async context managers",
    count: 9,
    tip: "Upload an asyncio guide to Python",
  },
  {
    topic: "Q3 travel reimbursement limits",
    count: 6,
    tip: "Update the expense policy in Finance",
  },
];

const barData = [
  { label: "HR", height: 96 },
  { label: "Python", height: 78 },
  { label: "Finance", height: 62 },
  { label: "Other", height: 40 },
];

export function AnalyticsPreview() {
  return (
    <section id="analytics" className={`${container} py-20 sm:py-28`}>
      <SectionHeading
        eyebrow="Analytics"
        title="Know what your documents"
        accent="can’t answer yet"
        text="A preview of the dashboard, shown here with sample data."
      />
      <Reveal className="mt-14">
        <div className="card-soft bg-card p-5 sm:p-8">
          <div className="grid gap-5 lg:grid-cols-2">
            <figure className="rounded-2xl border bg-tint-lavender/30 p-5">
              <figcaption className="text-sm font-bold">Questions per day</figcaption>
              <svg
                viewBox="0 0 320 140"
                className="mt-4 w-full"
                role="img"
                aria-label="Line chart: questions per day rising over two weeks"
              >
                <defs>
                  <linearGradient id="ka-line" x1="0" x2="1" y1="0" y2="0">
                    <stop offset="0" style={{ stopColor: "var(--brand-indigo)" }} />
                    <stop offset="1" style={{ stopColor: "var(--brand-indigo)" }} />
                  </linearGradient>
                  <linearGradient id="ka-area" x1="0" x2="0" y1="0" y2="1">
                    <stop offset="0" style={{ stopColor: "var(--brand-violet)", stopOpacity: 0.25 }} />
                    <stop offset="1" style={{ stopColor: "var(--brand-violet)", stopOpacity: 0 }} />
                  </linearGradient>
                </defs>
                <g className="stroke-border" strokeWidth="1">
                  <line x1="0" y1="30" x2="320" y2="30" />
                  <line x1="0" y1="70" x2="320" y2="70" />
                  <line x1="0" y1="110" x2="320" y2="110" />
                </g>
                <path
                  d="M0 112 L40 98 L80 104 L120 78 L160 84 L200 56 L240 62 L280 36 L320 24 L320 140 L0 140 Z"
                  fill="url(#ka-area)"
                />
                <path
                  d="M0 112 L40 98 L80 104 L120 78 L160 84 L200 56 L240 62 L280 36 L320 24"
                  fill="none"
                  stroke="url(#ka-line)"
                  strokeWidth="3.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <circle cx="320" cy="24" r="5" className="fill-brand-indigo" />
              </svg>
            </figure>

            <figure className="rounded-2xl border bg-tint-sky/30 p-5">
              <figcaption className="text-sm font-bold">High-confidence answers by domain</figcaption>
              <svg
                viewBox="0 0 320 140"
                className="mt-4 w-full"
                role="img"
                aria-label="Bar chart: high-confidence answers for HR, Python, Finance and other"
              >
                <defs>
                  <linearGradient id="ka-bar" x1="0" x2="0" y1="0" y2="1">
                    <stop offset="0" style={{ stopColor: "var(--brand-violet)" }} />
                    <stop offset="1" style={{ stopColor: "var(--brand-cyan)" }} />
                  </linearGradient>
                </defs>
                <line x1="0" y1="116" x2="320" y2="116" className="stroke-border" strokeWidth="1" />
                {barData.map((b, i) => (
                  <g key={b.label}>
                    <rect
                      x={24 + i * 76}
                      y={116 - b.height}
                      width="44"
                      height={b.height}
                      rx="8"
                      fill="url(#ka-bar)"
                    />
                    <text
                      x={46 + i * 76}
                      y="134"
                      textAnchor="middle"
                      className="fill-muted-foreground text-[11px] font-semibold"
                    >
                      {b.label}
                    </text>
                  </g>
                ))}
              </svg>
            </figure>
          </div>

          <div className="mt-5 overflow-x-auto rounded-2xl border">
            <table className="w-full min-w-[34rem] text-left text-sm">
              <caption className="border-b bg-tint-peach/30 px-5 py-3 text-left text-sm font-bold">
                Knowledge gaps
              </caption>
              <thead className="text-xs tracking-wide text-muted-foreground uppercase">
                <tr className="border-b">
                  <th scope="col" className="px-5 py-3 font-semibold">
                    Topic
                  </th>
                  <th scope="col" className="px-5 py-3 font-semibold">
                    Unanswered
                  </th>
                  <th scope="col" className="px-5 py-3 font-semibold">
                    Recommendation
                  </th>
                </tr>
              </thead>
              <tbody>
                {gaps.map((g) => (
                  <tr key={g.topic} className="border-b last:border-b-0">
                    <td className="px-5 py-3.5 font-semibold">{g.topic}</td>
                    <td className="px-5 py-3.5 tabular-nums">{g.count} questions</td>
                    <td className="px-5 py-3.5">
                      <span className="inline-flex rounded-full bg-tint-mint px-3 py-1 text-xs font-semibold text-success">
                        {g.tip}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </Reveal>
    </section>
  );
}
