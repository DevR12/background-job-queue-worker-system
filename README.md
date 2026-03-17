# Background Job Queue & Worker System

An asynchronous job queue built using Node.js and MySQL, designed to demonstrate reliability, concurrency control, and failure handling in backend systems.

---

## Overview

This system implements a **producer → queue → worker architecture**:

* API enqueues jobs into a MySQL-backed queue
* Worker processes jobs asynchronously
* Supports retries, backoff, crash recovery, and observability

---

## Key Features

* At-least-once job execution
* Atomic job claiming (race-condition safe)
* Retry mechanism with exponential backoff
* Dead-letter behavior (max retries)
* Worker crash recovery (visibility timeout)
* Structured logging and metrics
* Graceful shutdown handling
* Concurrent job processing

---

## Architecture

```
Client → API → MySQL (Job Queue) → Worker → Job Execution
```

---

## Project Structure

```
src/
  api/
    jobs.js          # enqueue + debug APIs
  db/
    index.js         # MySQL connection pool
    schema.sql       # jobs table schema
    seed.js          # seed jobs for testing
  utils/
    logger.js        # structured logging
    metrics.js       # in-memory metrics

index.js             # API server
worker.js            # worker process
```

---

## Setup

### 1. Install dependencies

```bash
npm install
```

---

### 2. Setup environment variables

Create `.env`:

```
PORT=3000

DB_HOST=localhost
DB_USER=root
DB_PASSWORD=yourpassword
DB_NAME=job_queue
DB_PORT=3306
```

---

### 3. Create database

```sql
CREATE DATABASE job_queue;
```

---

### 4. Create jobs table

Run contents of:

```
src/db/schema.sql
```

---

## Seeding Jobs

Populate test jobs:

```bash
node src/db/seed.js
```

---

## Running the System

### Start API

```bash
npm run dev
```

---

### Start Worker

```bash
npm run worker
```

---

## API Endpoints

### Enqueue Job

```http
POST /api/jobs
```

```json
{
  "type": "email",
  "payload": {
    "to": "user@test.com"
  }
}
```

---

### Get Jobs

```http
GET /api/jobs
GET /api/jobs?status=pending
GET /api/jobs/:id
```

---

## Job Lifecycle

```
pending → processing → completed
                     ↘ failed (after retries)
```

---

## Retry Logic

* Retries until `max_retries`
* Exponential backoff:

```
delay = 2^retry_count seconds
```

---

## Failure Handling

* Errors trigger retry logic
* Failed jobs move to `failed` state
* Error stored in `last_error`

---

## Concurrency Control

* Jobs claimed using atomic UPDATE query
* Prevents multiple workers executing same job

---

## Crash Recovery

* Uses `locked_at` as visibility timeout
* Stuck jobs automatically reset to `pending`

---

## Observability

### Logs (structured JSON)

* job_started
* job_completed
* job_failed
* job_retry_scheduled
* jobs_recovered
* metrics

---

### Metrics

Tracked in-memory:

* processed
* failed
* retried
* recovered

---

### Useful Queries

```sql
-- stuck jobs
SELECT * FROM jobs
WHERE status = 'processing'
AND locked_at < NOW() - INTERVAL 30 SECOND;

-- failed jobs
SELECT * FROM jobs WHERE status = 'failed';

-- retry-heavy jobs
SELECT * FROM jobs WHERE retry_count > 1;
```

---

## 📌 Future Improvements

* Redis-based queue (BullMQ)
* Distributed workers
* Persistent metrics (Prometheus)
* Job prioritization
* Rate limiting

---
