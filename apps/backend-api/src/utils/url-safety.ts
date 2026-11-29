// SPDX-License-Identifier: Apache-2.0
import net from 'node:net';

const MAX_PUSH_ENDPOINT_LENGTH = 2048;
const BLOCKED_HOST_SUFFIXES = [
  '.local',
  '.internal',
  '.localhost',
  '.localdomain',
  '.lan',
  '.home',
  '.arpa',
];

/**
 * Kiểm tra địa chỉ Web Push Endpoint có phải HTTPS công khai hợp lệ hay không.
 * Chặn Blind SSRF vào mạng nội bộ Docker (kestra, postgres, minio, keycloak, kong, ollama),
 * localhost, dải IP private/loopback/link-local và các cổng không phải HTTPS 443.
 */
export function isSafePublicPushEndpoint(endpoint: unknown): boolean {
  if (typeof endpoint !== 'string') {
    return false;
  }
  const trimmed = endpoint.trim();
  if (!trimmed || trimmed.length > MAX_PUSH_ENDPOINT_LENGTH) {
    return false;
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return false;
  }

  if (parsed.protocol !== 'https:') {
    return false;
  }

  if (parsed.username || parsed.password) {
    return false;
  }

  if (parsed.port !== '' && parsed.port !== '443') {
    return false;
  }

  const rawHost = parsed.hostname.toLowerCase().replace(/\.$/, '');
  if (!rawHost) {
    return false;
  }

  // Gỡ ngoặc vuông cho địa chỉ IPv6 dạng [::1]
  const unbracketed =
    rawHost.startsWith('[') && rawHost.endsWith(']')
      ? rawHost.slice(1, -1)
      : rawHost;

  // Chặn toàn bộ IP literal (IPv4, IPv6, IPv4-mapped IPv6, decimal/hex/octal sau chuẩn hóa URL)
  if (net.isIP(unbracketed) !== 0) {
    return false;
  }

  // Yêu cầu tên miền công khai có ít nhất 1 dấu chấm (chặn localhost, kestra, postgres, minio...)
  if (!unbracketed.includes('.')) {
    return false;
  }

  if (BLOCKED_HOST_SUFFIXES.some((suffix) => unbracketed.endsWith(suffix))) {
    return false;
  }

  return true;
}
