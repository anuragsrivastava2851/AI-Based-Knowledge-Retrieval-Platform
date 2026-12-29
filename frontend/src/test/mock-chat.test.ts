import { describe, expect, it } from "vitest";

import { chat } from "@/lib/api";

const ask = (message: string) =>
  chat({ session_id: null, message, domain: null, input_mode: "text" });

describe("demo chat rules", () => {
  it('asks "Which item do you mean?" when the message contains "how much is it"', async () => {
    const res = await ask("Hmm, How much is it?");
    expect(res.status).toBe("clarification");
    expect(res.clarification_question).toBe("Which item do you mean?");
  });

  it('returns no answer with confidence "none" and a note for "stock options"', async () => {
    const res = await ask("How do stock options vest?");
    expect(res.status).toBe("no_answer");
    expect(res.transparency?.confidence_level).toBe("none");
    expect(res.transparency?.note).toBeTruthy();
  });

  it("answers everything else with sources", async () => {
    const res = await ask("What is the daily meal allowance for domestic travel?");
    expect(res.status).toBe("answered");
    expect(res.answer).toBeTruthy();
    expect(res.transparency?.sources.length).toBeGreaterThanOrEqual(2);
  });

  it("keeps the session id it is given", async () => {
    const res = await chat({ session_id: "abc", message: "hello", domain: "hr", input_mode: "voice" });
    expect(res.session_id).toBe("abc");
  });
});
