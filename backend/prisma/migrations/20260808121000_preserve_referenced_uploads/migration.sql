ALTER TABLE "UploadAsset" DROP CONSTRAINT "UploadAsset_ownerId_fkey";
ALTER TABLE "UploadAsset" ALTER COLUMN "ownerId" DROP NOT NULL;
ALTER TABLE "UploadAsset"
  ADD CONSTRAINT "UploadAsset_ownerId_fkey"
  FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
