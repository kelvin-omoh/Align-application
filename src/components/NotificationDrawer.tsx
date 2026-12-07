import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Bell,
  BellRing,
  Check,
  CheckCheck,
  Clock,
  Plane,
  ShieldCheck,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';

export interface ExecutiveAlert {
  id: string;
  title: string;
  body: string;
  timeLabel: string;
  kind: 'briefing' | 'aviation' | 'system';
  read: boolean;
}

export interface NotificationPrefs {
  briefingReminders: boolean;
  aviationAlerts: boolean;
  eveningDigest: boolean;
}

interface NotificationDrawerProps {
  open: boolean;
  onClose: () => void;
  alerts: ExecutiveAlert[];
  prefs: NotificationPrefs;
  isIosDevice: boolean;
  isInstalledPwa: boolean;
  isSignedIn: boolean;
  onUpdatePrefs: (patch: Partial<NotificationPrefs>) => void;
  onMarkRead: (id: string) => void;
  onMarkAllRead: () => void;
  onDismiss: (id: string) => void;
  onTriggerTestAlert: () => Promise<void>;
}

export const NotificationDrawer: React.FC<NotificationDrawerProps> = ({
  open,
  onClose,
  alerts,
  prefs,
  isIosDevice,
  isInstalledPwa,
  isSignedIn,
  onUpdatePrefs,
  onMarkRead,
  onMarkAllRead,
  onDismiss,
  onTriggerTestAlert,
}) => {
  const [permission, setPermission] = useState<string>(() => {
    if (typeof window === 'undefined') return 'unsupported';
    if (!('Notification' in window) || !window.isSecureContext) {
      return window.localStorage.getItem('align_inapp_alerts') === '1'
        ? 'in-app'
        : 'unsupported';
    }
    return Notification.permission;
  });
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const unreadCount = alerts.filter((a) => !a.read).length;

  const sendTestAlert = async (): Promise<boolean> => {
    try {
      await onTriggerTestAlert();
      setStatusMessage(
        isSignedIn
          ? 'A server push test was sent to this device. Scheduled reminders can reach it while ALIGN is closed.'
          : 'Test alert sent. Sign in to receive reminders while ALIGN is closed.'
      );
      return true;
    } catch (error) {
      setStatusMessage(
        error instanceof Error ? error.message : 'Could not enable device notifications.'
      );
      return false;
    }
  };

  const requestPushPermission = async () => {
    setStatusMessage(null);
    if (isIosDevice && !isInstalledPwa) {
      setStatusMessage(
        'On iPhone, install ALIGN on your Home Screen first. Device notifications need iOS 16.4 or later.'
      );
      return;
    }

    const supportsNativePush =
      typeof window !== 'undefined' &&
      'Notification' in window &&
      window.isSecureContext;

    if (!supportsNativePush) {
      try {
        window.localStorage.setItem('align_inapp_alerts', '1');
      } catch {
        // ignore
      }
      setPermission('in-app');
      setStatusMessage(
        'In-app alerts are available, but this browser cannot show device notifications. Scheduled reminders only run while ALIGN is open.'
      );
      return;
    }

    try {
      if (isSignedIn) {
        if (await sendTestAlert()) {
          setPermission('granted');
        } else {
          setPermission(Notification.permission);
        }
        return;
      }

      const res = await Notification.requestPermission();
      setPermission(res);
      if (res === 'granted') {
        await sendTestAlert();
      } else if (res === 'denied') {
        setStatusMessage(
          'Notifications are blocked. Allow them in iPhone Settings → Notifications → ALIGN.'
        );
      } else {
        setStatusMessage('Permission prompt was dismissed. Tap Enable anytime to try again.');
      }
    } catch (error) {
      setStatusMessage(
        error instanceof Error
          ? error.message
          : 'Could not request device notifications. In-app alerts remain available while ALIGN is open.'
      );
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="modal-backdrop"
          style={{ alignItems: 'flex-start', paddingTop: 24 }}
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, y: -18, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -14, scale: 0.96 }}
            transition={{ type: 'spring', stiffness: 400, damping: 30 }}
            className="modal-card"
            style={{
              maxWidth: 480,
              maxHeight: '88vh',
              overflowY: 'auto',
              padding: 20,
            }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 8,
                marginBottom: 14,
              }}
            >
              <div style={{ flex: 1, minWidth: 0 }}>
                <span className="section-kicker">
                  <BellRing size={12} /> Alerts
                </span>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 6,
                    marginTop: 2,
                    flexWrap: 'wrap',
                  }}
                >
                  <h3
                    style={{
                      fontFamily: 'var(--font-display)',
                      fontSize: '1.1rem',
                      fontWeight: 800,
                      lineHeight: 1.15,
                    }}
                  >
                    Notifications
                  </h3>
                  {unreadCount > 0 && (
                    <span
                      style={{
                        fontFamily: 'var(--font-mono)',
                        fontSize: '0.64rem',
                        color: 'var(--ink-on-lemon)',
                        background: 'var(--lemon)',
                        padding: '2px 6px',
                        borderRadius: 999,
                        fontWeight: 800,
                      }}
                    >
                      {unreadCount}
                    </span>
                  )}
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
                {unreadCount > 0 && (
                  <button
                    type="button"
                    className="btn-ghost"
                    style={{ padding: '6px 9px', fontSize: '0.72rem', whiteSpace: 'nowrap' }}
                    onClick={onMarkAllRead}
                  >
                    <CheckCheck size={13} /> Clear
                  </button>
                )}
                <motion.button
                  whileTap={{ scale: 0.88 }}
                  type="button"
                  className="btn-icon"
                  style={{ flexShrink: 0 }}
                  onClick={onClose}
                  aria-label="Close notifications"
                >
                  <X size={16} />
                </motion.button>
              </div>
            </div>

            {/* Device Push Permission Card */}
            <div
              style={{
                padding: '12px 14px',
                borderRadius: 16,
                background: 'var(--lemon-tint)',
                border: '1px solid var(--lemon-border)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 10,
                marginBottom: 14,
                flexWrap: 'wrap',
              }}
            >
              <div style={{ flex: '1 1 180px' }}>
                <div
                  style={{
                    fontSize: '0.84rem',
                    fontWeight: 700,
                    display: 'flex',
                    alignItems: 'center',
                    gap: 6,
                    color: 'var(--ink-primary)',
                  }}
                >
                  <ShieldCheck size={14} style={{ color: 'var(--lemon)' }} />
                  Device Notifications
                </div>
                <div style={{ fontSize: '0.74rem', color: 'var(--ink-secondary)', marginTop: 2 }}>
                  {statusMessage
                    ? statusMessage
                    : permission === 'granted'
                    ? isSignedIn
                      ? 'Permission granted. Enable a test alert to register this device for background reminders.'
                      : 'Permission granted. Sign in to enable reminders while ALIGN is closed.'
                    : permission === 'in-app'
                    ? 'In-app alerts only. Scheduled reminders need ALIGN to stay open.'
                    : permission === 'denied'
                    ? 'Blocked in browser settings. Enable notifications in site settings.'
                    : isSignedIn
                      ? 'Allow notifications to receive reminders while ALIGN is closed.'
                      : 'Sign in and allow notifications to receive reminders while ALIGN is closed.'}
                </div>
              </div>

              {permission === 'granted' ? (
                <motion.button
                  whileTap={{ scale: 0.94 }}
                  type="button"
                  className="btn-ghost"
                  style={{ padding: '7px 12px', fontSize: '0.75rem' }}
                  onClick={sendTestAlert}
                >
                  <Sparkles size={13} style={{ color: 'var(--lemon)' }} /> Test Alert
                </motion.button>
              ) : permission !== 'in-app' ? (
                <motion.button
                  whileTap={{ scale: 0.94 }}
                  type="button"
                  className="btn-lemon"
                  style={{ padding: '7px 14px', fontSize: '0.76rem' }}
                  onClick={requestPushPermission}
                >
                  <Bell size={13} /> Enable
                </motion.button>
              ) : null}
            </div>

            {/* Alert Feed */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
              {alerts.length === 0 ? (
                <div
                  style={{
                    textAlign: 'center',
                    padding: '28px 12px',
                    color: 'var(--ink-muted)',
                    fontSize: '0.86rem',
                  }}
                >
                  No notifications right now.
                </div>
              ) : (
                <AnimatePresence initial={false}>
                  {alerts.map((alert) => (
                    <motion.div
                      key={alert.id}
                      layout
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, x: 28, scale: 0.96 }}
                      transition={{ type: 'spring', stiffness: 420, damping: 30 }}
                      className={`movement-card ${alert.read ? 'completed' : ''}`}
                      style={{
                        padding: '12px 13px',
                        borderColor: !alert.read ? 'var(--lemon-border)' : undefined,
                      }}
                    >
                    <div
                      style={{
                        width: 34,
                        height: 34,
                        borderRadius: 11,
                        background: !alert.read ? 'var(--lemon-tint-strong)' : 'var(--glass-subtle-bg)',
                        color: !alert.read ? 'var(--lemon)' : 'var(--ink-muted)',
                        display: 'grid',
                        placeItems: 'center',
                        flexShrink: 0,
                      }}
                    >
                      {alert.kind === 'aviation' ? (
                        <Plane size={15} />
                      ) : alert.kind === 'briefing' ? (
                        <Clock size={15} />
                      ) : (
                        <Sparkles size={15} />
                      )}
                    </div>

                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: 6,
                        }}
                      >
                        <span style={{ fontWeight: 700, fontSize: '0.88rem' }}>
                          {alert.title}
                        </span>
                        <span
                          style={{
                            fontFamily: 'var(--font-mono)',
                            fontSize: '0.68rem',
                            color: 'var(--lemon)',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {alert.timeLabel}
                        </span>
                      </div>
                      <p
                        style={{
                          fontSize: '0.78rem',
                          color: 'var(--ink-secondary)',
                          marginTop: 3,
                          lineHeight: 1.4,
                        }}
                      >
                        {alert.body}
                      </p>
                    </div>

                    <div style={{ display: 'flex', gap: 4 }}>
                      {!alert.read && (
                        <button
                          type="button"
                          className="btn-icon"
                          style={{ width: 28, height: 28 }}
                          onClick={() => onMarkRead(alert.id)}
                          title="Mark read"
                        >
                          <Check size={12} />
                        </button>
                      )}
                      <button
                        type="button"
                        className="btn-icon"
                        style={{ width: 28, height: 28 }}
                        onClick={() => onDismiss(alert.id)}
                        title="Dismiss"
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  </motion.div>
                  ))}
                </AnimatePresence>
              )}
            </div>

            {/* Alert Preference Switches */}
            <div
              style={{
                marginTop: 18,
                paddingTop: 14,
                borderTop: '1px solid var(--border-subtle)',
                display: 'flex',
                flexDirection: 'column',
                gap: 10,
              }}
            >
              <span className="field-label" style={{ marginBottom: 2 }}>
                Alert Channels
              </span>

              {(
                [
                  {
                    key: 'briefingReminders',
                    label: 'Upcoming task reminders',
                  },
                  {
                    key: 'aviationAlerts',
                    label: 'Trip departure reminders',
                  },
                  {
                    key: 'eveningDigest',
                    label: 'Daily summary',
                  },
                ] as { key: keyof NotificationPrefs; label: string }[]
              ).map((item) => (
                <label
                  key={item.key}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 10,
                    fontSize: '0.82rem',
                    color: 'var(--ink-secondary)',
                    cursor: 'pointer',
                  }}
                >
                  <span>{item.label}</span>
                  <input
                    type="checkbox"
                    checked={prefs[item.key]}
                    onChange={(e) => onUpdatePrefs({ [item.key]: e.target.checked })}
                    style={{ accentColor: 'var(--lemon)', width: 16, height: 16 }}
                  />
                </label>
              ))}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
