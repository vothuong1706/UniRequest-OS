// SPDX-License-Identifier: Apache-2.0
import { Readable } from 'node:stream';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { KeycloakUser } from '../src/types/request.js';

const mockGetObjectStream = vi.fn();
const mockVerifyKeycloakJwt = vi.fn();
const mockFindRequestsByAttachment = vi.fn();
const mockResolveUserGroupPaths = vi.fn();
const mockCreateRequest = vi.fn();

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
  verifyKeycloakJwt: (...args: unknown[]) => mockVerifyKeycloakJwt(...args),
  getKeycloakPublicKey: vi.fn(),
}));

vi.mock('../src/services/storage-service.js', () => ({
  storageService: {
    getObjectStream: (...args: unknown[]) => mockGetObjectStream(...args),
    uploadFile: vi.fn(),
  },
}));

vi.mock('../src/services/keycloak-group-service.js', () => ({
  keycloakGroupService: {
    resolveUserGroupPaths: (...args: unknown[]) =>
      mockResolveUserGroupPaths(...args),
    listGroups: vi.fn().mockResolvedValue([]),
  },
  extractPrimaryGroupLabel: () => 'Lớp/K11A1',
}));

vi.mock('../src/services/category-service.js', () => ({
  categoryService: {
    getByCode: vi.fn().mockResolvedValue(null),
    list: vi.fn().mockResolvedValue([]),
  },
}));

vi.mock('../src/services/request-service.js', async () => {
  const actual = await vi.importActual<
    typeof import('../src/services/request-service.js')
  >('../src/services/request-service.js');
  return {
    ...actual,
    requestService: {
      ...actual.requestService,
      findRequestsByAttachment: (...args: unknown[]) =>
        mockFindRequestsByAttachment(...args),
      createRequest: (...args: unknown[]) => mockCreateRequest(...args),
    },
  };
});

import { createApp } from '../src/app.js';
import {
  extractAttachmentObjectName,
  signAttachmentUrl,
  stripAttachmentSignature,
  verifyAttachmentSignature,
  verifySignedAttachmentUrl,
} from '../src/utils/attachment-signing.js';

describe('Attachment Signed URL, BOLA Guard & Anti-Signing-Oracle', () => {
  const app = createApp();

  beforeEach(() => {
    mockAuthUser = null;
    mockGetObjectStream.mockReset();
    mockVerifyKeycloakJwt.mockReset();
    mockFindRequestsByAttachment.mockReset();
    mockResolveUserGroupPaths.mockReset();
    mockCreateRequest.mockReset();
    mockResolveUserGroupPaths.mockImplementation(async (groups: string[] = []) => groups);
  });

  it('ký và xác minh chữ ký HMAC ngắn hạn, chặn URL bị sửa tham số hoặc hết hạn', () => {
    const now = 1_800_000_000;
    const secret = 'test-signing-secret-2026';
    const signed = signAttachmentUrl('/api/upload/files/12345_proof.png', {
      ttlSeconds: 600,
      nowSeconds: now,
      secret,
    });

    expect(signed).toMatch(
      /^\/api\/upload\/files\/12345_proof\.png\?exp=\d+&sig=[a-f0-9]{64}$/
    );

    const parsed = new URL(`http://localhost:3000${signed}`);
    const exp = parsed.searchParams.get('exp');
    const sig = parsed.searchParams.get('sig');

    expect(
      verifyAttachmentSignature('12345_proof.png', exp, sig, {
        nowSeconds: now + 300,
        secret,
      })
    ).toBe(true);

    // Hết hạn
    expect(
      verifyAttachmentSignature('12345_proof.png', exp, sig, {
        nowSeconds: now + 601,
        secret,
      })
    ).toBe(false);

    // Tráo tên tệp khác dùng lại chữ ký cũ
    expect(
      verifyAttachmentSignature('other_file.png', exp, sig, {
        nowSeconds: now + 100,
        secret,
      })
    ).toBe(false);

    // Xác minh toàn bộ Signed URL
    expect(
      verifySignedAttachmentUrl(signed, { nowSeconds: now + 100, secret })
    ).toEqual({
      valid: true,
      objectName: '12345_proof.png',
      canonicalUrl: '/api/upload/files/12345_proof.png',
    });
    expect(
      verifySignedAttachmentUrl('/api/upload/files/12345_proof.png', {
        nowSeconds: now + 100,
        secret,
      })
    ).toEqual({ valid: false, reason: 'INVALID_SIGNATURE' });
    expect(verifySignedAttachmentUrl('javascript:alert(1)')).toEqual({
      valid: false,
      reason: 'INVALID_URL',
    });

    // Strip chữ ký trước khi lưu DB & chặn URL độc hại (XSS / URL ngoài)
    expect(stripAttachmentSignature(signed)).toBe('/api/upload/files/12345_proof.png');
    expect(
      extractAttachmentObjectName('http://localhost:9000/unirequest-files/legacy.pdf')
    ).toBe('legacy.pdf');
    expect(
      extractAttachmentObjectName(
        'https://demo.trycloudflare.com/api/upload/files/12345_proof.png?exp=1&sig=2'
      )
    ).toBe('12345_proof.png');
    expect(stripAttachmentSignature('javascript:alert(1)')).toBeNull();
    expect(stripAttachmentSignature('https://evil.example.com/phish.png')).toBeNull();

    // TTL không hợp lệ (NaN / <= 0) tự hồi về mặc định an toàn thay vì tạo exp=NaN
    const fallbackSigned = signAttachmentUrl('/api/upload/files/12345_proof.png', {
      ttlSeconds: Number.NaN,
      nowSeconds: now,
      secret,
    });
    expect(fallbackSigned).toMatch(
      /^\/api\/upload\/files\/12345_proof\.png\?exp=\d+&sig=[a-f0-9]{64}$/
    );
  });

  it('GET /api/upload/files/:objectName trả về HTTP 401 khi không có chữ ký HMAC và không có JWT', async () => {
    const res = await request(app).get('/api/upload/files/12345_proof.png');
    expect(res.status).toBe(401);
    expect(res.body.code).toBe('ATTACHMENT_AUTH_REQUIRED');
    expect(mockGetObjectStream).not.toHaveBeenCalled();
  });

  it('GET /api/upload/files/:objectName phục vụ tệp khi có chữ ký HMAC hợp lệ', async () => {
    mockGetObjectStream.mockResolvedValueOnce({
      stream: Readable.from(Buffer.from('PNG_BYTES')),
      contentType: 'image/png',
      size: 9,
    });

    const signed = signAttachmentUrl('/api/upload/files/12345_proof.png');
    const res = await request(app).get(signed!);

    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toContain('image/png');
    expect(res.headers['cache-control']).toBe('private, max-age=300');
    expect(mockGetObjectStream).toHaveBeenCalledWith('12345_proof.png');
  });

  it('GET /api/upload/files/:objectName qua Bearer JWT cho phép chủ đơn hoặc cán bộ đúng phòng ban tải tệp', async () => {
    mockVerifyKeycloakJwt.mockResolvedValueOnce({
      preferred_username: 'sinhvien_a',
      roles: ['sinhvien'],
      groups: ['Lớp/K11A1'],
    });
    mockFindRequestsByAttachment.mockResolvedValueOnce([
      {
        id: 'req-1',
        created_by: 'sinhvien_a',
        target_department: 'CTSV',
        hidden_by_sender: false,
        hidden_by_receiver: false,
        attachment_url: '/api/upload/files/12345_report.pdf',
      },
    ]);
    mockGetObjectStream.mockResolvedValueOnce({
      stream: Readable.from(Buffer.from('PDF_BYTES')),
      contentType: 'application/pdf',
      size: 9,
    });

    const res = await request(app)
      .get('/api/upload/files/12345_report.pdf')
      .set('Authorization', 'Bearer valid-owner-jwt');

    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toContain('application/pdf');
    expect(mockFindRequestsByAttachment).toHaveBeenCalledWith('12345_report.pdf');
  });

  it('[BOLA/IDOR] GET /api/upload/files/:objectName qua Bearer JWT chặn HTTP 403 khi sinh viên khác hoặc cán bộ sai phòng ban cố đọc trộm tệp', async () => {
    // 1. Sinh viên B cố đọc tệp thuộc đơn của sinh viên A
    mockVerifyKeycloakJwt.mockResolvedValueOnce({
      preferred_username: 'sinhvien_b',
      roles: ['sinhvien'],
      groups: ['Lớp/K11A2'],
    });
    mockFindRequestsByAttachment.mockResolvedValueOnce([
      {
        id: 'req-1',
        created_by: 'sinhvien_a',
        target_department: 'KETOAN',
        hidden_by_sender: false,
        hidden_by_receiver: false,
        attachment_url: '/api/upload/files/victim_doc.pdf',
      },
    ]);

    const studentRes = await request(app)
      .get('/api/upload/files/victim_doc.pdf')
      .set('Authorization', 'Bearer attacker-student-jwt');

    expect(studentRes.status).toBe(403);
    expect(studentRes.body.code).toBe('ATTACHMENT_FORBIDDEN');
    expect(mockGetObjectStream).not.toHaveBeenCalled();

    // 2. Cán bộ Ban CTSV cố đọc tệp thuộc đơn của Ban KETOAN
    mockVerifyKeycloakJwt.mockResolvedValueOnce({
      preferred_username: 'canbo_ctsv',
      roles: ['canbo'],
      groups: ['CTSV'],
    });
    mockFindRequestsByAttachment.mockResolvedValueOnce([
      {
        id: 'req-1',
        created_by: 'sinhvien_a',
        target_department: 'KETOAN',
        hidden_by_sender: false,
        hidden_by_receiver: false,
        attachment_url: '/api/upload/files/victim_doc.pdf',
      },
    ]);

    const staffRes = await request(app)
      .get('/api/upload/files/victim_doc.pdf')
      .set('Authorization', 'Bearer wrong-dept-staff-jwt');

    expect(staffRes.status).toBe(403);
    expect(staffRes.body.code).toBe('ATTACHMENT_FORBIDDEN');
    expect(mockGetObjectStream).not.toHaveBeenCalled();

    // 3. Sinh viên thường cố thăm dò tệp chưa gắn với đơn nào
    mockVerifyKeycloakJwt.mockResolvedValueOnce({
      preferred_username: 'sinhvien_b',
      roles: ['sinhvien'],
      groups: ['Lớp/K11A2'],
    });
    mockFindRequestsByAttachment.mockResolvedValueOnce([]);

    const orphanRes = await request(app)
      .get('/api/upload/files/unattached_temp.pdf')
      .set('Authorization', 'Bearer attacker-student-jwt');

    expect(orphanRes.status).toBe(403);
    expect(orphanRes.body.code).toBe('ATTACHMENT_FORBIDDEN');
    expect(mockGetObjectStream).not.toHaveBeenCalled();
  });

  it('[Anti-Signing-Oracle] POST /api/requests chặn HTTP 400 INVALID_ATTACHMENT_SIGNATURE khi gắn đường dẫn tệp không có chữ ký HMAC hoặc chữ ký giả', async () => {
    mockAuthUser = {
      preferred_username: 'sinhvien_b',
      roles: ['sinhvien'],
      groups: ['Lớp/K11A2'],
    };

    // Không kèm ?exp=&sig=
    const unsignedRes = await request(app)
      .post('/api/requests')
      .set('Authorization', 'Bearer valid-jwt')
      .send({
        title: 'Yêu cầu thử chiếm tệp người khác',
        description: 'Nội dung đủ 15 ký tự để vượt kiểm tra mô tả.',
        category: 'OTHER',
        target_department: 'CTSV',
        attachment_url: '/api/upload/files/victim_hocba.pdf',
      });
    expect(unsignedRes.status).toBe(400);
    expect(unsignedRes.body.code).toBe('INVALID_ATTACHMENT_SIGNATURE');
    expect(mockCreateRequest).not.toHaveBeenCalled();

    // Chữ ký HMAC giả mạo
    const forgedRes = await request(app)
      .post('/api/requests')
      .set('Authorization', 'Bearer valid-jwt')
      .send({
        title: 'Yêu cầu thử chữ ký giả mạo',
        description: 'Nội dung đủ 15 ký tự để vượt kiểm tra mô tả.',
        category: 'OTHER',
        target_department: 'CTSV',
        attachment_url: `/api/upload/files/victim_hocba.pdf?exp=9999999999&sig=${'a'.repeat(64)}`,
      });
    expect(forgedRes.status).toBe(400);
    expect(forgedRes.body.code).toBe('INVALID_ATTACHMENT_SIGNATURE');
    expect(mockCreateRequest).not.toHaveBeenCalled();
  });
});
