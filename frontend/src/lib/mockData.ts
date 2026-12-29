/** Sample data used while the real backend is not connected. */
import type {
  ChatRequest,
  ChatResponse,
  ConfidenceLevel,
  ConfidencePoint,
  DashboardResponse,
  DocumentItem,
  EvaluationResponse,
  KnowledgeGap,
  Source,
  UnansweredQuery,
} from "./types";

export const mockDomains = ["hr", "python", "finance"];

export const mockDocuments: DocumentItem[] = [
  { document_id: "doc-001", filename: "employee-handbook.pdf", file_type: "pdf", domain: "hr", num_chunks: 86, uploaded_at: "2026-11-02T09:14:00Z" },
  { document_id: "doc-002", filename: "leave-policy.docx", file_type: "docx", domain: "hr", num_chunks: 24, uploaded_at: "2026-11-02T09:20:00Z" },
  { document_id: "doc-003", filename: "onboarding-checklist.txt", file_type: "txt", domain: "hr", num_chunks: 9, uploaded_at: "2026-11-10T13:02:00Z" },
  { document_id: "doc-004", filename: "python-style-guide.pdf", file_type: "pdf", domain: "python", num_chunks: 52, uploaded_at: "2026-11-05T11:41:00Z" },
  { document_id: "doc-005", filename: "data-pipeline-notes.txt", file_type: "txt", domain: "python", num_chunks: 31, uploaded_at: "2026-11-18T16:27:00Z" },
  { document_id: "doc-006", filename: "travel-policy.pdf", file_type: "pdf", domain: "finance", num_chunks: 40, uploaded_at: "2026-11-07T08:55:00Z" },
  { document_id: "doc-007", filename: "expense-claims.docx", file_type: "docx", domain: "finance", num_chunks: 18, uploaded_at: "2026-11-07T09:03:00Z" },
  { document_id: "doc-008", filename: "budget-calendar.csv", file_type: "csv", domain: "finance", num_chunks: 12, uploaded_at: "2026-12-01T10:30:00Z" },
];

interface MockAnswer {
  keywords: string[];
  query_type: string;
  resolved: string;
  sub_queries: string[];
  answer: string;
  sources: Source[];
}

const src = (
  chunk_id: string,
  doc_name: string,
  page: number | null,
  score: number,
  used_in_answer: boolean,
  domain: string,
  section: string,
  text: string,
): Source => ({
  chunk_id,
  doc_name,
  page,
  score,
  text,
  citation: page === null ? doc_name : `${doc_name}, p. ${page}`,
  used_in_answer,
  metadata: { domain, section },
});

const answers: MockAnswer[] = [
  {
    keywords: ["meal", "allowance", "per diem"],
    query_type: "factual",
    resolved: "What is the daily meal allowance for domestic travel?",
    sub_queries: ["daily meal allowance domestic travel"],
    answer:
      "The daily meal allowance for domestic travel is ₹1,200 per day. It covers breakfast, lunch and dinner, and you do not need receipts for meals within this limit. On days when the hotel rate includes breakfast, the allowance drops to ₹950.",
    sources: [
      src("travel-policy-p4-c2", "travel-policy.pdf", 4, 0.92, true, "finance", "3.1 Meals", "Employees travelling within the country are entitled to a daily meal allowance of ₹1,200. The allowance covers breakfast, lunch and dinner. Receipts are not required for meals within this limit."),
      src("travel-policy-p4-c3", "travel-policy.pdf", 4, 0.81, true, "finance", "3.1 Meals", "Where the hotel rate includes breakfast, the daily meal allowance is reduced to ₹950 for that day."),
      src("expense-claims-p2-c1", "expense-claims.docx", 2, 0.52, false, "finance", "Claim categories", "Meal expenses above the daily allowance must be claimed separately with itemised receipts and manager approval."),
    ],
  },
  {
    keywords: ["expense", "claim", "reimburse"],
    query_type: "procedural",
    resolved: "How do I submit an expense claim, and by when?",
    sub_queries: ["steps to submit an expense claim", "deadline for submitting expense claims"],
    answer:
      "Submit your claim in the expense portal: choose New claim, add each item with its receipt, and send it to your manager for approval. Claims must be submitted within 30 days of the expense. Approved claims are paid with the next monthly payroll.",
    sources: [
      src("expense-claims-p1-c1", "expense-claims.docx", 1, 0.88, true, "finance", "How to claim", "To submit a claim, open the expense portal and select New claim. Add each expense as a separate item and attach a receipt. Submit the claim to your line manager for approval."),
      src("expense-claims-p1-c3", "expense-claims.docx", 1, 0.76, true, "finance", "Deadlines", "Claims must be submitted within 30 days of the date of the expense. Approved claims are reimbursed with the next monthly payroll run."),
      src("budget-calendar-r14", "budget-calendar.csv", null, 0.45, false, "finance", "Row 14", "Month-end close: expense approvals due by the 25th; payroll cut-off on the 27th."),
    ],
  },
  {
    keywords: ["leave", "vacation", "holiday", "time off"],
    query_type: "factual",
    resolved: "How many days of paid leave do employees get per year?",
    sub_queries: ["paid annual leave entitlement"],
    answer:
      "Full-time employees get 18 days of paid annual leave per calendar year. Leave accrues at 1.5 days per month from the first day of employment, and up to five unused days carry over.",
    sources: [
      src("employee-handbook-p12-c1", "employee-handbook.pdf", 12, 0.9, true, "hr", "4.2 Leave", "Full-time employees are entitled to 18 days of paid annual leave per calendar year. Public holidays are counted separately."),
      src("leave-policy-p3-c2", "leave-policy.docx", 3, 0.84, true, "hr", "Accrual", "Leave accrues at 1.5 days per month, starting on the first day of employment. Unused days carry over up to a limit of five."),
      src("onboarding-checklist-c4", "onboarding-checklist.txt", null, 0.45, false, "hr", "Week one", "Ask your manager to walk you through the leave calendar and team holiday rota."),
    ],
  },
  {
    keywords: ["notice period", "resign"],
    query_type: "factual",
    resolved: "What is the notice period for full-time staff?",
    sub_queries: ["notice period full-time employees"],
    answer:
      "The notice period for full-time staff is 60 days after probation. During the six-month probation it is 15 days.",
    sources: [
      src("employee-handbook-p31-c2", "employee-handbook.pdf", 31, 0.87, true, "hr", "9.1 Leaving", "After probation, either party may end employment by giving 60 days of written notice."),
      src("employee-handbook-p8-c1", "employee-handbook.pdf", 8, 0.71, true, "hr", "2.3 Probation", "New employees serve a six-month probation. During probation the notice period is 15 days."),
    ],
  },
  {
    keywords: ["generator", "csv", "python"],
    query_type: "comparative",
    resolved: "When should I use a generator instead of a list in Python?",
    sub_queries: ["generator vs list memory use", "when to use generators"],
    answer:
      "Use a generator when you only need to loop over the values once or the data is too large to hold in memory, such as reading a large CSV row by row. Use a list when you need to index, sort or reuse the values.",
    sources: [
      src("python-style-guide-p18-c2", "python-style-guide.pdf", 18, 0.86, true, "python", "Iteration", "Prefer generator expressions when the result is consumed once. They produce items on demand and avoid building the full sequence in memory."),
      src("data-pipeline-notes-c7", "data-pipeline-notes.txt", null, 0.74, true, "python", "Large files", "For large CSV files, iterate over csv.reader rows instead of loading them into a list. Lists are fine when rows must be sorted or accessed by index."),
      src("python-style-guide-p19-c1", "python-style-guide.pdf", 19, 0.48, false, "python", "Comprehensions", "List comprehensions should stay on one line where possible and avoid nested loops deeper than two levels."),
    ],
  },
];

const fallback: MockAnswer = {
  keywords: [],
  query_type: "factual",
  resolved: "",
  sub_queries: [],
  answer:
    "This is a sample reply. In demo mode, answers come from built-in sample data rather than your own files. Once your documents are connected, the reply here will be written from the passages listed below.",
  sources: [
    src("employee-handbook-p2-c1", "employee-handbook.pdf", 2, 0.62, true, "hr", "1.1 About this handbook", "This handbook sets out the policies that apply to all employees. Where a policy is unclear, ask your manager or the people team."),
    src("onboarding-checklist-c1", "onboarding-checklist.txt", null, 0.47, false, "hr", "Day one", "Read the employee handbook and confirm you have access to the shared drive."),
  ],
};

function levelFor(score: number): ConfidenceLevel {
  if (score >= 0.75) return "high";
  if (score >= 0.5) return "medium";
  return "low";
}

/** Mock chat rules: "how much is it" asks for clarification, "stock options" has no answer, anything else is answered. */
export function mockChat(body: ChatRequest): ChatResponse {
  const session_id = body.session_id ?? `demo-${Date.now().toString(36)}`;
  const text = body.message.toLowerCase();
  const latency_ms = 380 + (body.message.length % 40) * 11;

  if (text.includes("how much is it")) {
    return {
      session_id,
      status: "clarification",
      answer: null,
      clarification_question: "Which item do you mean?",
      transparency: {
        query_type: "ambiguous",
        resolved_query: body.message,
        sub_queries: [],
        confidence_score: 0,
        confidence_level: "none",
        sources: [],
        note: null,
        latency_ms,
      },
    };
  }

  if (text.includes("stock options")) {
    return {
      session_id,
      status: "no_answer",
      answer: "I couldn't find an answer to this in your documents.",
      clarification_question: null,
      transparency: {
        query_type: "factual",
        resolved_query: body.message,
        sub_queries: [],
        confidence_score: 0.18,
        confidence_level: "none",
        sources: [],
        note: "No passage about stock options was found in the uploaded documents. Uploading the equity compensation policy would let this question be answered.",
        latency_ms,
      },
    };
  }

  const match = answers.find((a) => a.keywords.some((k) => text.includes(k))) ?? fallback;
  const top = Math.max(...match.sources.map((s) => s.score));
  return {
    session_id,
    status: "answered",
    answer: match.answer,
    clarification_question: null,
    transparency: {
      query_type: match.query_type,
      resolved_query: match.resolved || body.message,
      sub_queries: match.sub_queries,
      confidence_score: top,
      confidence_level: levelFor(top),
      sources: match.sources,
      note: null,
      latency_ms,
    },
  };
}

const trend: ConfidencePoint[] = Array.from({ length: 30 }, (_, i) => {
  const day = new Date(Date.UTC(2026, 10, 15 + i));
  const queries = 18 + ((i * 7) % 13) + Math.round(i / 3);
  const no_answer = Math.max(1, Math.round(queries * (0.13 - i * 0.002)));
  const clarification = Math.max(1, Math.round(queries * (0.08 - i * 0.001)));
  return {
    date: day.toISOString().slice(0, 10),
    avg_confidence: Number((0.62 + i * 0.006 + Math.sin(i / 2.3) * 0.045).toFixed(2)),
    queries,
    answered: queries - no_answer - clarification,
    no_answer,
    clarification,
    low_confidence: Math.max(1, Math.round(queries * (0.16 - i * 0.003))),
    avg_latency_ms: Math.round(690 - i * 4 + Math.cos(i / 1.7) * 28),
  };
});

export const mockGaps: KnowledgeGap[] = [
  { topic: "Stock options and equity", occurrences: 14, avg_confidence: 0.17, domains: ["finance", "hr"], documents: ["expense-claims.docx"], recommendation: "Upload the equity compensation policy to the finance domain." },
  { topic: "Parental leave for contractors", occurrences: 9, avg_confidence: 0.24, domains: ["hr"], documents: ["leave-policy.docx", "employee-handbook.pdf"], recommendation: "Add the contractor policy, or a section on contractor leave, to the HR domain." },
  { topic: "Async context managers", occurrences: 6, avg_confidence: 0.27, domains: ["python"], documents: ["python-style-guide.pdf"], recommendation: "Upload an asyncio guide to the Python domain." },
];

export const mockUnanswered: UnansweredQuery[] = [
  { query_id: "q-9041", query: "How do stock options vest?", domain: "finance", query_type: "factual", status: "no_answer", confidence_score: 0.18, asked_at: "2026-12-12T10:42:00Z" },
  { query_id: "q-9037", query: "Do contractors get parental leave?", domain: "hr", query_type: "factual", status: "no_answer", confidence_score: 0.22, asked_at: "2026-12-11T15:08:00Z" },
  { query_id: "q-9020", query: "How do I write an async context manager?", domain: "python", query_type: "procedural", status: "no_answer", confidence_score: 0.27, asked_at: "2026-12-10T09:30:00Z" },
  { query_id: "q-9012", query: "What is the exercise price for my options?", domain: "finance", query_type: "factual", status: "no_answer", confidence_score: 0.15, asked_at: "2026-12-09T17:21:00Z" },
  { query_id: "q-8998", query: "Can I carry over leave if I change teams?", domain: "hr", query_type: "comparative", status: "no_answer", confidence_score: 0.31, asked_at: "2026-12-08T12:14:00Z" },
];

export const mockDashboard: DashboardResponse = {
  summary: {
    total_queries: 842,
    answered: 716,
    no_answer: 71,
    clarification: 55,
    low_confidence: 96,
    avg_confidence: 0.74,
    avg_latency_ms: 612,
    by_domain: { hr: 364, finance: 291, python: 187 },
    by_query_type: { factual: 438, procedural: 221, comparative: 96, ambiguous: 55, multi_part: 32 },
  },
  themes: [
    { theme: "Leave and time off", count: 188 },
    { theme: "Travel and expenses", count: 164 },
    { theme: "Onboarding", count: 97 },
    { theme: "Python data handling", count: 92 },
    { theme: "Budgets and deadlines", count: 61 },
  ],
  frequent_questions: [
    { question: "How many days of paid leave do I get?", count: 64, domain: "hr", avg_confidence: 0.9 },
    { question: "What is the daily meal allowance for domestic travel?", count: 51, domain: "finance", avg_confidence: 0.92 },
    { question: "How do I submit an expense claim?", count: 47, domain: "finance", avg_confidence: 0.88 },
    { question: "What is the notice period for full-time staff?", count: 33, domain: "hr", avg_confidence: 0.87 },
    { question: "When should I use a generator instead of a list?", count: 28, domain: "python", avg_confidence: 0.86 },
    { question: "When are quarterly budget reports due?", count: 22, domain: "finance", avg_confidence: 0.69 },
  ],
  knowledge_gaps: mockGaps,
  confidence_trend: trend,
};

export const mockEvaluation: EvaluationResponse = {
  run: {
    dataset: "Golden question set",
    questions: 120,
    evaluated_at: "2026-12-14T08:30:00Z",
    before_label: "Baseline",
    after_label: "Current",
  },
  metrics: [
    { key: "faithfulness", name: "Faithfulness", description: "Answers stick to the retrieved passages", score: 0.93, previous: 0.86 },
    { key: "answer_relevance", name: "Answer relevance", description: "Answers address the question asked", score: 0.89, previous: 0.84 },
    { key: "context_precision", name: "Context precision", description: "Retrieved passages are on topic", score: 0.81, previous: 0.72 },
    { key: "context_recall", name: "Context recall", description: "The needed passages were found", score: 0.77, previous: 0.79 },
  ],
  comparisons: [
    { name: "Correct answers", before: 0.78, after: 0.87, unit: "percent", higher_is_better: true },
    { name: "Correct citations", before: 0.81, after: 0.92, unit: "percent", higher_is_better: true },
    { name: "Unsupported claims", before: 0.09, after: 0.04, unit: "percent", higher_is_better: false },
    { name: "Wrongly refused", before: 0.06, after: 0.07, unit: "percent", higher_is_better: false },
    { name: "Average latency", before: 740, after: 612, unit: "ms", higher_is_better: false },
    { name: "Passages per answer", before: 5, after: 4, unit: "count", higher_is_better: false },
  ],
  by_domain: [
    { domain: "hr", before: 0.82, after: 0.91 },
    { domain: "finance", before: 0.77, after: 0.88 },
    { domain: "python", before: 0.74, after: 0.81 },
  ],
};
