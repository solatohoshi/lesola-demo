import { Prisma, type OutboxEvent } from "@prisma/client";
import { z } from "zod";
import { prisma } from "../config/prisma.js";

const newArticlePayloadSchema = z.object({ postId: z.string().min(1), title: z.string().min(1).max(240) });

export async function enqueueNewArticle(tx: Prisma.TransactionClient, post: { id: string; title: string }) {
  await tx.outboxEvent.upsert({
    where: { dedupeKey: `new-article:${post.id}` },
    update: {},
    create: {
      type: "NEW_ARTICLE_FANOUT",
      dedupeKey: `new-article:${post.id}`,
      payload: { postId: post.id, title: post.title }
    }
  });
}

async function claimEvent() {
  const rows = await prisma.$queryRaw<OutboxEvent[]>(Prisma.sql`
    UPDATE "OutboxEvent"
    SET status = 'processing', "lockedAt" = NOW(), attempts = attempts + 1, "updatedAt" = NOW()
    WHERE id = (
      SELECT id FROM "OutboxEvent"
      WHERE (status = 'pending' OR (status = 'processing' AND "lockedAt" < NOW() - INTERVAL '10 minutes'))
        AND "availableAt" <= NOW()
      ORDER BY "availableAt", "createdAt"
      FOR UPDATE SKIP LOCKED
      LIMIT 1
    )
    RETURNING *
  `);
  return rows[0] ?? null;
}

async function handleEvent(event: OutboxEvent) {
  if (event.type !== "NEW_ARTICLE_FANOUT") throw new Error(`Unsupported outbox event type: ${event.type}`);
  const payload = newArticlePayloadSchema.parse(event.payload);
  const users = await prisma.user.findMany({ where: { notifyNewArticles: true }, select: { id: true } });
  if (!users.length) return;
  await prisma.notification.createMany({
    data: users.map((user) => ({
      userId: user.id,
      type: "NEW_ARTICLE" as const,
      message: `New article: ${payload.title}`,
      linkNewsPostId: payload.postId,
      dedupeKey: `new-article:${payload.postId}:${user.id}`
    })),
    skipDuplicates: true
  });
}

export async function processOutboxBatch(limit = 20) {
  let processed = 0;
  for (let index = 0; index < limit; index += 1) {
    const event = await claimEvent();
    if (!event) break;
    try {
      await handleEvent(event);
      await prisma.outboxEvent.update({
        where: { id: event.id },
        data: { status: "processed", processedAt: new Date(), lockedAt: null, lastError: null }
      });
      processed += 1;
    } catch (error) {
      const terminal = event.attempts >= 10;
      const delaySeconds = Math.min(3600, 2 ** Math.min(event.attempts, 10) * 5);
      await prisma.outboxEvent.update({
        where: { id: event.id },
        data: {
          status: terminal ? "failed" : "pending",
          lockedAt: null,
          availableAt: new Date(Date.now() + delaySeconds * 1000),
          lastError: (error instanceof Error ? error.message : String(error)).slice(0, 2000)
        }
      });
    }
  }
  return processed;
}

export function startOutboxWorker(pollMs: number, batchSize: number) {
  let running = false;
  const run = async () => {
    if (running) return;
    running = true;
    try {
      await processOutboxBatch(batchSize);
    } catch (error) {
      console.error(JSON.stringify({ level: "error", event: "outbox_worker_error", message: error instanceof Error ? error.message : String(error) }));
    } finally {
      running = false;
    }
  };
  void run();
  const timer = setInterval(() => void run(), pollMs);
  timer.unref();
  return () => clearInterval(timer);
}
