-- CreateEnum
CREATE TYPE "PaymentStatus" AS ENUM ('PENDING', 'PAID', 'EXPIRED', 'FAILED', 'REFUNDED');

-- CreateEnum
CREATE TYPE "SelectionStatus" AS ENUM ('SELECTED', 'HIRED', 'WITHDRAWN');

-- AlterTable
ALTER TABLE "Purchase" ADD COLUMN     "payment_id" TEXT;

-- CreateTable
CREATE TABLE "srv_resume_prices" (
    "resume_id" TEXT NOT NULL,
    "owner_id" TEXT NOT NULL,
    "price_cents" INTEGER NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "srv_resume_prices_pkey" PRIMARY KEY ("resume_id")
);

-- CreateTable
CREATE TABLE "srv_payments" (
    "id" TEXT NOT NULL,
    "ref" TEXT NOT NULL,
    "employer_id" TEXT NOT NULL,
    "resume_id" TEXT NOT NULL,
    "amount_cents" INTEGER NOT NULL,
    "status" "PaymentStatus" NOT NULL DEFAULT 'PENDING',
    "txn_id" TEXT,
    "expires_at" TIMESTAMP(3) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "srv_payments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "selections" (
    "id" TEXT NOT NULL,
    "resume_id" TEXT NOT NULL,
    "employer_id" TEXT NOT NULL,
    "status" "SelectionStatus" NOT NULL DEFAULT 'SELECTED',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "selections_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "srv_resume_prices_owner_id_idx" ON "srv_resume_prices"("owner_id");

-- CreateIndex
CREATE UNIQUE INDEX "srv_payments_ref_key" ON "srv_payments"("ref");

-- CreateIndex
CREATE UNIQUE INDEX "srv_payments_txn_id_key" ON "srv_payments"("txn_id");

-- CreateIndex
CREATE INDEX "srv_payments_employer_id_status_idx" ON "srv_payments"("employer_id", "status");

-- CreateIndex
CREATE INDEX "srv_payments_status_expires_at_idx" ON "srv_payments"("status", "expires_at");

-- CreateIndex
CREATE INDEX "srv_payments_resume_id_idx" ON "srv_payments"("resume_id");

-- CreateIndex
CREATE INDEX "selections_resume_id_idx" ON "selections"("resume_id");

-- CreateIndex
CREATE INDEX "selections_employer_id_status_idx" ON "selections"("employer_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "selections_employer_id_resume_id_key" ON "selections"("employer_id", "resume_id");

-- CreateIndex
CREATE UNIQUE INDEX "Purchase_payment_id_key" ON "Purchase"("payment_id");

-- AddForeignKey
ALTER TABLE "Purchase" ADD CONSTRAINT "Purchase_payment_id_fkey" FOREIGN KEY ("payment_id") REFERENCES "srv_payments"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "srv_resume_prices" ADD CONSTRAINT "srv_resume_prices_resume_id_fkey" FOREIGN KEY ("resume_id") REFERENCES "Resume"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "srv_resume_prices" ADD CONSTRAINT "srv_resume_prices_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "srv_payments" ADD CONSTRAINT "srv_payments_employer_id_fkey" FOREIGN KEY ("employer_id") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "srv_payments" ADD CONSTRAINT "srv_payments_resume_id_fkey" FOREIGN KEY ("resume_id") REFERENCES "srv_resume_prices"("resume_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "selections" ADD CONSTRAINT "selections_resume_id_fkey" FOREIGN KEY ("resume_id") REFERENCES "Resume"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "selections" ADD CONSTRAINT "selections_employer_id_fkey" FOREIGN KEY ("employer_id") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

