/** Resume builder bridge status slice (no private resume data is stored here). */
import type { RootSliceSet } from './sliceTypes';

export interface ResumeState {
  saving: boolean;
  activeDraftId: string | null;
  lastSavedId: string | null;
  lastError: string | null;
  updatedAt: number | null;
}

export const initialResumeState: ResumeState = {
  saving: false,
  activeDraftId: null,
  lastSavedId: null,
  lastError: null,
  updatedAt: null,
};

export interface ResumeSlice {
  resume: ResumeState;
  setResumeState: (update: Partial<ResumeState>) => void;
  resetResumeState: () => void;
}

export function createResumeSlice(set: RootSliceSet): ResumeSlice {
  return {
    resume: initialResumeState,
    setResumeState: (update) => set((state) => ({ resume: { ...state.resume, ...update } })),
    resetResumeState: () => set({ resume: { ...initialResumeState } }),
  };
}
