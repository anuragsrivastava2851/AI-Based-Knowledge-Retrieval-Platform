import { describe, expect, it } from "vitest";

import { isAcceptedFile } from "@/lib/documents";

describe("document upload file types", () => {
  it("accepts PDF, DOCX, TXT and CSV, in any letter case", () => {
    for (const name of ["a.pdf", "b.DOCX", "notes.txt", "data.csv"]) expect(isAcceptedFile(name)).toBe(true);
  });

  it("rejects other file types", () => {
    for (const name of ["photo.png", "sheet.xlsx", "old.doc", "noextension"]) expect(isAcceptedFile(name)).toBe(false);
  });
});
