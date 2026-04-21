import { assertSchedulerAuthorized, SourceSchedulerAuthError } from "../src/lib/rule-production/scheduler-auth";

function createHeaders(input: Record<string, string>) {
  return {
    get(name: string) {
      return input[name.toLowerCase()] ?? null;
    },
  };
}

describe("source scheduler auth", () => {
  it("allows requests when no token is configured", () => {
    expect(() => {
      assertSchedulerAuthorized(createHeaders({}), "");
    }).not.toThrow();
  });

  it("falls back to CRON_SECRET-compatible behavior when using the same token contract", () => {
    expect(() => {
      assertSchedulerAuthorized(
        createHeaders({ authorization: "Bearer cron-secret" }),
        "cron-secret"
      );
    }).not.toThrow();
  });

  it("accepts bearer token authorization", () => {
    expect(() => {
      assertSchedulerAuthorized(
        createHeaders({ authorization: "Bearer secret-token" }),
        "secret-token"
      );
    }).not.toThrow();
  });

  it("accepts x-rule-production-token header", () => {
    expect(() => {
      assertSchedulerAuthorized(
        createHeaders({ "x-rule-production-token": "secret-token" }),
        "secret-token"
      );
    }).not.toThrow();
  });

  it("rejects missing token when one is required", () => {
    expect(() => {
      assertSchedulerAuthorized(createHeaders({}), "secret-token");
    }).toThrow(new SourceSchedulerAuthError("Missing scheduler token"));
  });

  it("rejects invalid token", () => {
    expect(() => {
      assertSchedulerAuthorized(
        createHeaders({ authorization: "Bearer wrong-token" }),
        "secret-token"
      );
    }).toThrow(new SourceSchedulerAuthError("Invalid scheduler token", 403));
  });
});
