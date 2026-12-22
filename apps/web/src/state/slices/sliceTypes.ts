import type { RootState } from '../root';

/** Setter/getter shapes used by root-store slice creators. */
export type RootSliceSet = (partial: Partial<RootState> | ((state: RootState) => Partial<RootState>)) => void;

export type RootSliceGet = () => RootState;
