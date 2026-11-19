"""Multi-agent query resolution: 5 agents + an orchestrator."""
import json
import re
from collections import defaultdict

from llm import generate
from vectorstore import search

NOT_FOUND_THRESHOLD = 0.30   # below this similarity = "not in knowledge base"
CONFIDENCE_SCALE = 0.70      # similarity at/above this = 100% confidence


class ConversationMemoryAgent:
    """Remembers recent turns per session."""

    def __init__(self):
        self.sessions = defaultdict(list)

    def add(self, sid, role, text):
        self.sessions[sid].append({"role": role, "text": text})

    def formatted(self, sid):
        recent = self.sessions[sid][-6:]
        return "\n".join(f"{m['role']}: {m['text']}" for m in recent) or "(none)"


class QueryUnderstandingAgent:
    """Rewrites the question to be standalone; detects vague questions."""

    def run(self, message, history):
        prompt = f"""You prepare questions for a document search system.

Conversation so far:
{history}

New user message: {message}

Return ONLY valid JSON with these keys:
"standalone_query": the message rewritten so it makes sense without the conversation,
"needs_clarification": true ONLY if the message is too vague to search,
"clarification_question": a short question to ask the user, or "".
"""
        raw = generate(prompt)
        try:
            data = json.loads(re.search(r"\{.*\}", raw, re.S).group())
        except Exception:
            data = {}
        return {
            "standalone_query": data.get("standalone_query") or message,
            "needs_clarification": bool(data.get("needs_clarification", False)),
            "clarification_question": data.get("clarification_question", ""),
        }


class ClarificationAgent:
    def run(self, understanding):
        return (understanding["clarification_question"]
                or "Could you give me more details about what you want to know?")


class RetrievalAgent:
    def run(self, query, k=5):
        return search(query, k=k)


class ResponseGenerationAgent:
    def run(self, question, chunks):
        context = "\n\n".join(
            f"[{i+1}] (source: {c['filename']}, page {c['page']})\n{c['text']}"
            for i, c in enumerate(chunks)
        )
        prompt = f"""Answer the question using ONLY the context below.
Cite sources inline like [1], [2]. Use markdown.
If the context does not contain the answer, reply with exactly: NOT_FOUND

Context:
{context}

Question: {question}
"""
        return generate(prompt)


class Orchestrator:
    """The manager: decides which agent runs and in what order."""

    def __init__(self):
        self.memory = ConversationMemoryAgent()
        self.understanding = QueryUnderstandingAgent()
        self.clarifier = ClarificationAgent()
        self.retriever = RetrievalAgent()
        self.responder = ResponseGenerationAgent()

    def handle(self, session_id, message):
        history = self.memory.formatted(session_id)
        u = self.understanding.run(message, history)

        # Vague question -> ask for clarification
        if u["needs_clarification"]:
            q = self.clarifier.run(u)
            self.memory.add(session_id, "user", message)
            self.memory.add(session_id, "assistant", q)
            return {
                "answer": "", "confidence": 0.0, "needs_clarification": True,
                "clarification_question": q, "answer_found": False,
                "citations": [], "retrieved_chunks": [],
            }

        # Retrieve
        chunks = self.retriever.run(u["standalone_query"])
        top = chunks[0]["score"] if chunks else 0.0
        confidence = round(max(0.0, min(1.0, top / CONFIDENCE_SCALE)), 3)

        # Generate
        answer_found = bool(chunks) and top >= NOT_FOUND_THRESHOLD
        answer = ""
        if answer_found:
            answer = self.responder.run(u["standalone_query"], chunks)
            if "NOT_FOUND" in answer:
                answer_found = False
        if not answer_found:
            answer = "I couldn't find this information in the knowledge base."

        self.memory.add(session_id, "user", message)
        self.memory.add(session_id, "assistant", answer)

        citations = [{
            "doc_id": c["doc_id"], "filename": c["filename"], "page": c["page"],
            "chunk_id": c["chunk_id"], "snippet": c["text"][:300],
            "score": c["score"],
        } for c in chunks[:3]] if answer_found else []

        return {
            "answer": answer,
            "confidence": confidence,
            "needs_clarification": False,
            "clarification_question": "",
            "answer_found": answer_found,
            "citations": citations,
            "retrieved_chunks": [{
                "chunk_id": c["chunk_id"], "filename": c["filename"],
                "text": c["text"], "score": c["score"],
            } for c in chunks],
        }


orchestrator = Orchestrator()
