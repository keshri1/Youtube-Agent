import "dotenv/config";
import { CronJob } from "cron";
import { runWorkflow } from "./agents/orchestrator.js";

const args = process.argv.slice(2);
const mode = args.includes("--cron") ? "cron" : "once";

async function main() {
  if (mode === "once") {
    // Run immediately once
    await runWorkflow();
    process.exit(0);
  }

  if (mode === "cron") {
    const schedule = process.env.CRON_SCHEDULE ?? "0 9 * * *"; // 9am daily
    console.log(`🕐 Cron mode: scheduled at "${schedule}"`);
    console.log("   Running once immediately, then on schedule...\n");

    // Run once immediately on start
    await runWorkflow();

    // Then schedule
    const job = new CronJob(
      schedule,
      async () => {
        console.log(`\n⏰ Cron triggered at ${new Date().toISOString()}`);
        await runWorkflow();
      },
      null,
      true,
      "UTC"
    );

    job.start();
    console.log("✅ Cron job started. Press Ctrl+C to stop.");

    // Keep alive
    process.on("SIGINT", () => {
      console.log("\n👋 Shutting down cron...");
      job.stop();
      process.exit(0);
    });
  }
}

main().catch((err) => {
  console.error("Fatal error:", err);
  process.exit(1);
});
