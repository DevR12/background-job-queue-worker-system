import dotenv from "dotenv";
import pool from "./src/db/index.js";
import { log } from "./src/utils/logger.js";
import { metrics } from "./src/utils/metrics.js";
import { logMetrics } from "./src/utils/metrics.js";

dotenv.config();

const WORKER_ID = `worker-${Math.random().toString(36).slice(2, 8)}`;
const CONCURRENCY = 3;

console.log(`Worker started: ${WORKER_ID}`);

let isShuttingDown = false;
let activeJob = new Set();

setInterval(() => {
  logMetrics();
}, 10000);

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

async function shutdown() {
  console.log("Shutting down worker ", { worker: WORKER_ID});
  isShuttingDown = true;

  while (activeJob.size > 0) {
    await new Promise((r) => setTimeout(r, 500));
  }

  console.log("Shutdown complete");
  process.exit(0);
}

async function claimJob() {
  const query = `
    UPDATE jobs
    SET 
      status = 'processing',
      locked_at = NOW(),
      locked_by = ?
    WHERE id = (
      SELECT id FROM (
        SELECT id FROM jobs
        WHERE status = 'pending'
        AND next_run_at <= NOW()
        ORDER BY created_at
        LIMIT 1
      ) AS temp
    )
    AND status = 'pending'
  `;

  const [result] = await pool.query(query, [WORKER_ID]);

  return result.affectedRows === 1;
}

async function getClaimedJob() {
  const [rows] = await pool.query(
    `
    SELECT * FROM jobs
    WHERE locked_by = ?
    AND status = 'processing'
    ORDER BY locked_at DESC
    LIMIT 1
    `,
    [WORKER_ID]
  );

  return rows[0];
}

async function processJob(job) {
  log("job_started", {
    job_id: job.id,
    type: job.type,
    worker: WORKER_ID
  });

  try {
    await new Promise((resolve) => setTimeout(resolve, 1000));

    if (Math.random() < 0.3) {
      throw new Error("Random failure");
    }

    metrics.processed++;

    log("job_completed", {
      job_id: job.id,
      worker: WORKER_ID
    });

  } catch (err) {
    metrics.failed++;

    log("job_failed", {
      job_id: job.id,
      error: err.message,
      worker: WORKER_ID,
      retry_count: job.retry_count
    });

    throw err;
  }
}

async function completeJob(jobId) {
  await pool.query(
    `
    UPDATE jobs
    SET 
      status = 'completed',
      locked_at = NULL,
      locked_by = NULL
    WHERE id = ?
    `,
    [jobId]
  );
}

async function failJob(job, error) {
  const retryCount = job.retry_count + 1;

  if (retryCount >= job.max_retries) {
    await pool.query(
      `
      UPDATE jobs
      SET 
        status = 'failed',
        retry_count = ?,
        last_error = ?,
        locked_at = NULL,
        locked_by = NULL
      WHERE id = ?
      `,
      [retryCount, error.message, job.id]
    );

    console.log(`Job ${job.id} moved to FAILED`);
  } else {
    const delaySeconds = Math.pow(2, retryCount);

    await pool.query(
      `
      UPDATE jobs
      SET 
        status = 'pending',
        retry_count = ?,
        next_run_at = NOW() + INTERVAL ? SECOND,
        last_error = ?,
        locked_at = NULL,
        locked_by = NULL
      WHERE id = ?
      `,
      [retryCount, delaySeconds, error.message, job.id]
    );

    console.log(`Job ${job.id} scheduled for retry in ${delaySeconds}s`);
  }
}

async function recoverStuckJobs() {
  const timeoutSeconds = 30;

  const [result] = await pool.query(
    `
    UPDATE jobs
    SET 
      status = 'pending',
      locked_at = NULL,
      locked_by = NULL
    WHERE status = 'processing'
    AND locked_at < NOW() - INTERVAL ? SECOND
    `,
    [timeoutSeconds]
  );

  if (result.affectedRows > 0) {
    console.log(`Recovered ${result.affectedRows} stuck jobs`);
  }
}

async function workerLoop() {
  if (isShuttingDown) return;

  try {
    await recoverStuckJobs();

    const claimed = await claimJob();
    if (!claimed) return;

    const job = await getClaimedJob();
    if (!job) return;

    activeJob = job;

    try {
      await processJob(job);
      await completeJob(job.id);
    } catch (err) {
      await failJob(job, err);
    }

    activeJob = null;

  } catch (err) {
    console.error("Worker error:", err);
  }
}

async function startWorker() {
  while (!isShuttingDown) {
    const promises = [];

    for (let i = 0; i < CONCURRENCY; i++) {
      promises.push(workerLoop());
    }

    await Promise.all(promises);

    await new Promise((r) => setTimeout(r, 1000));
  }
}

startWorker();