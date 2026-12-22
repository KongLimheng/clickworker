/** API-backed ERD payments/selections snapshot slice. */
import type { LegacyPurchase, LegacySelection } from '../../erd/map';
import type { RootSliceSet } from './sliceTypes';

export interface ErdState {
  selections: LegacySelection[];
  purchases: LegacyPurchase[];
  syncing: boolean;
  error: string | null;
  updatedAt: number | null;
}

export const initialErdState: ErdState = {
  selections: [],
  purchases: [],
  syncing: false,
  error: null,
  updatedAt: null,
};

export interface ErdSlice {
  erd: ErdState;
  setErd: (update: Partial<ErdState>) => void;
  setErdSelections: (rows: LegacySelection[]) => void;
  setErdPurchases: (rows: LegacyPurchase[]) => void;
  clearErdSnapshots: () => void;
}

export function createErdSlice(set: RootSliceSet): ErdSlice {
  return {
    erd: initialErdState,
    setErd: (update) => set((state) => ({ erd: { ...state.erd, ...update } })),
    setErdSelections: (rows) => set((state) => ({ erd: { ...state.erd, selections: rows } })),
    setErdPurchases: (rows) => set((state) => ({ erd: { ...state.erd, purchases: rows } })),
    clearErdSnapshots: () =>
      set((state) => ({
        erd: { ...state.erd, selections: [], purchases: [], error: null },
      })),
  };
}
