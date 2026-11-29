// SPDX-License-Identifier: Apache-2.0
import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mockPoolConnect = vi.fn();
const mockCheckBucketExists = vi.fn();
const mockWorkflowCheckHealth = vi.fn();

vi.mock('../src/config/database.js', async () => {
  const actual = await vi.importActual<typeof import('../src/config/database.js')>(
    '../src/config/database.js'
  );
  return {
    ...actual,
    pool: {
      ...actual.pool,
      connect: (...args: unknown[]) => mockPoolConnect(...args),
    },
  };
});

vi.mock('../src/config/minio-client.js', () => ({
  s3Client: { send: vi.fn() },
  checkBucketExists: (...args: unknown[]) => mockCheckBucketExists(...args),
  initMinioBucket: vi.fn(),
}));

vi.mock('../src/services/workflow-service.js', async () => {
  const actual = await vi.importActual<
    typeof import('../src/services/workflow-service.js')
  >('../src/services/workflow-service.js');
  return {
    ...actual,
    workflowService: {
      ...actual.workflowService,
      checkHealth: (...args: unknown[]) => mockWorkflowCheckHealth(...args),
    },
  };
});

import { createApp } from '../src/app.js';
import { verifyKeycloakJwt } from '../src/middlewares/auth-middleware.js';

const { privateKey, publicKey } = crypto.generateKeyPairSync('rsa', {
  modulusLength: 2048,
});
const publicKeySpkiDerBase64 = publicKey
  .export({ type: 'spki', format: 'der' })
  .toString('base64');

describe('P0.4 - Healthcheck 503 DEGRADED & Keycloak JWT Claim Hardening', () => {
  const app = createApp();
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    mockPoolConnect.mockReset();
    mockCheckBucketExists.mockReset();
    mockWorkflowCheckHealth.mockReset();
    globalThis.fetch = vi.fn(async () => ({
      ok: true,
      status: 200,
      json: async () => ({ public_key: publicKeySpkiDerBase64 }),
    })) as unknown as typeof fetch;
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it('GET /api/health trả HTTP 503 DEGRADED khi PostgreSQL lỗi và HTTP 200 UP khi PostgreSQL kết nối bình thường', async () => {
    mockPoolConnect.mockRejectedValueOnce(new Error('ECONNREFUSED'));
    mockCheckBucketExists.mockResolvedValueOnce(true);
    mockWorkflowCheckHealth.mockResolvedValueOnce('CONNECTED');

    const degradedRes = await request(app).get('/api/health');
    expect(degradedRes.status).toBe(503);
    expect(degradedRes.body.status).toBe('DEGRADED');
    expect(degradedRes.body.services.database).toBe('ERROR');

    mockPoolConnect.mockResolvedValueOnce({ release: vi.fn() });
    mockCheckBucketExists.mockResolvedValueOnce(true);
    mockWorkflowCheckHealth.mockResolvedValueOnce('CONNECTED');

    const healthyRes = await request(app).get('/api/health');
    expect(healthyRes.status).toBe(200);
    expect(healthyRes.body.status).toBe('UP');
    expect(healthyRes.body.services.database).toBe('CONNECTED');
  });

  it('verifyKeycloakJwt chấp nhận token RS256 chuẩn Keycloak 26 (aud=account, azp=unirequest-portal, iss=/realms/unirequest) và từ chối sai azp/iss/typ', async () => {
    const validToken = jwt.sign(
      {
        sub: 'user-1',
        preferred_username: 'sinhvien',
        iss: 'http://localhost:3000/auth/realms/unirequest',
        aud: 'account',
        azp: 'unirequest-portal',
        typ: 'Bearer',
        realm_access: { roles: ['sinhvien'] },
        groups: ['/Lớp/K11A1'],
      },
      privateKey,
      { algorithm: 'RS256', expiresIn: '5m' }
    );

    const parsed = await verifyKeycloakJwt(validToken);
    expect(parsed.preferred_username).toBe('sinhvien');
    expect(parsed.roles).toContain('sinhvien');
    expect(parsed.groups).toEqual(['Lớp/K11A1']);

    const wrongAzpToken = jwt.sign(
      {
        sub: 'user-1',
        preferred_username: 'sinhvien',
        iss: 'http://localhost:3000/auth/realms/unirequest',
        aud: 'account',
        azp: 'admin-cli',
        typ: 'Bearer',
      },
      privateKey,
      { algorithm: 'RS256', expiresIn: '5m' }
    );
    await expect(verifyKeycloakJwt(wrongAzpToken)).rejects.toThrow(
      'Invalid token authorized party'
    );

    const wrongIssToken = jwt.sign(
      {
        sub: 'user-1',
        preferred_username: 'sinhvien',
        iss: 'http://localhost:3000/auth/realms/master',
        aud: 'account',
        azp: 'unirequest-portal',
        typ: 'Bearer',
      },
      privateKey,
      { algorithm: 'RS256', expiresIn: '5m' }
    );
    await expect(verifyKeycloakJwt(wrongIssToken)).rejects.toThrow(
      'Invalid token issuer'
    );

    const refreshToken = jwt.sign(
      {
        sub: 'user-1',
        preferred_username: 'sinhvien',
        iss: 'http://localhost:3000/auth/realms/unirequest',
        azp: 'unirequest-portal',
        typ: 'Refresh',
      },
      privateKey,
      { algorithm: 'RS256', expiresIn: '5m' }
    );
    await expect(verifyKeycloakJwt(refreshToken)).rejects.toThrow(
      'Invalid token type'
    );
  });

  it('authenticateToken trả HTTP 401 gọn sạch và KHÔNG làm lộ trường error nội bộ khi JWT không hợp lệ', async () => {
    const res = await request(app)
      .get('/api/requests')
      .set('Authorization', 'Bearer malformed.jwt.token');

    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
    expect(res.body).not.toHaveProperty('error');
  });
});
