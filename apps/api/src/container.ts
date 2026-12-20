import type { AppConfig } from '@repo/config';
import type { DatabaseClient } from '@repo/db';
import type { Logger } from '@repo/logger';
import type { Cache, Redis } from '@repo/redis';

import { createAdminRepository } from './modules/admin/admin.repository.js';
import { createAdminService } from './modules/admin/admin.service.js';
import { createApplicationsRepository } from './modules/applications/applications.repository.js';
import { createApplicationsService } from './modules/applications/applications.service.js';
import { createAtsRepository } from './modules/ats/ats.repository.js';
import { createAtsService } from './modules/ats/ats.service.js';
import { createAuditRepository } from './modules/audit/audit.repository.js';
import { createAuditService } from './modules/audit/audit.service.js';
import { createAuthRepository } from './modules/auth/auth.repository.js';
import { createAuthService } from './modules/auth/auth.service.js';
import { createBookmarksRepository } from './modules/bookmarks/bookmarks.repository.js';
import { createBookmarksService } from './modules/bookmarks/bookmarks.service.js';
import { createChatRepository } from './modules/chat/chat.repository.js';
import { createChatService } from './modules/chat/chat.service.js';
import { createHealthRepository } from './modules/health/health.repository.js';
import { createHealthService } from './modules/health/health.service.js';
import { createJobsRepository } from './modules/jobs/jobs.repository.js';
import { createJobsService } from './modules/jobs/jobs.service.js';
import { createMetaService } from './modules/meta/meta.service.js';
import { createPayoutsRepository } from './modules/payouts/payouts.repository.js';
import { createPayoutsService } from './modules/payouts/payouts.service.js';
import { createPurchasesRepository } from './modules/purchases/purchases.repository.js';
import { createPurchasesService, type PurchasesService } from './modules/purchases/purchases.service.js';
import { createResumesRepository } from './modules/resumes/resumes.repository.js';
import { createResumesService } from './modules/resumes/resumes.service.js';
import { createSelectionsRepository } from './modules/selections/selections.repository.js';
import { createSelectionsService } from './modules/selections/selections.service.js';
import { createUploadsRepository } from './modules/uploads/uploads.repository.js';
import { createUploadsService } from './modules/uploads/uploads.service.js';
import { createUsersRepository } from './modules/users/users.repository.js';
import { createUsersService } from './modules/users/users.service.js';
import { createSecurity } from './plugins/security.js';
import { createStorage } from './plugins/storage.js';

export interface ServicesDeps {
  config: AppConfig;
  db: DatabaseClient;
  cache: Cache;
  redis: Redis;
  logger: Logger;
}

export function createServices({ config, db, cache, redis, logger }: ServicesDeps) {
  const audit = createAuditService(createAuditRepository(db), logger);
  const users = createUsersService(createUsersRepository(db));
  const security = createSecurity(config);
  const auth = createAuthService({
    repo: createAuthRepository(db),
    users,
    security,
    audit,
    config,
    logger,
  });

  const jobs = createJobsService({ repo: createJobsRepository(db), users, cache, audit });

  let purchasesService: PurchasesService | null = null;
  function requirePurchases(): PurchasesService {
    if (!purchasesService) throw new Error('Purchases service is not initialised yet');
    return purchasesService;
  }

  const resumes = createResumesService({
    repo: createResumesRepository(db),
    users,
    audit,
    config,
    unlocks: {
      set: (employerId, resumeIds) => requirePurchases().unlockSet(employerId, resumeIds),
      has: (employerId, resumeId) => requirePurchases().hasActiveUnlock(employerId, resumeId),
      hasPending: (employerId, resumeId) => requirePurchases().hasPending(employerId, resumeId),
      freeLeft: (employerId) => requirePurchases().freeUnlocksLeft(employerId),
    },
    prices: {
      upsert: async (resume) => {
        await requirePurchases().registerResumePrice(resume);
      },
      cents: (resumeId) => requirePurchases().resumePriceCents(resumeId),
    },
  });

  purchasesService = createPurchasesService({
    repo: createPurchasesRepository(db),
    users,
    resumes,
    audit,
    config,
  });
  const purchases = requirePurchases();

  let payoutsService: ReturnType<typeof createPayoutsService> | null = null;
  function requirePayouts(): ReturnType<typeof createPayoutsService> {
    if (!payoutsService) throw new Error('Payouts service is not initialised yet');
    return payoutsService;
  }

  const uploads = createUploadsService({
    repo: createUploadsRepository(db),
    resumes,
    purchases,
    audit,
    storage: createStorage(config),
    config,
    logger,
    payoutOwnerForFile: (fileId) => requirePayouts().receiptOwnerId(fileId),
  });

  let applicationsService: ReturnType<typeof createApplicationsService> | null = null;
  function requireApplications(): ReturnType<typeof createApplicationsService> {
    if (!applicationsService) throw new Error('Applications service is not initialised yet');
    return applicationsService;
  }

  const ats = createAtsService({
    repo: createAtsRepository(db),
    jobs,
    resumes,
    purchases,
    users,
    audit,
    applications: {
      syncStageFromAts: (applicationId, stage, tx) =>
        requireApplications().syncStageFromAts(applicationId, stage, tx),
    },
  });

  applicationsService = createApplicationsService({
    repo: createApplicationsRepository(db),
    jobs,
    resumes,
    ats,
    audit,
    users,
    uploads,
  });
  const applications = requireApplications();

  const bookmarks = createBookmarksService({
    repo: createBookmarksRepository(db),
    resumes,
    purchases,
  });

  const selections = createSelectionsService({
    repo: createSelectionsRepository(db),
    resumes,
    purchases,
    audit,
  });

  const chat = createChatService({
    repo: createChatRepository(db),
    resumes,
    purchases,
    users,
    jobs,
    audit,
  });

  payoutsService = createPayoutsService({
    repo: createPayoutsRepository(db),
    users,
    resumes,
    purchases,
    uploads,
    audit,
    config,
  });
  const payouts = requirePayouts();

  const admin = createAdminService({
    repo: createAdminRepository(db),
    users,
    jobs,
    resumes,
    applications,
    purchases,
    payouts,
    audit,
    auth,
  });

  const meta = createMetaService();
  const health = createHealthService({
    repo: createHealthRepository(db),
    redis: { ping: () => redis.ping() },
    version: '0.1.0',
  });

  return {
    audit,
    users,
    security,
    auth,
    jobs,
    resumes,
    purchases,
    ats,
    applications,
    bookmarks,
    selections,
    chat,
    uploads,
    payouts,
    admin,
    meta,
    health,
  };
}

export type Services = ReturnType<typeof createServices>;
