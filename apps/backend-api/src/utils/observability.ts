// SPDX-License-Identifier: Apache-2.0
import { config } from '../config/environment.js';

export interface MetricsSnapshot {
  service: string;
  version: string;
  timestamp: string;
  uptime_seconds: number;
  http: {
    total_requests: number;
    status_2xx: number;
    status_3xx: number;
    status_4xx: number;
    status_5xx: number;
    avg_duration_ms: number;
    max_duration_ms: number;
  };
  realtime: {
    active_sockets: number;
  };
  process: {
    rss_mb: number;
    heap_used_mb: number;
    heap_total_mb: number;
    node_version: string;
  };
}

const startedAtMs = Date.now();
const httpStats = {
  totalRequests: 0,
  status2xx: 0,
  status3xx: 0,
  status4xx: 0,
  status5xx: 0,
  totalDurationMs: 0,
  maxDurationMs: 0,
};

export function recordHttpMetric(statusCode: number, durationMs: number): void {
  const safeDuration = Number.isFinite(durationMs) && durationMs >= 0 ? durationMs : 0;
  httpStats.totalRequests += 1;
  httpStats.totalDurationMs += safeDuration;
  if (safeDuration > httpStats.maxDurationMs) {
    httpStats.maxDurationMs = safeDuration;
  }

  if (statusCode >= 500) {
    httpStats.status5xx += 1;
  } else if (statusCode >= 400) {
    httpStats.status4xx += 1;
  } else if (statusCode >= 300) {
    httpStats.status3xx += 1;
  } else if (statusCode >= 200) {
    httpStats.status2xx += 1;
  }
}

export function getMetricsSnapshot(activeSockets = 0): MetricsSnapshot {
  const mem = process.memoryUsage();
  const avgDuration =
    httpStats.totalRequests > 0
      ? Number((httpStats.totalDurationMs / httpStats.totalRequests).toFixed(2))
      : 0;

  return {
    service: 'unirequest-backend-api',
    version: '1.0.1',
    timestamp: new Date().toISOString(),
    uptime_seconds: Math.floor((Date.now() - startedAtMs) / 1000),
    http: {
      total_requests: httpStats.totalRequests,
      status_2xx: httpStats.status2xx,
      status_3xx: httpStats.status3xx,
      status_4xx: httpStats.status4xx,
      status_5xx: httpStats.status5xx,
      avg_duration_ms: avgDuration,
      max_duration_ms: Number(httpStats.maxDurationMs.toFixed(2)),
    },
    realtime: {
      active_sockets: Math.max(0, activeSockets),
    },
    process: {
      rss_mb: Number((mem.rss / (1024 * 1024)).toFixed(2)),
      heap_used_mb: Number((mem.heapUsed / (1024 * 1024)).toFixed(2)),
      heap_total_mb: Number((mem.heapTotal / (1024 * 1024)).toFixed(2)),
      node_version: process.version,
    },
  };
}

export function formatPrometheusMetrics(snapshot: MetricsSnapshot): string {
  return [
    '# HELP unirequest_uptime_seconds Process uptime in seconds',
    '# TYPE unirequest_uptime_seconds gauge',
    `unirequest_uptime_seconds ${snapshot.uptime_seconds}`,
    '# HELP unirequest_http_requests_total Total HTTP requests handled by status class',
    '# TYPE unirequest_http_requests_total counter',
    `unirequest_http_requests_total{status_class="2xx"} ${snapshot.http.status_2xx}`,
    `unirequest_http_requests_total{status_class="3xx"} ${snapshot.http.status_3xx}`,
    `unirequest_http_requests_total{status_class="4xx"} ${snapshot.http.status_4xx}`,
    `unirequest_http_requests_total{status_class="5xx"} ${snapshot.http.status_5xx}`,
    '# HELP unirequest_http_request_duration_avg_ms Average HTTP request latency in milliseconds',
    '# TYPE unirequest_http_request_duration_avg_ms gauge',
    `unirequest_http_request_duration_avg_ms ${snapshot.http.avg_duration_ms}`,
    '# HELP unirequest_realtime_active_sockets Active Socket.IO client connections',
    '# TYPE unirequest_realtime_active_sockets gauge',
    `unirequest_realtime_active_sockets ${snapshot.realtime.active_sockets}`,
    '# HELP unirequest_process_rss_megabytes Resident Set Size memory in megabytes',
    '# TYPE unirequest_process_rss_megabytes gauge',
    `unirequest_process_rss_megabytes ${snapshot.process.rss_mb}`,
    '',
  ].join('\n');
}

export function logStructuredHttpRequest(entry: {
  correlationId: string;
  method: string;
  path: string;
  statusCode: number;
  durationMs: number;
}): void {
  const localTime = new Date().toLocaleString('sv-SE', {
    timeZone: config.timezone,
  });
  const level =
    entry.statusCode >= 500
      ? 'error'
      : entry.statusCode >= 400
        ? 'warn'
        : 'info';

  console.log(
    JSON.stringify({
      timestamp: `${localTime} +07:00`,
      level,
      event: 'http_request',
      correlation_id: entry.correlationId,
      method: entry.method,
      path: entry.path,
      status: entry.statusCode,
      duration_ms: Number(entry.durationMs.toFixed(2)),
    })
  );
}
