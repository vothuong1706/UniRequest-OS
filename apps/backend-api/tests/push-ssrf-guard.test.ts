// SPDX-License-Identifier: Apache-2.0
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { KeycloakUser } from '../src/types/request.js';

const mockSaveSubscription = vi.fn();
const mockResolveUserGroupPaths = vi.fn();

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

vi.mock('../src/services/keycloak-group-service.js', () => ({
  keycloakGroupService: {
    resolveUserGroupPaths: (...args: unknown[]) =>
      mockResolveUserGroupPaths(...args),
    listGroups: vi.fn().mockResolvedValue([]),
  },
}));

vi.mock('../src/services/push-service.js', () => ({
  pushService: {
    getPublicKey: () => 'test-vapid-public-key',
    saveSubscription: (...args: unknown[]) => mockSaveSubscription(...args),
    removeSubscription: vi.fn(),
  },
}));

import { createApp } from '../src/app.js';
import { isSafePublicPushEndpoint } from '../src/utils/url-safety.js';

describe('Web Push Anti-SSRF Guard', () => {
  const app = createApp();

  beforeEach(() => {
    mockAuthUser = {
      preferred_username: 'sinhvien',
      roles: ['sinhvien'],
      groups: ['Lớp/K11A1'],
    };
    mockSaveSubscription.mockReset();
    mockResolveUserGroupPaths.mockReset();
    mockResolveUserGroupPaths.mockResolvedValue(['Lớp/K11A1']);
  });

  it('isSafePublicPushEndpoint chấp nhận endpoint Web Push HTTPS công khai chuẩn', () => {
    expect(
      isSafePublicPushEndpoint('https://fcm.googleapis.com/fcm/send/abc123')
    ).toBe(true);
    expect(
      isSafePublicPushEndpoint('https://updates.push.services.mozilla.com/wpush/v2/xyz')
    ).toBe(true);
    expect(
      isSafePublicPushEndpoint('https://web.push.apple.com/QAbc123')
    ).toBe(true);
  });

  it('isSafePublicPushEndpoint chặn giao thức HTTP thường, localhost, dịch vụ nội bộ Docker, IP private và cổng lạ', () => {
    const maliciousEndpoints = [
      'http://fcm.googleapis.com/fcm/send/abc',
      'http://kestra:8080/api/v1/executions/webhook/unirequest/req',
      'https://kestra/internal',
      'https://localhost/admin',
      'https://127.0.0.1/secret',
      'https://10.0.0.5/internal',
      'https://172.16.0.10/api',
      'https://192.168.1.1/router',
      'https://169.254.169.254/latest/meta-data/',
      'https://[::1]/loopback',
      'https://[::ffff:127.0.0.1]/mapped',
      'https://2130706433/decimal-loopback',
      'https://service.internal/hook',
      'https://printer.local/hook',
      'https://fcm.googleapis.com:8443/non-standard-port',
      'https://user:pass@fcm.googleapis.com/creds',
      'file:///etc/passwd',
      'javascript:alert(1)',
    ];

    for (const bad of maliciousEndpoints) {
      expect(isSafePublicPushEndpoint(bad), `Phải chặn endpoint: ${bad}`).toBe(
        false
      );
    }
  });

  it('POST /api/push/subscribe chặn HTTP 400 INVALID_PUSH_ENDPOINT khi client gửi endpoint nội bộ SSRF', async () => {
    const res = await request(app)
      .post('/api/push/subscribe')
      .set('Authorization', 'Bearer valid-jwt')
      .send({
        endpoint: 'http://kestra:8080/api/v1/executions',
        keys: { p256dh: 'key-p256dh', auth: 'key-auth' },
      });

    expect(res.status).toBe(400);
    expect(res.body.code).toBe('INVALID_PUSH_ENDPOINT');
    expect(mockSaveSubscription).not.toHaveBeenCalled();
  });

  it('POST /api/push/subscribe cho phép lưu đăng ký với endpoint HTTPS công khai hợp lệ', async () => {
    mockSaveSubscription.mockResolvedValueOnce(undefined);

    const res = await request(app)
      .post('/api/push/subscribe')
      .set('Authorization', 'Bearer valid-jwt')
      .send({
        endpoint: 'https://fcm.googleapis.com/fcm/send/token-2026',
        keys: { p256dh: 'key-p256dh', auth: 'key-auth' },
      });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(mockSaveSubscription).toHaveBeenCalledTimes(1);
  });
});
