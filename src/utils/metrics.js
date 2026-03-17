export const metrics = {
  processed: 0,
  failed: 0,
  retried: 0,
  recovered: 0
};

export function logMetrics() {
  console.log(
    JSON.stringify({
      event: "metrics",
      timestamp: new Date().toISOString(),
      metrics
    })
  );
}