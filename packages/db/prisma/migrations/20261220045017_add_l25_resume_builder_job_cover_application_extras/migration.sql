-- AlterTable
ALTER TABLE "Application" ADD COLUMN     "cvFileId" TEXT,
ADD COLUMN     "skills" TEXT[] DEFAULT ARRAY[]::TEXT[];

-- AlterTable
ALTER TABLE "Job" ADD COLUMN     "coverUrl" TEXT;

-- AlterTable
ALTER TABLE "Resume" ADD COLUMN     "coverUrl" TEXT,
ADD COLUMN     "provinces" TEXT[] DEFAULT ARRAY[]::TEXT[];

-- CreateTable
CREATE TABLE "ResumeReference" (
    "id" TEXT NOT NULL,
    "resumeId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "position" TEXT,
    "phone" TEXT,
    "email" TEXT,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ResumeReference_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ResumeReference_resumeId_sortOrder_idx" ON "ResumeReference"("resumeId", "sortOrder");

-- CreateIndex
CREATE INDEX "Application_cvFileId_idx" ON "Application"("cvFileId");

-- AddForeignKey
ALTER TABLE "ResumeReference" ADD CONSTRAINT "ResumeReference_resumeId_fkey" FOREIGN KEY ("resumeId") REFERENCES "Resume"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Application" ADD CONSTRAINT "Application_cvFileId_fkey" FOREIGN KEY ("cvFileId") REFERENCES "FileAsset"("id") ON DELETE SET NULL ON UPDATE CASCADE;
