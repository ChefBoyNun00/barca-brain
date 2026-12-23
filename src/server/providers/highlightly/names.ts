// Highlightly shortens names ("J. Koundé", "Fermín") in lineups, and writes them in full
// ("Jules Olivier Koundé") in player numbers. These put both back to the name fans know.

/** Players the feed gives one name only, which no rule can match safely. */
const ONE_NAME_PLAYERS: Readonly<Record<string, string>> = { Fermín: "Fermín López" };

const words = (name: string): string[] =>
  name
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .split(/[^\p{L}]+/u)
    .filter(Boolean);

export type SourceName = { name: string; fullName?: string | null };

/** "X. Espart" and "Xavi Espart", "F. de Jong" and "Frenkie de Jong": same first letter, same surname. */
function matchesInitial(short: string[], candidate: string[]): boolean {
  return (
    short.length >= 2 &&
    candidate.length === short.length &&
    short[0]?.length === 1 &&
    candidate[0]?.[0] === short[0] &&
    candidate.slice(1).join(" ") === short.slice(1).join(" ")
  );
}

export function isSamePerson(source: SourceName, candidate: string): boolean {
  const wanted = words(candidate);
  if (wanted.length === 0) return false;
  const short = words(source.name);
  const known = new Set([...short, ...words(source.fullName ?? "")]);
  return wanted.every((word) => known.has(word)) || matchesInitial(short, wanted);
}

/** The first of `known` that is this player, or the source's own name when none is. */
export function knownName(source: SourceName, known: readonly string[]): string {
  const exact =
    ONE_NAME_PLAYERS[source.name] ??
    known.find((name) => words(name).join(" ") === words(source.name).join(" "));
  return exact ?? known.find((name) => isSamePerson(source, name)) ?? source.name;
}
