import { AppError } from "@/server/http";

export type EventType = "CREATED" | "MATCH_CONFIRMED" | "DEADLINE_PROPOSED" | "DEADLINE_ACCEPTED" | "COMPLETION_REPORTED" | "COMPLETION_ACCEPTED";
export type Status = "active" | "in_progress" | "reported_complete" | "closed" | "cancelled" | "rejected";

export interface CommitmentState {
  title: string;
  project: string;
  ownerName: string | null;
  recipientName: string | null;
  originalDueDate: string | null;
  currentDueDate: string | null;
  proposedDueDate: string | null;
  status: Status;
}

export interface EventInput {
  type: EventType;
  title: string;
  project: string;
  ownerName: string | null;
  recipientName: string | null;
  dueDate: string | null;
}

function invalid(message: string): never { throw new AppError(409, "INVALID_TRANSITION", message); }

export function transition(previous: CommitmentState | null, event: EventInput): CommitmentState {
  if (event.type === "CREATED") {
    if (previous) invalid("Commitment already exists");
    if (!event.ownerName || !event.recipientName) invalid("Owner and recipient must be confirmed");
    return {
      title: event.title, project: event.project, ownerName: event.ownerName, recipientName: event.recipientName,
      originalDueDate: event.dueDate, currentDueDate: event.dueDate, proposedDueDate: null, status: "active",
    };
  }
  if (!previous) invalid("Create a commitment before applying updates");
  if (event.type === "MATCH_CONFIRMED") return { ...previous };
  if (event.type === "DEADLINE_PROPOSED") {
    if (!(["active", "in_progress"] as Status[]).includes(previous.status) || previous.proposedDueDate) invalid("A deadline proposal is already pending or the commitment is inactive");
    if (!event.dueDate || event.dueDate === previous.currentDueDate) invalid("A proposed deadline must differ from the accepted date");
    return { ...previous, proposedDueDate: event.dueDate };
  }
  if (event.type === "DEADLINE_ACCEPTED") {
    if (!(["active", "in_progress", "reported_complete"] as Status[]).includes(previous.status)) invalid("A closed commitment cannot accept a deadline revision");
    if (!previous.proposedDueDate || event.dueDate !== previous.proposedDueDate) invalid("No matching deadline proposal is pending");
    return { ...previous, currentDueDate: previous.proposedDueDate, proposedDueDate: null };
  }
  if (event.type === "COMPLETION_REPORTED") {
    if (!(["active", "in_progress"] as Status[]).includes(previous.status)) invalid("Completion cannot be reported from this state");
    return { ...previous, status: "reported_complete" };
  }
  if (event.type === "COMPLETION_ACCEPTED") {
    if (previous.status !== "reported_complete") invalid("Completion must be reported before closure");
    return { ...previous, proposedDueDate: null, status: "closed" };
  }
  return invalid("Unsupported event");
}

export function replay(inputs: EventInput[]): CommitmentState {
  let state: CommitmentState | null = null;
  for (const input of inputs) state = transition(state, input);
  if (!state) invalid("No commitment events to replay");
  return state;
}
