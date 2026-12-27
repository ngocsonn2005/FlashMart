import axios from 'axios';
import type { ApiProblemDetails, AttributeValue } from '@/shared/types/api';

const vndFormatter = new Intl.NumberFormat('vi-VN', {
  style: 'currency',
  currency: 'VND',
  maximumFractionDigits: 0,
});

export function formatVnd(amount: number): string {
  return vndFormatter.format(amount);
}

export function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return iso;
  }
  return new Intl.DateTimeFormat('vi-VN', {
    dateStyle: 'short',
    timeStyle: 'medium',
  }).format(date);
}

export interface CountdownParts {
  totalMs: number;
  hours: string;
  minutes: string;
  seconds: string;
  expired: boolean;
}

export function getCountdownParts(targetIso: string, nowMs: number): CountdownParts {
  const targetMs = Date.parse(targetIso);
  const diff = Math.max(0, targetMs - nowMs);
  if (Number.isNaN(targetMs) || diff <= 0) {
    return { totalMs: 0, hours: '00', minutes: '00', seconds: '00', expired: true };
  }

  const totalSec = Math.floor(diff / 1000);
  const hours = Math.floor(totalSec / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  const seconds = totalSec % 60;

  return {
    totalMs: diff,
    hours: String(hours).padStart(2, '0'),
    minutes: String(minutes).padStart(2, '0'),
    seconds: String(seconds).padStart(2, '0'),
    expired: false,
  };
}

export function formatAttributes(attrs: Record<string, AttributeValue>): string {
  const entries = Object.entries(attrs).filter(([, v]) => v !== null && v !== undefined && String(v).trim() !== '');
  if (entries.length === 0) {
    return 'Standard';
  }
  return entries.map(([, v]) => String(v)).join(' / ');
}

export function calcDiscountPercent(originalPrice: number | null, currentPrice: number): number | null {
  if (!originalPrice || originalPrice <= currentPrice || originalPrice <= 0) {
    return null;
  }
  return Math.round(((originalPrice - currentPrice) / originalPrice) * 100);
}

export function extractApiErrorMessage(error: unknown, fallback = 'Đã xảy ra lỗi. Vui lòng thử lại.'): string {
  if (axios.isAxiosError<ApiProblemDetails>(error)) {
    const data = error.response?.data;
    if (data) {
      if (data.errors) {
        const firstFieldErrors = Object.values(data.errors).flat();
        if (firstFieldErrors.length > 0) {
          return firstFieldErrors.join(' ');
        }
      }
      if (data.detail) {
        return data.detail;
      }
      if (data.title) {
        return data.title;
      }
    }
    if (error.message) {
      return error.message;
    }
  } else if (error instanceof Error && error.message) {
    return error.message;
  }

  return fallback;
}

export async function signWebhookHmacSha256(rawPayload: string, secret: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sigBuffer = await crypto.subtle.sign('HMAC', key, enc.encode(rawPayload));
  const bytes = new Uint8Array(sigBuffer);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}
