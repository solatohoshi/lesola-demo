CREATE TABLE "UploadAsset" (
  "id" TEXT NOT NULL,
  "ownerId" TEXT NOT NULL,
  "folder" TEXT NOT NULL,
  "fileName" TEXT NOT NULL,
  "contentType" TEXT NOT NULL,
  "byteSize" INTEGER NOT NULL,
  "width" INTEGER NOT NULL,
  "height" INTEGER NOT NULL,
  "frameCount" INTEGER NOT NULL DEFAULT 1,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "UploadAsset_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "UploadAsset_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "UploadAsset_byteSize_check" CHECK ("byteSize" > 0),
  CONSTRAINT "UploadAsset_dimensions_check" CHECK ("width" > 0 AND "height" > 0),
  CONSTRAINT "UploadAsset_frameCount_check" CHECK ("frameCount" > 0)
);

CREATE UNIQUE INDEX "UploadAsset_folder_fileName_key" ON "UploadAsset"("folder", "fileName");
CREATE INDEX "UploadAsset_ownerId_createdAt_idx" ON "UploadAsset"("ownerId", "createdAt");
