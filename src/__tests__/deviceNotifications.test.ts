import { afterEach, describe, expect, it, vi } from 'vitest';
import { showDeviceNotification } from '../lib/deviceNotifications';

const originalServiceWorker = Object.getOwnPropertyDescriptor(navigator, 'serviceWorker');

afterEach(() => {
  vi.unstubAllGlobals();
  if (originalServiceWorker) {
    Object.defineProperty(navigator, 'serviceWorker', originalServiceWorker);
  } else {
    Reflect.deleteProperty(navigator, 'serviceWorker');
  }
});

describe('device notifications', () => {
  it('uses the service worker notification API when available', async () => {
    const showNotification = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'serviceWorker', {
      configurable: true,
      value: {
        ready: Promise.resolve({ showNotification }),
      },
    });
    vi.stubGlobal('Notification', { permission: 'granted' });

    await showDeviceNotification('ALIGN Alert', 'Device notifications are working.');

    expect(showNotification).toHaveBeenCalledWith(
      'ALIGN Alert',
      expect.objectContaining({
        body: 'Device notifications are working.',
        icon: '/icon-192.png',
      })
    );
  });
});
