export const demoProject = "Synthetic consulting engagement";

export const demoFixtures = [
  {
    title: "Pricing commitment",
    conversationAt: "2026-12-10T10:00:00+05:30",
    content: "Consultant: I will share the final pricing analysis by Friday.\nClient: That works for me.",
    events: [{ kind: "new_commitment", title: "Final pricing analysis", owner: "Consultant", recipient: "Client", dueDate: "2026-12-11", quote: "Consultant: I will share the final pricing analysis by Friday.\nClient: That works for me." }],
  },
  {
    title: "Deadline request",
    conversationAt: "2026-12-11T11:00:00+05:30",
    content: "Consultant: I need until Monday to finish the pricing analysis.",
    events: [{ kind: "revision_proposed", title: "Final pricing analysis", owner: "Consultant", recipient: "Client", dueDate: "2026-12-14", quote: "I need until Monday to finish the pricing analysis." }],
  },
  {
    title: "Client reply and scope request",
    conversationAt: "2026-12-12T09:00:00+05:30",
    content: "Client: Monday is fine. Please include the competitor pricing comparison as well.",
    events: [
      { kind: "revision_accepted", title: "Final pricing analysis", owner: "Consultant", recipient: "Client", dueDate: "2026-12-14", quote: "Monday is fine." },
      { kind: "scope_requested", title: "Competitor pricing comparison", owner: null, recipient: null, dueDate: null, quote: "Please include the competitor pricing comparison as well." },
    ],
  },
  {
    title: "Analysis delivered",
    conversationAt: "2026-12-14T16:00:00+05:30",
    content: "Consultant: Please find attached the completed pricing analysis, including the competitor comparison.",
    events: [{ kind: "reported_complete", title: "Final pricing analysis", owner: "Consultant", recipient: "Client", dueDate: null, quote: "Please find attached the completed pricing analysis, including the competitor comparison." }],
  },
  {
    title: "Client acceptance",
    conversationAt: "2026-12-15T10:00:00+05:30",
    content: "Client: Received and reviewed. Everything looks good.",
    events: [{ kind: "completion_accepted", title: "Final pricing analysis", owner: "Consultant", recipient: "Client", dueDate: null, quote: "Received and reviewed. Everything looks good." }],
  },
] as const;

export function demoMetadata(index: number) {
  const fixture = demoFixtures[index];
  return {
    sourceType: "chat" as const,
    title: fixture.title,
    project: demoProject,
    participants: ["Consultant", "Client"],
    conversationAt: fixture.conversationAt,
    timezone: "Asia/Kolkata",
  };
}
