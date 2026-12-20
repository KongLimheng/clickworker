import type { ErdBridge } from './bridge';
import type { LegacyPurchase, LegacySelection } from './map';

/** Browser globals shared between the React ERD bridge and legacy scripts. */
declare global {
  interface Window {
    cwErdBridge?: ErdBridge;
    cwApplySelectionsSnapshot?: (payload: { selections: LegacySelection[] }) => void;
    cwApplyPurchasesSnapshot?: (payload: { purchases: LegacyPurchase[] }) => void;
    cwOnErdSnapshotApplied?: (kind: 'selections' | 'purchases') => void;
  }
}

export {};
