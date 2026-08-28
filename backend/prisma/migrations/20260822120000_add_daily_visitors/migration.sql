CREATE TABLE "DailyVisitor" (
    "id" TEXT NOT NULL,
    "visitedOn" DATE NOT NULL,
    "visitorHash" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DailyVisitor_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "DailyVisitor_visitedOn_idx" ON "DailyVisitor"("visitedOn");

CREATE UNIQUE INDEX "DailyVisitor_visitedOn_visitorHash_key" ON "DailyVisitor"("visitedOn", "visitorHash");
