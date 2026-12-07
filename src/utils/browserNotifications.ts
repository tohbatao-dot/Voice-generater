/**
 * Web Notifications & Tab Title manager for background alert system
 */

let originalDocumentTitle = typeof document !== 'undefined' ? document.title : 'VoxCraft - Neural Studio';
let unreadTaskCount = 0;
let titleIntervalId: ReturnType<typeof setInterval> | null = null;

export function isNotificationSupported(): boolean {
  return typeof window !== 'undefined' && 'Notification' in window;
}

export function getNotificationPermission(): NotificationPermission | 'unsupported' {
  if (!isNotificationSupported()) return 'unsupported';
  return Notification.permission;
}

export async function requestNotificationPermission(): Promise<NotificationPermission | 'unsupported'> {
  if (!isNotificationSupported()) return 'unsupported';
  try {
    const permission = await Notification.requestPermission();
    return permission;
  } catch (err) {
    console.warn('Failed to request notification permission', err);
    return Notification.permission;
  }
}

/**
 * Fires a native desktop notification if user has granted permission.
 * Especially helpful when working in another tab or application.
 */
export function sendDesktopNotification(
  title: string,
  options: {
    body: string;
    tag?: string;
    onClick?: () => void;
  }
): Notification | null {
  if (!isNotificationSupported() || Notification.permission !== 'granted') {
    return null;
  }

  try {
    const notification = new Notification(title, {
      body: options.body,
      tag: options.tag || 'voxcraft-batch-notification',
      badge: '/favicon.ico',
      icon: '/favicon.ico',
      silent: false,
    });

    notification.onclick = () => {
      window.focus();
      if (options.onClick) {
        options.onClick();
      }
      notification.close();
    };

    return notification;
  } catch (err) {
    console.warn('Could not display desktop notification:', err);
    return null;
  }
}

/**
 * Updates the document title when user is on another tab to alert them visually.
 */
export function triggerTabAlert(taskTitle: string) {
  if (typeof document === 'undefined') return;

  unreadTaskCount += 1;
  const countStr = unreadTaskCount > 0 ? `(${unreadTaskCount}) ` : '';

  if (document.hidden) {
    if (titleIntervalId) clearInterval(titleIntervalId);

    let toggle = false;
    titleIntervalId = setInterval(() => {
      document.title = toggle
        ? `🔔 ${countStr}Batch Complete! · VoxCraft`
        : `⚡ Finished: ${taskTitle.slice(0, 20)} · VoxCraft`;
      toggle = !toggle;
    }, 1200);

    const onVisibilityChange = () => {
      if (!document.hidden) {
        resetTabAlert();
        document.removeEventListener('visibilitychange', onVisibilityChange);
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
  }
}

export function resetTabAlert() {
  unreadTaskCount = 0;
  if (titleIntervalId) {
    clearInterval(titleIntervalId);
    titleIntervalId = null;
  }
  if (typeof document !== 'undefined') {
    document.title = originalDocumentTitle;
  }
}

// Ensure default title is saved
if (typeof document !== 'undefined') {
  if (document.title && document.title.length > 0) {
    originalDocumentTitle = document.title;
  }
  window.addEventListener('focus', () => {
    resetTabAlert();
  });
}
