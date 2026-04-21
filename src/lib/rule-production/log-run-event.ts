import { appendFile, mkdir } from "node:fs/promises";
import path from "node:path";

type RuleProductionLogEntry = Record<string, unknown> & {
  scope: "source" | "batch";
  event: string;
  loggedAt?: string;
};

function resolveRuleProductionLogFile() {
  return process.env.RULE_PRODUCTION_LOG_FILE || path.join(process.cwd(), "logs", "rule-production.log");
}

export async function appendRuleProductionLog(entry: RuleProductionLogEntry) {
  const logFile = resolveRuleProductionLogFile();
  const payload = JSON.stringify({
    ...entry,
    loggedAt: entry.loggedAt || new Date().toISOString(),
  });

  try {
    await mkdir(path.dirname(logFile), { recursive: true });
    await appendFile(logFile, `${payload}\n`, "utf8");
  } catch (error) {
    console.error("Failed to append rule production log", error);
  }
}
