import { Router } from "express";
import { z } from "zod";
import { prisma } from "../../config/prisma.js";
import { requireAuth, requireCapability } from "../../middleware/auth.js";
import { asyncHandler, getRouteParam, HttpError } from "../../utils/http.js";
import { optionalNullableHttpUrlSchema } from "../../utils/validation.js";

export const peopleRouter = Router();
export const adminPeopleRouter = Router();

// ─── Public routes ────────────────────────────────────────────────────────────

peopleRouter.get(
  "/",
  asyncHandler(async (req, res) => {
    const { q } = z.object({ q: z.string().trim().min(1).optional() }).parse(req.query);

    const people = await prisma.person.findMany({
      where: q ? { name: { contains: q, mode: "insensitive" } } : undefined,
      orderBy: { name: "asc" },
      take: 50,
      include: {
        _count: { select: { credits: { where: { mediaItem: { pending: false } } } } }
      }
    });

    res.json({ people });
  })
);

peopleRouter.get(
  "/:id",
  asyncHandler(async (req, res) => {
    const person = await prisma.person.findUnique({
      where: { id: getRouteParam(req, "id") },
      include: {
        credits: {
          where: { mediaItem: { pending: false } },
          orderBy: [{ mediaItem: { releaseYear: "desc" } }, { billingOrder: "asc" }],
          include: {
            mediaItem: {
              select: {
                id: true,
                title: true,
                type: true,
                coverImageUrl: true,
                releaseYear: true,
                country: true,
                _count: { select: { ratings: true, reviews: true } }
              }
            }
          }
        }
      }
    });

    if (!person) throw new HttpError(404, "Person not found");

    res.json({ person });
  })
);

// ─── Admin routes ─────────────────────────────────────────────────────────────

adminPeopleRouter.use(requireAuth, requireCapability("people:manage"));

const personSchema = z.object({
  name: z.string().trim().min(1).max(240),
  bio: z.string().max(4000).nullable().optional(),
  photoUrl: optionalNullableHttpUrlSchema,
  country: z.string().max(100).nullable().optional(),
  birthYear: z.number().int().nullable().optional(),
  deathYear: z.number().int().nullable().optional()
});

adminPeopleRouter.get(
  "/",
  asyncHandler(async (_req, res) => {
    const people = await prisma.person.findMany({
      orderBy: { name: "asc" },
      include: { _count: { select: { credits: true } } }
    });
    res.json({ people });
  })
);

adminPeopleRouter.post(
  "/",
  asyncHandler(async (req, res) => {
    const input = personSchema.parse(req.body);
    const person = await prisma.person.create({ data: input });
    res.status(201).json({ person });
  })
);

adminPeopleRouter.patch(
  "/:id",
  asyncHandler(async (req, res) => {
    const input = personSchema.partial().parse(req.body);
    const person = await prisma.person.update({
      where: { id: getRouteParam(req, "id") },
      data: input
    });
    res.json({ person });
  })
);

adminPeopleRouter.delete(
  "/:id",
  asyncHandler(async (req, res) => {
    await prisma.person.delete({ where: { id: getRouteParam(req, "id") } });
    res.json({ ok: true });
  })
);

// ─── Credits sub-resource (admin) ────────────────────────────────────────────

const creditSchema = z.object({
  personId: z.string().min(1),
  role: z.string().min(1).max(80),
  character: z.string().max(240).nullable().optional(),
  billingOrder: z.number().int().default(0)
});

adminPeopleRouter.post(
  "/credits/:mediaItemId",
  asyncHandler(async (req, res) => {
    const mediaItemId = getRouteParam(req, "mediaItemId");
    const input = creditSchema.parse(req.body);
    const credit = await prisma.mediaCredit.create({
      data: { mediaItemId, ...input },
      include: { person: true }
    });
    res.status(201).json({ credit });
  })
);

adminPeopleRouter.delete(
  "/credits/:creditId",
  asyncHandler(async (req, res) => {
    await prisma.mediaCredit.delete({ where: { id: getRouteParam(req, "creditId") } });
    res.json({ ok: true });
  })
);
