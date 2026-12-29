/** File types the documents page accepts for upload. */
export const ACCEPTED_TYPES = ["pdf", "docx", "txt", "csv"] as const;

export function fileExtension(name: string): string {
  const dot = name.lastIndexOf(".");
  return dot > 0 ? name.slice(dot + 1).toLowerCase() : "";
}

export function isAcceptedFile(name: string): boolean {
  return (ACCEPTED_TYPES as readonly string[]).includes(fileExtension(name));
}
