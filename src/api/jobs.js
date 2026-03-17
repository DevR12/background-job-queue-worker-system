import express from "express";
import pool from "../db/index.js";

const router = express.Router();

router.post("/jobs", async (req, res) => {
  const { type, payload, idempotency_key } = req.body;

  if (!type || !payload) {
    return res.status(400).json({
      error: "type and payload are required"
    });
  }

  try {
    const query = `
      INSERT INTO jobs (
        type,
        payload,
        status,
        retry_count,
        max_retries,
        next_run_at,
        idempotency_key
      )
      VALUES (?, ?, 'pending', 0, 3, NOW(), ?)
    `;

    const [result] = await pool.query(query, [
      type,
      JSON.stringify(payload),
      idempotency_key || null
    ]);

    return res.status(201).json({
      job_id: result.insertId
    });

  } catch (err) {

    if (err.code === "ER_DUP_ENTRY") {
      return res.status(200).json({
        message: "Job already exists (idempotent)",
      });
    }

    console.error(err);
    return res.status(500).json({
      error: "Internal server error"
    });
  }
});

export default router;