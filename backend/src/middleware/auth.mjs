import crypto from 'node:crypto';
import { config } from '../config.mjs';

function base64UrlEncode(input) {
  return Buffer.from(input)
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

function base64UrlDecode(input) {
  const padded = input.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (padded.length % 4)) % 4;
  return Buffer.from(padded + '='.repeat(padLen), 'base64').toString('utf8');
}

export function signToken(payload, expiresInSec = config.jwtExpiresInSec) {
  const header = { alg: 'HS256', typ: 'JWT' };
  const now = Math.floor(Date.now() / 1000);
  const body = { ...payload, iat: now, exp: now + expiresInSec };
  const encodedHeader = base64UrlEncode(JSON.stringify(header));
  const encodedPayload = base64UrlEncode(JSON.stringify(body));
  const signature = crypto
    .createHmac('sha256', config.jwtSecret)
    .update(`${encodedHeader}.${encodedPayload}`)
    .digest('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
  return `${encodedHeader}.${encodedPayload}.${signature}`;
}

export function verifyToken(token) {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [encodedHeader, encodedPayload, signature] = parts;
  const expected = crypto
    .createHmac('sha256', config.jwtSecret)
    .update(`${encodedHeader}.${encodedPayload}`)
    .digest('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
  if (signature.length !== expected.length) return null;
  if (!crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected))) {
    return null;
  }
  try {
    const payload = JSON.parse(base64UrlDecode(encodedPayload));
    if (payload.exp && payload.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }
    return payload;
  } catch {
    return null;
  }
}

export function extractBearerUser(req, store) {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) return null;
  const payload = verifyToken(authHeader.slice(7).trim());
  if (!payload) return null;
  if (payload.role === 'SUPER_ADMIN' && payload.sub === 'admin') {
    return { id: 0, real_name: '系统管理员', role: 'SUPER_ADMIN', auth_status: 2 };
  }
  const user = store.users.find((u) => u.id === payload.sub);
  return user || null;
}

export function requireAuth(ctx) {
  if (!ctx.user) {
    ctx.json(401, { code: 401, message: '未登录或登录态已过期' });
    return false;
  }
  return true;
}

export function requireCertified(ctx) {
  if (!requireAuth(ctx)) return false;
  if (ctx.user.role === 'SUPER_ADMIN') return true;
  if (ctx.user.auth_status !== 2) {
    ctx.json(403, { code: 403, message: '该功能仅对已通过学籍认证的校友开放，请先完成身份认证' });
    return false;
  }
  return true;
}

export function requireAdmin(ctx) {
  if (!requireAuth(ctx)) return false;
  if (ctx.user.role !== 'SUPER_ADMIN' && ctx.user.role !== 'ORG_ADMIN') {
    ctx.json(403, { code: 403, message: '需要管理员权限' });
    return false;
  }
  return true;
}
