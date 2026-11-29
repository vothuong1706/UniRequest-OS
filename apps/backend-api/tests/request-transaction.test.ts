// SPDX-License-Identifier: Apache-2.0
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockClientQuery = vi.fn();
const mockClientRelease = vi.fn();
const mockPoolConnect = vi.fn();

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
    withTransaction: async <T>(
      fn: (txQuery: (text: string, params?: unknown[]) => Promise<unknown>) => Promise<T>
    ): Promise<T> => {
      const client = (await mockPoolConnect()) as {
        query: (text: string, params?: unknown[]) => Promise<unknown>;
        release: () => void;
      };
      try {
        await client.query('BEGIN');
        const res = await fn((text, params) => client.query(text, params));
        await client.query('COMMIT');
        return res;
      } catch (err) {
        await client.query('ROLLBACK');
        throw err;
      } finally {
        client.release();
      }
    },
  };
});

import {
  RequestAlreadyProcessedError,
  RequestService,
} from '../src/services/request-service.js';

describe('P0.1 - OLTP ACID Transaction & SHA-256 Audit Row Locking', () => {
  const service = new RequestService();
  const reqId = '11111111-1111-4111-8111-111111111111';

  beforeEach(() => {
    mockClientQuery.mockReset();
    mockClientRelease.mockReset();
    mockPoolConnect.mockReset();
    mockPoolConnect.mockResolvedValue({
      query: mockClientQuery,
      release: mockClientRelease,
    });
  });

  it('updateRequestStatus khóa dòng FOR UPDATE, cập nhật đơn và ghi audit SHA-256 trong cùng 1 transaction BEGIN/COMMIT', async () => {
    mockClientQuery
      .mockResolvedValueOnce({}) // BEGIN
      .mockResolvedValueOnce({ rows: [{ status: 'PENDING' }] }) // SELECT status FOR UPDATE
      .mockResolvedValueOnce({
        rows: [{ id: reqId, status: 'APPROVED', title: 'Đơn test' }],
      }) // UPDATE requests
      .mockResolvedValueOnce({ rows: [{ entry_hash: 'prev_abc', created_at: '2026-11-29T10:00:00Z' }] }) // SELECT latest audit
      .mockResolvedValueOnce({ rows: [{ id: 'audit-1', prev_hash: 'prev_abc', entry_hash: 'new_hash' }] }) // INSERT audit
      .mockResolvedValueOnce({}); // COMMIT

    const updated = await service.updateRequestStatus({
      id: reqId,
      fromStatus: 'PENDING',
      toStatus: 'APPROVED',
      reviewedBy: 'canbo',
      reviewerRoles: ['canbo'],
      reviewNote: 'Đồng ý phê duyệt',
      requirePending: true,
    });

    expect(updated?.status).toBe('APPROVED');
    const sqlCalls = mockClientQuery.mock.calls.map((c) => String(c[0]));
    expect(sqlCalls[0]).toBe('BEGIN');
    expect(sqlCalls[1]).toContain('FOR UPDATE');
    expect(sqlCalls[2]).toContain('UPDATE requests');
    expect(sqlCalls[4]).toContain('INSERT INTO request_audit_logs');
    expect(sqlCalls[5]).toBe('COMMIT');
    expect(mockClientRelease).toHaveBeenCalledTimes(1);
  });

  it('ném RequestAlreadyProcessedError và ROLLBACK khi 2 cán bộ duyệt đồng thời (dòng khóa đã không còn PENDING)', async () => {
    mockClientQuery
      .mockResolvedValueOnce({}) // BEGIN
      .mockResolvedValueOnce({ rows: [{ status: 'APPROVED' }] }) // SELECT status FOR UPDATE -> đã bị duyệt bởi luồng khác
      .mockResolvedValueOnce({}); // ROLLBACK

    await expect(
      service.updateRequestStatus({
        id: reqId,
        fromStatus: 'PENDING',
        toStatus: 'REJECTED',
        reviewedBy: 'canbo2',
        reviewerRoles: ['canbo'],
        reviewNote: 'Từ chối thử race condition',
        requirePending: true,
      })
    ).rejects.toBeInstanceOf(RequestAlreadyProcessedError);

    const sqlCalls = mockClientQuery.mock.calls.map((c) => String(c[0]));
    expect(sqlCalls).toEqual([
      'BEGIN',
      'SELECT status FROM requests WHERE id = $1 FOR UPDATE;',
      'ROLLBACK',
    ]);
    expect(mockClientRelease).toHaveBeenCalledTimes(1);
  });

  it('ROLLBACK toàn bộ UPDATE requests nếu bước INSERT request_audit_logs gặp lỗi DB (đảm bảo ACID Atomicity)', async () => {
    mockClientQuery
      .mockResolvedValueOnce({}) // BEGIN
      .mockResolvedValueOnce({ rows: [{ status: 'PENDING' }] }) // SELECT status FOR UPDATE
      .mockResolvedValueOnce({ rows: [{ id: reqId, status: 'APPROVED' }] }) // UPDATE requests
      .mockResolvedValueOnce({ rows: [] }) // SELECT latest audit
      .mockRejectedValueOnce(new Error('DB_WRITE_FAILED')) // INSERT audit fails
      .mockResolvedValueOnce({}); // ROLLBACK

    await expect(
      service.updateRequestStatus({
        id: reqId,
        fromStatus: 'PENDING',
        toStatus: 'APPROVED',
        reviewedBy: 'canbo',
        reviewerRoles: ['canbo'],
        requirePending: true,
      })
    ).rejects.toThrow('DB_WRITE_FAILED');

    const sqlCalls = mockClientQuery.mock.calls.map((c) => String(c[0]));
    expect(sqlCalls[0]).toBe('BEGIN');
    expect(sqlCalls[sqlCalls.length - 1]).toBe('ROLLBACK');
    expect(sqlCalls).not.toContain('COMMIT');
    expect(mockClientRelease).toHaveBeenCalledTimes(1);
  });

  it('recordAuditLog độc lập (từ Kestra SLA) tự khóa dòng FOR UPDATE trong Transaction trước khi đọc prev_hash', async () => {
    mockClientQuery
      .mockResolvedValueOnce({}) // BEGIN
      .mockResolvedValueOnce({ rows: [{ id: reqId }] }) // SELECT id FOR UPDATE
      .mockResolvedValueOnce({ rows: [] }) // SELECT latest audit
      .mockResolvedValueOnce({ rows: [{ id: 'audit-sla', prev_hash: 'GENESIS' }] }) // INSERT audit
      .mockResolvedValueOnce({}); // COMMIT

    const row = await service.recordAuditLog({
      requestId: reqId,
      actor: 'kestra-sla-watchdog',
      actorRoles: ['system'],
      action: 'SLA_WARNING',
      fromStatus: 'PENDING',
      toStatus: 'PENDING',
      note: 'Quá hạn SLA',
    });

    expect(row.prev_hash).toBe('GENESIS');
    const sqlCalls = mockClientQuery.mock.calls.map((c) => String(c[0]));
    expect(sqlCalls[0]).toBe('BEGIN');
    expect(sqlCalls[1]).toContain('FOR UPDATE');
    expect(sqlCalls[4]).toBe('COMMIT');
    expect(mockClientRelease).toHaveBeenCalledTimes(1);
  });
});
