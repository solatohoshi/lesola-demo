CREATE TABLE "MediaEditProposal" (
    "id" TEXT NOT NULL,
    "mediaItemId" TEXT NOT NULL,
    "submitterId" TEXT NOT NULL,
    "proposedData" JSONB NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "reviewedById" TEXT,
    "reviewedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MediaEditProposal_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "MediaEditProposal_status_createdAt_idx" ON "MediaEditProposal"("status", "createdAt");
CREATE INDEX "MediaEditProposal_mediaItemId_status_idx" ON "MediaEditProposal"("mediaItemId", "status");
CREATE INDEX "MediaEditProposal_submitterId_status_idx" ON "MediaEditProposal"("submitterId", "status");

ALTER TABLE "MediaEditProposal" ADD CONSTRAINT "MediaEditProposal_mediaItemId_fkey"
FOREIGN KEY ("mediaItemId") REFERENCES "MediaItem"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "MediaEditProposal" ADD CONSTRAINT "MediaEditProposal_submitterId_fkey"
FOREIGN KEY ("submitterId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "MediaEditProposal" ADD CONSTRAINT "MediaEditProposal_reviewedById_fkey"
FOREIGN KEY ("reviewedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
