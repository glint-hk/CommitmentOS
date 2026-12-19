import { AppError } from "@/server/http";

function normalized(name: string) { return name.trim().toLocaleLowerCase(); }

export function verifyRecipientAttribution(source: string, quoteStart: number, quote: string, recipient: string | null, humanConfirmed: boolean): "source_speaker" | "human_confirmed" {
  if (!recipient) throw new AppError(409, "RECIPIENT_REQUIRED", "Recipient must be confirmed before acceptance");
  const lineStart = source.lastIndexOf("\n", quoteStart - 1) + 1;
  const beforeQuote = source.slice(lineStart, quoteStart);
  const firstLine = beforeQuote || quote.split("\n", 1)[0];
  const speaker = /^\s*([^:\n]{1,100}):\s*/.exec(firstLine)?.[1];
  if (speaker) {
    if (normalized(speaker) !== normalized(recipient)) throw new AppError(409, "RECIPIENT_MISMATCH", "Source speaker is not the commitment recipient");
    return "source_speaker";
  }
  if (!humanConfirmed) throw new AppError(409, "RECIPIENT_CONFIRMATION_REQUIRED", "Confirm that the recipient made this acceptance decision");
  return "human_confirmed";
}
