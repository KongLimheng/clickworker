import type { SelectionDto, SelectionStatus } from '@repo/contracts';

import { ForbiddenError, NotFoundError, ValidationError } from '../../shared/errors.js';
import type { AuditContext } from '../../shared/pagination.js';
import type { Actor } from '../../shared/types.js';
import type { AuditService } from '../audit/audit.service.js';
import type { PurchasesService } from '../purchases/purchases.service.js';
import type { ResumesService } from '../resumes/resumes.service.js';
import type { SelectionRecord, SelectionsRepository } from './selections.repository.js';

export interface SelectionsServiceDeps {
  repo: SelectionsRepository;
  resumes: ResumesService;
  purchases: PurchasesService;
  audit: AuditService;
}

function serializeSelection(selection: SelectionRecord): SelectionDto {
  return {
    id: selection.id,
    resumeId: selection.resumeId,
    employerId: selection.employerId,
    status: selection.status,
    createdAt: selection.createdAt.toISOString(),
    updatedAt: selection.updatedAt.toISOString(),
  };
}

export function createSelectionsService({ repo, resumes, purchases, audit }: SelectionsServiceDeps) {
  async function requireSelectableResume(resumeId: string) {
    const resume = await resumes.getRecord(resumeId);
    if (!resume.published || resume.approval !== 'APPROVED' || resume.status === 'INACTIVE') {
      throw new NotFoundError('Resume not found');
    }
    return resume;
  }

  async function requireUnlocked(employerId: string, resumeId: string, action: string) {
    if (!(await purchases.hasActiveUnlock(employerId, resumeId))) {
      throw new ForbiddenError(`Unlock this resume before ${action} it`, 'SELECTION_UNLOCK_REQUIRED');
    }
  }

  async function requireOwned(actor: Actor, id: string): Promise<SelectionRecord> {
    const selection = await repo.findById(id);
    if (!selection) throw new NotFoundError('Selection not found');
    if (selection.employerId !== actor.id && actor.role !== 'ADMIN') {
      throw new ForbiddenError('You can only manage your own selections', 'SELECTION_OWNER_REQUIRED');
    }
    return selection;
  }

  return {
    async list(actor: Actor): Promise<{ selections: SelectionDto[] }> {
      const rows = await repo.listByEmployer(actor.id);
      return { selections: rows.map(serializeSelection) };
    },

    async create(actor: Actor, resumeId: string, context: AuditContext): Promise<SelectionDto> {
      await requireSelectableResume(resumeId);
      await requireUnlocked(actor.id, resumeId, 'selecting');

      const existing = await repo.findByEmployerResume(actor.id, resumeId);
      if (existing) {
        if (existing.status === 'WITHDRAWN') {
          const reactivated = await repo.update(existing.id, { status: 'SELECTED' });
          await audit.record({
            action: 'SELECTION_CREATED',
            entityType: 'Selection',
            entityId: reactivated.id,
            metadata: { resumeId, reactivated: true },
            context,
          });
          return serializeSelection(reactivated);
        }
        return serializeSelection(existing);
      }

      const created = await repo.create({
        employerId: actor.id,
        resumeId,
        status: 'SELECTED',
      });
      await audit.record({
        action: 'SELECTION_CREATED',
        entityType: 'Selection',
        entityId: created.id,
        metadata: { resumeId },
        context,
      });
      return serializeSelection(created);
    },

    async update(
      actor: Actor,
      id: string,
      status: SelectionStatus,
      context: AuditContext,
    ): Promise<SelectionDto> {
      const selection = await requireOwned(actor, id);
      if (selection.status === 'HIRED' && status !== 'HIRED') {
        throw new ValidationError('Hired selections cannot be changed', 'SELECTION_HIRED');
      }
      if (selection.status === status) return serializeSelection(selection);

      if (status === 'SELECTED' || status === 'HIRED') {
        await requireSelectableResume(selection.resumeId);
        await requireUnlocked(
          actor.id,
          selection.resumeId,
          status === 'HIRED' ? 'marking as hired' : 'selecting',
        );
      }

      const updated = await repo.transaction(async (tx) => {
        const row = await repo.update(id, { status }, tx);
        if (status === 'HIRED') {
          await resumes.markHired(selection.resumeId, tx);
        }
        return row;
      });

      await audit.record({
        action: 'SELECTION_UPDATED',
        entityType: 'Selection',
        entityId: id,
        metadata: { resumeId: selection.resumeId, from: selection.status, to: status },
        context,
      });
      return serializeSelection(updated);
    },

    async remove(actor: Actor, id: string, context: AuditContext): Promise<void> {
      const selection = await requireOwned(actor, id);
      if (selection.status === 'HIRED') {
        throw new ValidationError('Hired selections stay as a record', 'SELECTION_HIRED');
      }
      await repo.delete(id);
      await audit.record({
        action: 'SELECTION_REMOVED',
        entityType: 'Selection',
        entityId: id,
        metadata: { resumeId: selection.resumeId },
        context,
      });
    },
  };
}

export type SelectionsService = ReturnType<typeof createSelectionsService>;
