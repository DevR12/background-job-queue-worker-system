import dotenv from "dotenv";
import pool from "./index.js";

dotenv.config();

const JOB_TYPES = ["email", "report", "analytics", "backup"];

function generatePayload(type, i) {
  switch (type) {
    case "email":
      return { to: `user${i}@test.com`, template: "welcome" };
    case "report":
      return { userId: i, reportType: "monthly" };
    case "analytics":
      return { event: "login", userId: i };
    case "backup":
      return { db: "users", priority: "low" };
    default:
      return {};
  }
}

async function seedJobs() {
  try {
    console.log("Seeding jobs...");

    const TOTAL_JOBS = 100;

    for (let i = 1; i <= TOTAL_JOBS; i++) {
      const type = JOB_TYPES[Math.floor(Math.random() * JOB_TYPES.length)];
      const payload = generatePayload(type, i);

      await pool.query(
        `
        INSERT INTO jobs (
          type,
          payload,
          status,
          retry_count,
          max_retries,
          next_run_at
        )
        VALUES (?, ?, 'pending', 0, 3, NOW())
        `,
        [type, JSON.stringify(payload)]
      );
    }

    console.log(`Inserted ${TOTAL_JOBS} jobs`);
    process.exit(0);

  } catch (err) {
    console.error("Seeding failed:", err);
    process.exit(1);
  }
}

seedJobs();