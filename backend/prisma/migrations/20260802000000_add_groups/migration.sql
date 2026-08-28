ALTER TABLE "ForumCategory"
ADD COLUMN "status" TEXT NOT NULL DEFAULT 'approved',
ADD COLUMN "suggestedById" TEXT;

ALTER TABLE "ForumCategory"
ADD CONSTRAINT "ForumCategory_suggestedById_fkey"
FOREIGN KEY ("suggestedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TABLE "GroupFollow" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "categoryId" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "GroupFollow_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "GroupFollow_userId_categoryId_key" ON "GroupFollow"("userId", "categoryId");
CREATE INDEX "GroupFollow_categoryId_idx" ON "GroupFollow"("categoryId");

ALTER TABLE "GroupFollow"
ADD CONSTRAINT "GroupFollow_userId_fkey"
FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "GroupFollow"
ADD CONSTRAINT "GroupFollow_categoryId_fkey"
FOREIGN KEY ("categoryId") REFERENCES "ForumCategory"("id") ON DELETE CASCADE ON UPDATE CASCADE;
