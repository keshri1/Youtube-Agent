import fs from "fs/promises";
import path from "path";
import type { DigestReport, PublishResult } from "../types/index.js";

const LOG_DIR = path.resolve(process.cwd(), "logs");

export async function saveReport(
  report: DigestReport,
  publishResults: PublishResult[]
): Promise<void> {
  await fs.mkdir(LOG_DIR, { recursive: true });

  const date = new Date().toISOString().split("T")[0]; // YYYY-MM-DD
  const filename = path.join(LOG_DIR, `report-${date}.json`);

  const data = {
    ...report,
    publishResults,
    savedAt: new Date().toISOString(),
  };

  await fs.writeFile(filename, JSON.stringify(data, null, 2), "utf8");
  console.log(`[Storage] Report saved → ${filename}`);
}

export async function loadLastReport(): Promise<DigestReport | null> {
  try {
    const files = await fs.readdir(LOG_DIR);
    const reports = files.filter((f) => f.startsWith("report-") && f.endsWith(".json"));
    if (!reports.length) return null;

    reports.sort().reverse(); // most recent first
    const latest = path.join(LOG_DIR, reports[0]);
    const raw = await fs.readFile(latest, "utf8");
    return JSON.parse(raw) as DigestReport;
  } catch {
    return null;
  }
}
