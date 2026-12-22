/**
 * Bridge between the API-backed payments/selections and the remaining legacy
 * screens. API-backed resume IDs (UUIDs) go through the Selection/Payment API;
 * generated legacy IDs keep using the localStorage path untouched.
 */
import type { PaymentStatus, PurchaseDto, SelectionDto } from '@repo/contracts';

import { session } from '../auth/session';
import { api, type ClickworkerApi } from '../lib/api';
import { rootStore } from '../state/root';
import {
  apiErrorMessage,
  formatRemaining,
  hasApiCode,
  mapPurchaseToLegacy,
  mapSelectionToLegacy,
  paymentStatusLabel,
  remainingMs,
  type LegacyPurchase,
  type LegacySelection,
} from './map';
import { isApiBackedResumeId } from './resume-id';

/** The API namespaces the bridge needs; tests inject a small fake client. */
export type ErdApiClient = Pick<ClickworkerApi, 'selections' | 'purchases' | 'resumes' | 'ats'>;

export interface ErdSnapshotHooks {
  onSelections?: (rows: LegacySelection[]) => void;
  onPurchases?: (rows: LegacyPurchase[]) => void;
}

export interface ToggleSelectionInput {
  resumeId: string;
  /** Existing API selection id when the candidate is already selected. */
  selectionId?: string | null;
  /** Optional match score for the ATS candidate added on select. */
  score?: number | null;
  /** Defaults to true; D4 keeps the ATS pipeline separate from Selection. */
  addToPipeline?: boolean;
}

export type ToggleSelectionResult =
  | { outcome: 'selected'; selection: SelectionDto }
  | { outcome: 'removed' }
  | { outcome: 'needs-unlock' }
  | { outcome: 'error'; message: string; code?: string };

export type SelectionUpdateResult =
  | { outcome: 'updated'; selection: SelectionDto }
  | { outcome: 'needs-unlock' }
  | { outcome: 'error'; message: string; code?: string };

export interface ErdBridge {
  isApiResumeId(value: unknown): boolean;
  getQuote(resumeId: string): ReturnType<ErdApiClient['resumes']['quote']>;
  createKhqr(resumeId: string): ReturnType<ErdApiClient['purchases']['khqr']>;
  createFreePurchase(resumeId: string): ReturnType<ErdApiClient['purchases']['free']>;
  confirmPurchase(purchaseId: string, txnId: string): ReturnType<ErdApiClient['purchases']['confirm']>;
  getPurchase(purchaseId: string): ReturnType<ErdApiClient['purchases']['get']>;
  cancelPurchase(purchaseId: string): ReturnType<ErdApiClient['purchases']['cancel']>;
  toggleSelection(input: ToggleSelectionInput): Promise<ToggleSelectionResult>;
  hireSelection(selectionId: string): Promise<SelectionUpdateResult>;
  withdrawSelection(selectionId: string): Promise<SelectionUpdateResult>;
  syncSelections(): Promise<SelectionDto[]>;
  syncPurchases(): Promise<PurchaseDto[]>;
  refreshSnapshots(): Promise<void>;
  clearSnapshots(): void;
  paymentStatusLabel(status: PaymentStatus | null | undefined): string;
  remainingMs(expiresAt: string | null | undefined, now: number): number | null;
  formatRemaining(ms: number): string;
  errorMessage(error: unknown): string;
}

/** Returns the API error code when the failure carries one. */
function errorCode(error: unknown): string | undefined {
  if (typeof error !== 'object' || error === null || !('code' in error)) return undefined;
  const code = (error as { code: unknown }).code;
  return typeof code === 'string' ? code : undefined;
}

/** Idempotency key for KHQR/free purchase creation. */
function newIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `erd-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

/**
 * Builds the bridge around a client. Snapshot hooks receive legacy-mapped rows
 * so install glue can push them into the legacy globals.
 */
export function createErdBridge(client: ErdApiClient, hooks: ErdSnapshotHooks = {}): ErdBridge {
  const mapError = (error: unknown, fallback?: string) => apiErrorMessage(error, fallback);

  async function updateSelectionStatus(
    selectionId: string,
    status: 'HIRED' | 'WITHDRAWN',
  ): Promise<SelectionUpdateResult> {
    try {
      const { selection } = await client.selections.update(selectionId, { status });
      return { outcome: 'updated', selection };
    } catch (error) {
      if (hasApiCode(error, 'SELECTION_UNLOCK_REQUIRED')) return { outcome: 'needs-unlock' };
      const code = errorCode(error);
      return {
        outcome: 'error',
        message: mapError(error, 'Could not update the selection.'),
        ...(code ? { code } : {}),
      };
    }
  }

  const bridge: ErdBridge = {
    isApiResumeId: isApiBackedResumeId,

    getQuote: (resumeId) => client.resumes.quote(resumeId),

    createKhqr: (resumeId) => client.purchases.khqr(resumeId, newIdempotencyKey()),

    createFreePurchase: (resumeId) => client.purchases.free(resumeId, newIdempotencyKey()),

    confirmPurchase: (purchaseId, txnId) => client.purchases.confirm(purchaseId, txnId),

    getPurchase: (purchaseId) => client.purchases.get(purchaseId),

    cancelPurchase: (purchaseId) => client.purchases.cancel(purchaseId),

    async toggleSelection(input) {
      if (input.selectionId) {
        try {
          await client.selections.remove(input.selectionId);
          return { outcome: 'removed' };
        } catch (error) {
          return {
            outcome: 'error',
            message: mapError(error, 'Could not remove the selection.'),
            code: errorCode(error) ?? 'REQUEST_FAILED',
          };
        }
      }
      try {
        const { selection } = await client.selections.create(input.resumeId);
        if (input.addToPipeline !== false) {
          // Selection stays separate from pipeline stages (D4); the pipeline
          // entry is added like legacy does, best-effort so selection succeeds.
          try {
            await client.ats.add({
              resumeId: input.resumeId,
              stage: 'APPLIED',
              tag: 'Talent Board',
              ...(typeof input.score === 'number' ? { score: input.score } : {}),
            });
          } catch {
            // The candidate can still be added to the pipeline later.
          }
        }
        return { outcome: 'selected', selection };
      } catch (error) {
        if (hasApiCode(error, 'SELECTION_UNLOCK_REQUIRED')) return { outcome: 'needs-unlock' };
        return {
          outcome: 'error',
          message: mapError(error, 'Could not select this candidate.'),
          code: errorCode(error) ?? 'REQUEST_FAILED',
        };
      }
    },

    hireSelection: (selectionId) => updateSelectionStatus(selectionId, 'HIRED'),

    withdrawSelection: (selectionId) => updateSelectionStatus(selectionId, 'WITHDRAWN'),

    async syncSelections() {
      const { selections } = await client.selections.list();
      hooks.onSelections?.(selections.map((selection) => mapSelectionToLegacy(selection)));
      return selections;
    },

    async syncPurchases() {
      const purchases: PurchaseDto[] = [];
      for (let page = 1; page <= 10; page += 1) {
        const result = await client.purchases.mine({ page, limit: 100 });
        purchases.push(...result.data);
        if (page >= result.meta.totalPages) break;
      }
      hooks.onPurchases?.(purchases.map(mapPurchaseToLegacy));
      return purchases;
    },

    async refreshSnapshots() {
      await Promise.allSettled([bridge.syncSelections(), bridge.syncPurchases()]);
    },

    clearSnapshots() {
      hooks.onSelections?.([]);
      hooks.onPurchases?.([]);
    },

    paymentStatusLabel,
    remainingMs,
    formatRemaining,
    errorMessage: (error) => mapError(error),
  };

  return bridge;
}

/**
 * Installs `window.cwErdBridge`, keeps the legacy selection/purchase snapshots
 * in sync with the signed-in employer session, and clears them on logout.
 */
export function installLegacyErdBridge(client: ErdApiClient = api): void {
  if (window.cwErdBridge) return;

  let legacyReady = Boolean(window.legacyReady);
  let pendingSelections: LegacySelection[] | null = null;
  let pendingPurchases: LegacyPurchase[] | null = null;

  const applySelections = (rows: LegacySelection[]) => {
    rootStore.getState().setErdSelections(rows);
    if (typeof window.cwApplySelectionsSnapshot !== 'function') {
      pendingSelections = rows;
      return;
    }
    window.cwApplySelectionsSnapshot({ selections: rows });
  };
  const applyPurchases = (rows: LegacyPurchase[]) => {
    rootStore.getState().setErdPurchases(rows);
    if (typeof window.cwApplyPurchasesSnapshot !== 'function') {
      pendingPurchases = rows;
      return;
    }
    window.cwApplyPurchasesSnapshot({ purchases: rows });
  };

  const bridge = createErdBridge(client, {
    onSelections: applySelections,
    onPurchases: applyPurchases,
  });
  window.cwErdBridge = bridge;

  const flush = () => {
    legacyReady = true;
    if (pendingSelections) {
      window.cwApplySelectionsSnapshot?.({ selections: pendingSelections });
      pendingSelections = null;
    }
    if (pendingPurchases) {
      window.cwApplyPurchasesSnapshot?.({ purchases: pendingPurchases });
      pendingPurchases = null;
    }
  };
  if (legacyReady) flush();
  else window.addEventListener('legacy-ready', flush, { once: true });

  let lastSessionKey = '';
  const syncForSession = () => {
    const snapshot = session.getSnapshot();
    const user = snapshot.status === 'authenticated' ? snapshot.user : null;
    const key = user ? `${user.id}:${user.role}` : 'anonymous';
    if (key === lastSessionKey) return;
    lastSessionKey = key;
    if (user?.role === 'EMPLOYER') {
      rootStore.getState().setErd({ syncing: true, error: null });
      void bridge
        .refreshSnapshots()
        .then(() => {
          rootStore.getState().setErd({ syncing: false, updatedAt: Date.now(), error: null });
        })
        .catch((error: unknown) => {
          rootStore.getState().setErd({
            syncing: false,
            error: error instanceof Error ? error.message : 'Could not synchronize selections.',
          });
        });
      return;
    }
    rootStore.getState().clearErdSnapshots();
    rootStore.getState().setErd({ syncing: false, error: null });
    bridge.clearSnapshots();
  };

  syncForSession();
  session.subscribe(syncForSession);
}
