/** Lightweight app notification feed slice (toast mirror and future React toasts). */
import type { RootSliceSet } from './sliceTypes';

export type NotificationKind = 'info' | 'success' | 'error';

export interface AppNotification {
  id: string;
  message: string;
  kind: NotificationKind;
  createdAt: number;
}

export interface NotificationsState {
  items: AppNotification[];
}

export const initialNotificationsState: NotificationsState = { items: [] };

let notificationSequence = 0;

function nextNotificationId(): string {
  notificationSequence += 1;
  return `notification-${notificationSequence}`;
}

export interface NotificationsSlice {
  notifications: NotificationsState;
  pushNotification: (message: string, kind?: NotificationKind) => string;
  dismissNotification: (id: string) => void;
  clearNotifications: () => void;
}

export function createNotificationsSlice(set: RootSliceSet): NotificationsSlice {
  return {
    notifications: initialNotificationsState,
    pushNotification: (message, kind = 'info') => {
      const id = nextNotificationId();
      const item: AppNotification = { id, message, kind, createdAt: Date.now() };
      set((state) => ({
        notifications: { items: [...state.notifications.items, item].slice(-20) },
      }));
      return id;
    },
    dismissNotification: (id) =>
      set((state) => ({
        notifications: { items: state.notifications.items.filter((item) => item.id !== id) },
      })),
    clearNotifications: () => set({ notifications: { items: [] } }),
  };
}
