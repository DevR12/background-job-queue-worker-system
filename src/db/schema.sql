CREATE DATABASE IF NOT EXISTS job_queue;
USE job_queue;

CREATE TABLE jobs (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,

  type VARCHAR(50) NOT NULL,
  payload JSON NOT NULL,

  status ENUM('pending', 'processing', 'completed', 'failed') 
    NOT NULL DEFAULT 'pending',

  retry_count INT DEFAULT 0,
  max_retries INT DEFAULT 3,

  next_run_at DATETIME NOT NULL,

  locked_at DATETIME NULL,
  locked_by VARCHAR(100) NULL,

  last_error TEXT NULL,

  idempotency_key VARCHAR(255) UNIQUE NULL,

  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP 
    ON UPDATE CURRENT_TIMESTAMP
);

CREATE INDEX idx_jobs_status_run
ON jobs (status, next_run_at);