/** Ties documents to the logged-in account by putting the user id in front of the domain. */
import { getSession } from "./authService";

const SEP = "__";

export const ownerId = (): string => getSession()?.id ?? "guest";

/** "sql" -> "<user id>__sql" */
export const scopeDomain = (domain: string): string => `${ownerId()}${SEP}${domain}`;

/** "<user id>__sql" -> "sql" */
export const unscopeDomain = (domain: string): string =>
  domain.includes(SEP) ? domain.slice(domain.indexOf(SEP) + SEP.length) : domain;