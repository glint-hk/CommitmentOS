export interface MatchCandidate {
  title: string;
  project: string;
  ownerName: string | null;
  recipientName: string | null;
}

export interface MatchCommitment extends MatchCandidate {
  id: string;
}

const stop = new Set(["a", "an", "the", "of", "to", "for", "by", "and"]);

function normalize(value: string): string {
  return value.normalize("NFKC").toLocaleLowerCase("en").trim().replace(/\s+/g, " ");
}

function tokens(value: string): Set<string> {
  return new Set((normalize(value).match(/[\p{L}\p{N}]+/gu) ?? []).filter((item) => !stop.has(item)));
}

function similarity(left: string, right: string): number {
  const a = tokens(left);
  const b = tokens(right);
  if (!a.size || !b.size) return 0;
  const overlap = [...a].filter((item) => b.has(item)).length;
  return overlap / (a.size + b.size - overlap);
}

export function rankMatches(candidate: MatchCandidate, commitments: MatchCommitment[]) {
  return commitments.flatMap((commitment) => {
    if (normalize(candidate.project) !== normalize(commitment.project)) return [];
    if (candidate.ownerName && commitment.ownerName && normalize(candidate.ownerName) !== normalize(commitment.ownerName)) return [];
    if (candidate.recipientName && commitment.recipientName && normalize(candidate.recipientName) !== normalize(commitment.recipientName)) return [];
    const titleSimilarity = similarity(candidate.title, commitment.title);
    if (titleSimilarity < 0.5) return [];
    const ownerMatch = !!candidate.ownerName && !!commitment.ownerName && normalize(candidate.ownerName) === normalize(commitment.ownerName);
    const recipientMatch = !!candidate.recipientName && !!commitment.recipientName && normalize(candidate.recipientName) === normalize(commitment.recipientName);
    const score = Math.round((0.7 * titleSimilarity + (ownerMatch ? 0.2 : 0) + (recipientMatch ? 0.1 : 0)) * 100);
    const reasons = ["Same project", `${Math.round(titleSimilarity * 100)}% title-token overlap`];
    if (ownerMatch) reasons.push("Same owner");
    if (recipientMatch) reasons.push("Same recipient");
    return [{ commitmentId: commitment.id, title: commitment.title, score, reasons }];
  }).sort((a, b) => b.score - a.score).slice(0, 5);
}
