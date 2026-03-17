import express from "express";
import dotenv from "dotenv";
import pool from "./src/db/index.js";
import jobsRouter from "./src/api/jobs.js";

dotenv.config();

const app = express();
app.use(express.json());
app.use("/api", jobsRouter);

app.get("/", (req, res) => {
  res.send("Job Queue API running");
});

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});