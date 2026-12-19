import { createHash, timingSafeEqual } from "node:crypto";
import { AppError } from "./http";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function authorizePrivate(request: Request): string {
  const token = process.env.WORKSPACE_TOKEN;
  const workspaceId = process.env.WORKSPACE_ID;
  if (!token || token.length < 32 || !workspaceId || !UUID.test(workspaceId) || !(process.env.APP_DATABASE_URL ?? process.env.DATABASE_URL)) {
    throw new AppError(503, "NOT_CONFIGURED", "Private workspace is not configured");
  }
  const supplied = /^Bearer (.+)$/.exec(request.headers.get("authorization") ?? "")?.[1] ?? "";
  const expectedHash = createHash("sha256").update(token).digest();
  const suppliedHash = createHash("sha256").update(supplied).digest();
  if (!timingSafeEqual(expectedHash, suppliedHash)) {
    throw new AppError(401, "UNAUTHORIZED", "Authentication required");
  }
  return workspaceId;
}

export function authorizeCron(request: Request): void {
  const token = process.env.CRON_SECRET;
  if (!token || token.length < 32) throw new AppError(503, "NOT_CONFIGURED", "Scheduled cleanup is not configured");
  const supplied = /^Bearer (.+)$/.exec(request.headers.get("authorization") ?? "")?.[1] ?? "";
  const expectedHash = createHash("sha256").update(token).digest();
  const suppliedHash = createHash("sha256").update(supplied).digest();
  if (!timingSafeEqual(expectedHash, suppliedHash)) throw new AppError(401, "UNAUTHORIZED", "Authentication required");
}
