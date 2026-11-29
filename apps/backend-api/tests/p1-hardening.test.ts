// SPDX-License-Identifier: Apache-2.0
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { KeycloakUser } from '../src/types/request.js';

const mockSetReadState = vi.fn();
const mockHideNotification = vi.fn();

let mockAuthUser: KeycloakUser | null = null;

vi.mock('../src/middlewares/auth-middleware.js', () => ({
  authenticateToken: (
    req: { user?: KeycloakUser },
    res: { status: (code: number) => { json: (body: unknown) => void } },
    next: () => void
  ) => {
    if (!mockAuthUser) {
      res.status(401).json({ success: false, message: 'Chưa đăng nhập' });
      return;
    }
    req.user = mockAuthUser;
    next();
  },
  verifyKeycloakJwt: vi.fn(),
  getKeycloakPublicKey: vi.fn(),
}));

vi.mock('../src/services/notification-service.js', () => ({
  notificationService: {
    listForUser: vi.fn().mockResolvedValue({ items: [], unread_count: 0 }),
    setReadState: (...args: unknown[]) => mockSetReadState(...args),
    hideNotification: (...args: unknown[]) => mockHideNotification(...args),
    markReadByRequest: vi.fn(),
    markAllRead: vi.fn(),
  },
}));

import { createApp } from '../src/app.js';
import {
  isStudentClassGroupPath,
  KeycloakGroupService,
} from '../src/services/keycloak-group-service.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '../../..');

describe('P1.1 - Notification 404 Guard, Student Class Email Filter & Nginx Security Headers', () => {
  const app = createApp();
  const missingUuid = '44444444-4444-4444-8444-444444444444';

  beforeEach(() => {
    mockAuthUser = {
      preferred_username: 'sinhvien',
      roles: ['sinhvien'],
      groups: ['Lớp/K11A1'],
    };
    mockSetReadState.mockReset();
    mockHideNotification.mockReset();
  });

  it('PATCH /api/notifications/:id/read, /unread và /hide trả HTTP 404 NOTIFICATION_NOT_FOUND khi UUID không tồn tại', async () => {
    mockSetReadState.mockResolvedValueOnce(false);
    const readRes = await request(app)
      .patch(`/api/notifications/${missingUuid}/read`)
      .set('Authorization', 'Bearer valid-jwt');
    expect(readRes.status).toBe(404);
    expect(readRes.body.code).toBe('NOTIFICATION_NOT_FOUND');

    mockSetReadState.mockResolvedValueOnce(false);
    const unreadRes = await request(app)
      .patch(`/api/notifications/${missingUuid}/unread`)
      .set('Authorization', 'Bearer valid-jwt');
    expect(unreadRes.status).toBe(404);
    expect(unreadRes.body.code).toBe('NOTIFICATION_NOT_FOUND');

    mockHideNotification.mockResolvedValueOnce(false);
    const hideRes = await request(app)
      .patch(`/api/notifications/${missingUuid}/hide`)
      .set('Authorization', 'Bearer valid-jwt');
    expect(hideRes.status).toBe(404);
    expect(hideRes.body.code).toBe('NOTIFICATION_NOT_FOUND');
  });

  it('isStudentClassGroupPath và getDepartmentMemberEmails bỏ qua hoàn toàn nhóm lớp sinh viên (Lớp/*)', async () => {
    expect(isStudentClassGroupPath('Lớp/K11A1')).toBe(true);
    expect(isStudentClassGroupPath('/Lớp/k11A2')).toBe(true);
    expect(isStudentClassGroupPath('Lop/K11A3')).toBe(true);
    expect(isStudentClassGroupPath('CTSV')).toBe(false);
    expect(isStudentClassGroupPath('Phòng khoa học và QLSV')).toBe(false);

    const groupService = new KeycloakGroupService();
    const listSpy = vi.spyOn(groupService, 'listGroups');
    const emails = await groupService.getDepartmentMemberEmails('Lớp/K11A1');
    expect(emails).toEqual([]);
    expect(listSpy).not.toHaveBeenCalled();
  });

  it('nginx.conf giữ nguyên đầy đủ security headers tại mọi location con có add_header Cache-Control', () => {
    const nginxConf = fs.readFileSync(
      path.join(REPO_ROOT, 'apps/demo-app/nginx.conf'),
      'utf-8'
    );
    const locationBlocks = [
      'location /assets/',
      'location = /index.html',
      'location = /sw.js',
      'location = /manifest.webmanifest',
      'location / {',
    ];

    for (const marker of locationBlocks) {
      const start = nginxConf.indexOf(marker);
      expect(start, `Không tìm thấy block ${marker}`).toBeGreaterThan(-1);
      const end = nginxConf.indexOf('}', start);
      const block = nginxConf.slice(start, end);
      expect(block, `Thiếu X-Frame-Options trong ${marker}`).toContain(
        'add_header X-Frame-Options "SAMEORIGIN" always;'
      );
      expect(block, `Thiếu X-Content-Type-Options trong ${marker}`).toContain(
        'add_header X-Content-Type-Options "nosniff" always;'
      );
      expect(block, `Thiếu Referrer-Policy trong ${marker}`).toContain(
        'add_header Referrer-Policy "strict-origin-when-cross-origin" always;'
      );
    }
  });

  it('[P1.2 - Observability] GET /api/metrics trả JSON & Prometheus text, kèm X-Correlation-ID và che query string (?sig=) trong JSON log', async () => {
    const logSpy = vi.spyOn(console, 'log').mockImplementation(() => {});
    try {
      const jsonRes = await request(app)
        .get('/api/metrics?sig=secret_should_not_appear')
        .set('X-Correlation-ID', 'corr-test-2026');

      expect(jsonRes.status).toBe(200);
      expect(jsonRes.headers['x-correlation-id']).toBe('corr-test-2026');
      expect(jsonRes.headers['cache-control']).toBe('no-store');
      expect(jsonRes.body.success).toBe(true);
      expect(jsonRes.body.data.service).toBe('unirequest-backend-api');
      expect(jsonRes.body.data.http.total_requests).toBeGreaterThanOrEqual(1);
      expect(jsonRes.body.data.process.rss_mb).toBeGreaterThan(0);

      const promRes = await request(app).get('/api/metrics?format=prometheus');
      expect(promRes.status).toBe(200);
      expect(promRes.headers['content-type']).toContain('text/plain');
      expect(promRes.text).toContain('unirequest_http_requests_total');
      expect(promRes.text).toContain('unirequest_process_rss_megabytes');

      const logLines = logSpy.mock.calls.map((args) => String(args[0]));
      const corrLine = logLines.find((line) => line.includes('corr-test-2026'));
      expect(corrLine).toBeDefined();
      const parsedLog = JSON.parse(corrLine!) as {
        event: string;
        correlation_id: string;
        path: string;
        status: number;
      };
      expect(parsedLog.event).toBe('http_request');
      expect(parsedLog.correlation_id).toBe('corr-test-2026');
      expect(parsedLog.path).toBe('/api/metrics');
      expect(corrLine).not.toContain('secret_should_not_appear');
    } finally {
      logSpy.mockRestore();
    }
  });
});
