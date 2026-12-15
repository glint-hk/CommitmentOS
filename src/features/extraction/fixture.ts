import { demoFixtures, demoProject } from "@/demo/fixtures";
import { AppError } from "@/server/http";
import type { ExtractionProvider, SourceConversation } from "./types";

export class FixtureProvider implements ExtractionProvider {
  name = "fixture";
  model = null;

  async extract(conversation: SourceConversation) {
    const fixture = demoFixtures.find((item) => item.content === conversation.rawContent
      && new Date(item.conversationAt).toISOString() === conversation.conversationAt
      && conversation.project === demoProject && conversation.sourceType === "chat");
    if (!fixture) throw new AppError(422, "NOT_DEMO_FIXTURE", "Demo mode accepts only the supplied synthetic conversations");
    return { events: fixture.events.map((event) => {
      const quoteStart = conversation.displayText.indexOf(event.quote);
      return { ...event, quoteStart, quoteEnd: quoteStart + event.quote.length };
    }) };
  }
}
