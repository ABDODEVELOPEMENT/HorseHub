import "dotenv/config";
import { runDueJobs } from "../src/server/jobs/queue";

/** Runs every due background job and exits. For cron, or with JOBS_WORKER=off on the web server: `npm run jobs`. */
runDueJobs({ max: 10_000 }).then(
  (count) => {
    console.info(`${count} job(s) finished`);
    process.exit(0);
  },
  (err) => {
    console.error(err);
    process.exit(1);
  },
);
