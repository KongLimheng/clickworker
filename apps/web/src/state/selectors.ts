/** Pure derived selectors over the root store state. */
import type { RootState } from './root';

export const selectSession = (state: RootState) => state.session;
export const selectSessionStatus = (state: RootState) => state.session.status;
export const selectCurrentUser = (state: RootState) => state.session.user;
export const selectIsAuthenticated = (state: RootState) => state.session.status === 'authenticated';

export const selectJobs = (state: RootState) => state.jobs;
export const selectJobsView = (state: RootState) => state.jobs.view;
export const selectJobsTotal = (state: RootState) => state.jobs.total;
export const selectJobsSavedOnly = (state: RootState) => state.jobs.savedOnly;
export const selectJobsCount = (state: RootState) => state.jobs.jobs.length;
export const selectJobsHasMore = (state: RootState) => state.jobs.total > state.jobs.jobs.length;

export const selectChat = (state: RootState) => state.chat;
export const selectChatUnread = (state: RootState) => state.chat.unread;
export const selectChatHasUnread = (state: RootState) => state.chat.unread > 0;
export const selectChatInboxOpen = (state: RootState) => state.chat.inboxOpen;
export const selectChatTab = (state: RootState) => state.chat.tab;

export const selectResumeState = (state: RootState) => state.resume;
export const selectResumeSaving = (state: RootState) => state.resume.saving;

export const selectErdState = (state: RootState) => state.erd;
export const selectErdSelectionCount = (state: RootState) => state.erd.selections.length;
export const selectErdPurchaseCount = (state: RootState) => state.erd.purchases.length;
export const selectErdSelectedResumeIds = (state: RootState): string[] => {
  const ids = new Set<string>();
  for (const selection of state.erd.selections) {
    if (selection.status !== 'Withdrawn') ids.add(selection.resumeId);
  }
  return [...ids];
};

export const selectNotifications = (state: RootState) => state.notifications.items;
export const selectNotificationCount = (state: RootState) => state.notifications.items.length;
