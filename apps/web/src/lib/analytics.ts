import type { AnalyticsEventName } from '@livelearn/shared';

/** Adapter analytics (chỗ thay bằng Adjust SDK). Lỗi gửi không bao giờ ảnh hưởng người dùng. */
export function track(name: AnalyticsEventName) {
  if (typeof window === 'undefined') return;
  void fetch('/api/analytics/events', {
    method: 'POST',
    credentials: 'include',
    keepalive: true,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, path: window.location.pathname.slice(0, 200) }),
  }).catch(() => undefined);
}
