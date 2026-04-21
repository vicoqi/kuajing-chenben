export class SourceSchedulerAuthError extends Error {
  status: number;

  constructor(message: string, status = 401) {
    super(message);
    this.name = "SourceSchedulerAuthError";
    this.status = status;
  }
}

type HeaderReader = {
  get(name: string): string | null;
};

function readSchedulerToken(headers: HeaderReader) {
  const bearer = headers.get("authorization");
  if (bearer?.startsWith("Bearer ")) {
    return bearer.slice("Bearer ".length).trim();
  }

  return headers.get("x-rule-production-token")?.trim() || null;
}

export function assertSchedulerAuthorized(
  headers: HeaderReader,
  expectedToken = process.env.RULE_PRODUCTION_SCHEDULER_TOKEN || process.env.CRON_SECRET
) {
  if (!expectedToken) {
    return;
  }

  const providedToken = readSchedulerToken(headers);
  if (!providedToken) {
    throw new SourceSchedulerAuthError("Missing scheduler token");
  }

  if (providedToken !== expectedToken) {
    throw new SourceSchedulerAuthError("Invalid scheduler token", 403);
  }
}
