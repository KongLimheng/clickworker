import { z } from 'zod';

import {
  APPLICATION_STAGES,
  APPROVAL_STATUSES,
  BANKS,
  CHAT_SENDER_ROLES,
  FILE_KINDS,
  FILE_VISIBILITIES,
  JOB_STATUSES,
  JOB_TYPES,
  PAYMENT_STATUSES,
  PAYOUT_STATUSES,
  PIPELINE_STAGES,
  PURCHASE_STATUSES,
  RESUME_STATUSES,
  SALARY_PERIODS,
  SELECTION_STATUSES,
  USER_ROLES,
  USER_STATUSES,
  WORK_TYPES,
} from '../domain.js';
export const RoleSchema = z.enum(USER_ROLES);

export const UserStatusSchema = z.enum(USER_STATUSES);

export const WorkTypeSchema = z.enum(WORK_TYPES);

export const JobTypeSchema = z.enum(JOB_TYPES);

export const JobStatusSchema = z.enum(JOB_STATUSES);

export const SalaryPeriodSchema = z.enum(SALARY_PERIODS);

export const ApprovalStatusSchema = z.enum(APPROVAL_STATUSES);

export const ResumeStatusSchema = z.enum(RESUME_STATUSES);

export const ApplicationStageSchema = z.enum(APPLICATION_STAGES);

export const PipelineStageSchema = z.enum(PIPELINE_STAGES);

export const PurchaseStatusSchema = z.enum(PURCHASE_STATUSES);

export const PayoutStatusSchema = z.enum(PAYOUT_STATUSES);

export const PaymentStatusSchema = z.enum(PAYMENT_STATUSES);

export const SelectionStatusSchema = z.enum(SELECTION_STATUSES);

export const FileKindSchema = z.enum(FILE_KINDS);

export const FileVisibilitySchema = z.enum(FILE_VISIBILITIES);

export const ChatSenderRoleSchema = z.enum(CHAT_SENDER_ROLES);

export const BankSchema = z.enum(BANKS);
