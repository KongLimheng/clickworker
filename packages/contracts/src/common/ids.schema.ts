import { z } from 'zod';

export const IdSchema = z.string().trim().min(1, 'ID is required').max(64);

export const IdParamsSchema = z.object({ id: IdSchema });

export const IsoDateSchema = z.iso.datetime();

export const NullableIsoDateSchema = IsoDateSchema.nullable();
