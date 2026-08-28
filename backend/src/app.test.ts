import request from "supertest";
import { randomUUID } from "node:crypto";
import path from "node:path";
import { unlink } from "node:fs/promises";
import sharp from "sharp";
import bcrypt from "bcryptjs";
import { afterAll, describe, expect, it, vi } from "vitest";
import { createApp } from "./app.js";
import { env } from "./config/env.js";
import { prisma } from "./config/prisma.js";
import { assertSafeTestDatabase } from "./config/test-database.js";
import { signAccessToken } from "./utils/auth.js";
import { uploadsRoot } from "./utils/uploads.js";
import { processOutboxBatch } from "./workers/outbox.js";

assertSafeTestDatabase();

const app = createApp();

afterAll(async () => {
  await prisma.$disconnect();
});

describe("LESOLA API", () => {
  it("returns backend health information", async () => {
    const response = await request(app).get("/health").expect(200);

    expect(response.body).toEqual({
      status: "ok",
      service: "lesola-backend"
    });
  });

  it("reports database readiness and exposes request IDs", async () => {
    const response = await request(app).get("/health/ready").expect(200);
    expect(response.body).toEqual({ status: "ready", service: "lesola-backend", database: "ok", uploads: "ok" });
    expect(response.headers["x-request-id"]).toMatch(/^[0-9a-f-]{36}$/);
  });

  it("returns a clear 404 when an uploaded file is missing", async () => {
    const response = await request(app)
      .get(`/uploads/groups/missing-${Date.now()}.png`)
      .expect(404);

    expect(response.body).toEqual({ error: "Uploaded file not found" });
  });

  it("publishes a canonical sitemap without private or pending URLs", async () => {
    const suffix = Date.now();
    const [publicMedia, publishedArticle] = await Promise.all([
      prisma.mediaItem.findFirstOrThrow({ where: { pending: false }, select: { id: true, slug: true } }),
      prisma.newsPost.findFirstOrThrow({ where: { status: "published" }, select: { slug: true } })
    ]);
    const privateUser = await prisma.user.create({
      data: {
        email: `private-sitemap-${suffix}@example.test`,
        passwordHash: "not-used",
        displayName: "Private Sitemap User",
        emailVerifiedAt: new Date(),
        isProfilePrivate: true,
        lists: { create: { name: `Private sitemap list ${suffix}`, isPublic: false } }
      },
      include: { lists: { select: { id: true } } }
    });
    const pendingMedia = await prisma.mediaItem.create({
      data: {
        type: "MOVIE",
        title: `Pending sitemap item ${suffix}`,
        tags: [],
        representationTags: [],
        toneTags: [],
        whereToWatch: [],
        pending: true
      }
    });
    const publishedCollection = await prisma.collection.create({
      data: {
        title: `Sitemap collection ${suffix}`,
        slug: `sitemap-collection-${suffix}`,
        status: "published"
      }
    });

    try {
      const response = await request(app).get("/api/seo/sitemap.xml").expect(200);
      const siteOrigin = new URL(env.APP_URL).origin;

      expect(response.headers["content-type"]).toContain("application/xml");
      expect(response.text).toContain(`<loc>${siteOrigin}/</loc>`);
      for (const path of ["books", "acg", "manga", "manhwa", "anime", "games", "music", "movies", "tv"]) {
        expect(response.text).toContain(`<loc>${siteOrigin}/${path}</loc>`);
      }
      expect(response.text).toContain(`<loc>${siteOrigin}/media/${publicMedia.slug}</loc>`);
      expect(response.text).not.toContain(`<loc>${siteOrigin}/media/${publicMedia.id}</loc>`);
      expect(response.text).toContain(`<loc>${siteOrigin}/articles/${publishedArticle.slug}</loc>`);
      expect(response.text).toContain(`<loc>${siteOrigin}/collections/${publishedCollection.slug}</loc>`);
      expect(response.text).not.toContain(`<loc>${siteOrigin}/privacy</loc>`);
      expect(response.text).not.toContain(`<loc>${siteOrigin}/terms</loc>`);
      expect(response.text).not.toContain(`<loc>${siteOrigin}/groups</loc>`);
      expect(response.text).not.toContain(`<loc>${siteOrigin}/group/`);
      expect(response.text).not.toContain(`<loc>${siteOrigin}/groups/`);
      expect(response.text).not.toContain(`<loc>${siteOrigin}/posts/`);
      expect(response.text).not.toContain(`<loc>${siteOrigin}/users/`);
      expect(response.text).not.toContain(privateUser.id);
      expect(response.text).not.toContain(privateUser.lists[0].id);
      expect(response.text).not.toContain(pendingMedia.id);
    } finally {
      await prisma.collection.delete({ where: { id: publishedCollection.id } });
      await prisma.mediaItem.delete({ where: { id: pendingMedia.id } });
      await prisma.user.delete({ where: { id: privateUser.id } });
    }
  });

  it("resolves public media by stable slug while retaining legacy ID lookup", async () => {
    const media = await prisma.mediaItem.findFirstOrThrow({
      where: { pending: false },
      select: { id: true, slug: true }
    });

    const [bySlug, byId] = await Promise.all([
      request(app).get(`/api/media/${media.slug}`).expect(200),
      request(app).get(`/api/media/${media.id}`).expect(200)
    ]);

    expect(bySlug.body.item).toEqual(expect.objectContaining(media));
    expect(byId.body.item).toEqual(expect.objectContaining(media));
  });

  it("assigns unique media slugs once and keeps them stable across title corrections", async () => {
    const suffix = Date.now();
    const title = `Slug Collision ${suffix}`;
    const createdIds: string[] = [];

    try {
      const first = await prisma.mediaItem.create({ data: { type: "BOOK", title, tags: [] } });
      createdIds.push(first.id);
      const second = await prisma.mediaItem.create({ data: { type: "MOVIE", title, tags: [] } });
      createdIds.push(second.id);

      expect(first.slug).toBe(`slug-collision-${suffix}`);
      expect(second.slug).toMatch(new RegExp(`^slug-collision-${suffix}-[a-z0-9]+$`));
      expect(second.slug).not.toBe(first.slug);

      const corrected = await prisma.mediaItem.update({
        where: { id: first.id },
        data: { title: `${title} Corrected` }
      });
      expect(corrected.slug).toBe(first.slug);
    } finally {
      await prisma.mediaItem.deleteMany({ where: { id: { in: createdIds } } });
    }
  });

  it("allows CORS preflight requests from the Vite dev server", async () => {
    const response = await request(app)
      .options("/api/auth/login")
      .set("Origin", "http://localhost:5174")
      .set("Access-Control-Request-Method", "POST")
      .set("Access-Control-Request-Headers", "content-type")
      .expect(204);

    expect(response.headers["access-control-allow-origin"]).toBe("http://localhost:5174");
  });

  it("completes password recovery by email link and consumes the token once", async () => {
    const suffix = Date.now();
    const email = `password-reset-${suffix}@example.test`;
    const originalPassword = "Orig1!Aa";
    const replacementPassword = "Replacement456!Pass";

    try {
      const missingAgreement = await request(app)
        .post("/api/auth/register")
        .send({ email, password: originalPassword, displayName: "No Agreement" })
        .expect(400);
      expect(missingAgreement.body.details.fieldErrors.acceptedTerms).toContain(
        "You must agree to the Terms of Use and confirm you have read the Privacy Policy."
      );

      await request(app)
        .post("/api/auth/register")
        .send({ email: `too-short-${suffix}@example.test`, password: "Aa1!aaa", displayName: "Short Password", acceptedTerms: true })
        .expect(400);

      const registration = await request(app)
        .post("/api/auth/register")
        .send({ email, password: originalPassword, displayName: "Reset Test", acceptedTerms: true })
        .expect(201);
      expect(await prisma.user.findUnique({
        where: { email },
        select: { termsAcceptedAt: true, termsVersion: true, privacyVersion: true }
      })).toMatchObject({
        termsAcceptedAt: expect.any(Date),
        termsVersion: "2026-08-14",
        privacyVersion: "2026-08-22"
      });
      const verificationToken = new URL(registration.body.verificationUrl).searchParams.get("token");
      expect(verificationToken).toBeTruthy();
      await request(app).post("/api/auth/verify-email").send({ token: verificationToken }).expect(200);

      const originalLogin = await request(app).post("/api/auth/login").send({ email, password: originalPassword }).expect(200);
      await request(app).get("/api/auth/me").set("Authorization", `Bearer ${originalLogin.body.token}`).expect(200);
      const privateList = await prisma.list.create({
        data: { userId: originalLogin.body.user.id, name: "Session revocation list", isPublic: false }
      });
      await request(app).get(`/api/lists/${privateList.id}`).set("Authorization", `Bearer ${originalLogin.body.token}`).expect(200);

      const forgot = await request(app).post("/api/auth/forgot-password").send({ email }).expect(200);
      const resetToken = new URL(forgot.body.resetUrl).searchParams.get("token");
      expect(resetToken).toBeTruthy();

      await request(app)
        .post("/api/auth/reset-password")
        .send({ token: resetToken, password: replacementPassword })
        .expect(200);
      await request(app).get("/api/auth/me").set("Authorization", `Bearer ${originalLogin.body.token}`).expect(401);
      await request(app).get(`/api/lists/${privateList.id}`).set("Authorization", `Bearer ${originalLogin.body.token}`).expect(404);
      await request(app)
        .post("/api/auth/reset-password")
        .send({ token: resetToken, password: "Another789!Password" })
        .expect(400);
      await request(app).post("/api/auth/login").send({ email, password: replacementPassword }).expect(200);
    } finally {
      await prisma.user.deleteMany({ where: { email } });
    }
  });

  it("makes repeated registration recoverable for an unverified account", async () => {
    const email = `registration-repeat-${Date.now()}@example.test`;

    try {
      const first = await request(app)
        .post("/api/auth/register")
        .send({ email, password: "Register1!", displayName: "Repeat Registration", acceptedTerms: true })
        .expect(201);
      expect(first.body).toMatchObject({ status: "verification_sent", verificationRequired: true, emailDeliveryFailed: false });

      const repeated = await request(app)
        .post("/api/auth/register")
        .send({ email, password: "Different2!", displayName: "Different Name", acceptedTerms: true })
        .expect(202);
      expect(repeated.body).toMatchObject({
        status: "verification_required",
        verificationRequired: true,
        emailDeliveryFailed: false
      });
      expect(repeated.body.message).toContain("Resend verification email");
      expect(await prisma.user.count({ where: { email } })).toBe(1);
    } finally {
      await prisma.user.deleteMany({ where: { email } });
    }
  });

  it("keeps profiles public by default and enforces an explicit private choice", async () => {
    const suffix = Date.now();
    const email = `profile-privacy-${suffix}@example.test`;
    const password = "Privacy1!";
    const account = await prisma.user.create({
      data: {
        email,
        passwordHash: await bcrypt.hash(password, 4),
        displayName: "Privacy Test",
        emailVerifiedAt: new Date()
      }
    });

    try {
      expect(account.isProfilePrivate).toBe(false);
      const login = await request(app).post("/api/auth/login").send({ email, password }).expect(200);
      expect(login.body.user).toMatchObject({ isProfilePrivate: false, showActivity: true });

      const publicProfile = await request(app).get(`/api/users/${account.id}`).expect(200);
      expect(publicProfile.body.profile).toMatchObject({ id: account.id, isPrivate: false, bio: null });
      expect(publicProfile.body.profile).toHaveProperty("activity");

      const updated = await request(app)
        .patch("/api/users/me")
        .set("Authorization", `Bearer ${login.body.token}`)
        .send({ isProfilePrivate: true })
        .expect(200);
      expect(updated.body.user.isProfilePrivate).toBe(true);

      const privateProfile = await request(app).get(`/api/users/${account.id}`).expect(200);
      expect(privateProfile.body.profile).toEqual({
        id: account.id,
        displayName: "Privacy Test",
        avatarUrl: null,
        isPrivate: true
      });
    } finally {
      await prisma.user.delete({ where: { id: account.id } });
    }
  });

  it("keeps a newly created account recoverable when verification delivery fails", async () => {
    const email = `registration-email-failure-${Date.now()}@example.test`;
    const originalApiKey = env.RESEND_API_KEY;
    const originalEmailFrom = env.EMAIL_FROM;
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response("provider unavailable", { status: 503 }));
    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => undefined);
    env.RESEND_API_KEY = "test-resend-key";
    env.EMAIL_FROM = "LESOLA <noreply@example.test>";

    try {
      const response = await request(app)
        .post("/api/auth/register")
        .send({ email, password: "Register1!", displayName: "Email Recovery", acceptedTerms: true })
        .expect(202);

      expect(response.body).toMatchObject({
        status: "verification_required",
        verificationRequired: true,
        emailDeliveryFailed: true
      });
      expect(response.body.message).toContain("account was created");
      expect(response.body.message).toContain("Resend verification email");
      expect(await prisma.user.count({ where: { email } })).toBe(1);
    } finally {
      fetchSpy.mockRestore();
      consoleSpy.mockRestore();
      env.RESEND_API_KEY = originalApiKey;
      env.EMAIL_FROM = originalEmailFrom;
      await prisma.user.deleteMany({ where: { email } });
    }
  });

  it("lists seeded media items", async () => {
    const response = await request(app).get("/api/media").expect(200);
    const moonlitArchive = await request(app).get("/api/media?search=The%20Moonlit%20Archive").expect(200);

    expect(response.body.items.length).toBeGreaterThanOrEqual(4);
    expect(moonlitArchive.body.items).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ title: "The Moonlit Archive", type: "BOOK" })
      ])
    );
  });

  it("filters media items by type", async () => {
    const response = await request(app).get("/api/media?type=BOOK&search=The%20Moonlit%20Archive").expect(200);

    expect(response.body.items.length).toBeGreaterThanOrEqual(1);
    expect(response.body.items).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          title: "The Moonlit Archive",
          type: "BOOK"
        })
      ])
    );
  });

  it("groups comics, anime, and games under the ACG filter", async () => {
    const response = await request(app).get("/api/media?type=ACG&limit=21").expect(200);
    const acgTypes = new Set(["MANGA", "MANHWA", "ANIME", "GAME"]);

    expect(response.body.items.length).toBeGreaterThanOrEqual(1);
    expect(response.body.items.every((item: { type: string }) => acgTypes.has(item.type))).toBe(true);
  });

  it("filters media items by representation tag", async () => {
    const response = await request(app).get("/api/media?representation=wlw").expect(200);

    expect(response.body.items.length).toBeGreaterThanOrEqual(1);
    expect(response.body.items.every((item: { representationTags: string[] }) => item.representationTags.includes("wlw"))).toBe(true);
  });

  it("lets signed-in users submit media candidates for admin review", async () => {
    const login = await request(app)
      .post("/api/auth/login")
      .send({ email: "demo@lesola.local", password: "password123" })
      .expect(200);
    const title = `Submission Test ${Date.now()}`;

    const response = await request(app)
      .post("/api/media/submissions")
      .set("Authorization", `Bearer ${login.body.token}`)
      .send({
        type: "BOOK",
        title,
        creator: "LESOLA Test",
        description: "A user-submitted candidate for admin review.",
        tags: ["test"],
        representationTags: ["sapphic"],
        toneTags: ["curious"]
      })
      .expect(201);

    expect(response.body.item).toEqual(
      expect.objectContaining({
        title,
        type: "BOOK",
        pending: true
      })
    );

    await request(app).get(`/api/media?search=${encodeURIComponent(title)}`).expect(200).expect((res) => {
      expect(res.body.items).toEqual([]);
    });
    await request(app).get(`/api/media/${response.body.item.id}`).expect(404);
    await request(app).get("/api/discover").expect(200).expect((res) => {
      expect(res.body.newFinds).not.toEqual(
        expect.arrayContaining([expect.objectContaining({ id: response.body.item.id })])
      );
    });

    await prisma.mediaItem.deleteMany({ where: { title } });
  });

  it("lets members submit structured item edits for admin approval", async () => {
    const [memberLogin, adminLogin] = await Promise.all([
      request(app).post("/api/auth/login").send({ email: "demo@lesola.local", password: "password123" }).expect(200),
      request(app).post("/api/auth/login").send({ email: "admin@lesola.local", password: "admin12345" }).expect(200)
    ]);
    const item = await prisma.mediaItem.create({
      data: {
        type: "BOOK",
        title: `Community Edit Test ${Date.now()}`,
        creator: "Original Author",
        country: "Canada",
        tags: ["fiction"],
        representationTags: ["sapphic"],
        toneTags: [],
        whereToWatch: []
      }
    });

    try {
      await request(app)
        .post(`/api/media/${item.id}/edit-proposals`)
        .send({ creator: "Anonymous change" })
        .expect(401);

      await request(app)
        .post(`/api/media/${item.id}/edit-proposals`)
        .set("Authorization", `Bearer ${memberLogin.body.token}`)
        .send({ creator: "Original Author" })
        .expect(400);

      const created = await request(app)
        .post(`/api/media/${item.id}/edit-proposals`)
        .set("Authorization", `Bearer ${memberLogin.body.token}`)
        .send({ creator: "Corrected Author", country: "United States", tags: ["Literary Fiction", "sapphic"] })
        .expect(201);
      expect(created.body.proposal).toMatchObject({
        mediaItemId: item.id,
        status: "PENDING",
        proposedData: { creator: "Corrected Author", country: "United States", tags: ["literary-fiction", "sapphic"] }
      });

      const replaced = await request(app)
        .post(`/api/media/${item.id}/edit-proposals`)
        .set("Authorization", `Bearer ${memberLogin.body.token}`)
        .send({ creator: "Corrected Author", country: "United States" })
        .expect(200);
      expect(replaced.body.proposal.id).toBe(created.body.proposal.id);
      expect(replaced.body.proposal.proposedData).toEqual({ creator: "Corrected Author", country: "United States" });

      const beforeApproval = await request(app).get(`/api/media/${item.id}`).expect(200);
      expect(beforeApproval.body.item).toMatchObject({ creator: "Original Author", country: "Canada" });

      const queue = await request(app)
        .get("/api/admin/catalog/edit-proposals")
        .set("Authorization", `Bearer ${adminLogin.body.token}`)
        .expect(200);
      expect(queue.body.proposals).toEqual(expect.arrayContaining([
        expect.objectContaining({ id: created.body.proposal.id, submitter: expect.objectContaining({ displayName: "Lesola Demo" }) })
      ]));

      await request(app)
        .patch(`/api/admin/catalog/edit-proposals/${created.body.proposal.id}`)
        .set("Authorization", `Bearer ${adminLogin.body.token}`)
        .send({ status: "APPROVED" })
        .expect(200);

      const afterApproval = await request(app).get(`/api/media/${item.id}`).expect(200);
      expect(afterApproval.body.item).toMatchObject({ creator: "Corrected Author", country: "United States" });
      await request(app)
        .patch(`/api/admin/catalog/edit-proposals/${created.body.proposal.id}`)
        .set("Authorization", `Bearer ${adminLogin.body.token}`)
        .send({ status: "REJECTED" })
        .expect(409);
    } finally {
      await prisma.mediaItem.delete({ where: { id: item.id } });
    }
  });

  it("lets admins create and edit TV season and episode structures", async () => {
    const login = await request(app)
      .post("/api/auth/login")
      .send({ email: "admin@lesola.local", password: "admin12345" })
      .expect(200);
    const token = login.body.token;
    const title = `Admin TV Structure Test ${Date.now()}`;
    let itemId = "";

    try {
      const created = await request(app)
        .post("/api/admin/catalog/items")
        .set("Authorization", `Bearer ${token}`)
        .send({
          type: "TV",
          title,
          completedSeasons: 1,
          prominence: "Main",
          tags: [],
          whereToWatch: ["GagaOOLala::https://www.gagaoolala.com/en/videos/4530/Ayaka-Title"],
          seasons: [{
            seasonNumber: 1,
            title: "First season",
            airYear: 2026,
            episodeCount: 2,
            episodes: [{ episodeNumber: 1, title: "Pilot", airDate: "2026-01-01" }]
          }]
        })
        .expect(201);
      itemId = created.body.item.id;
      const originalSeasonId = created.body.item.seasons[0].id;
      const originalEpisodeId = created.body.item.seasons[0].episodes[0].id;
      expect(created.body.item.seasons[0]).toMatchObject({ seasonNumber: 1, episodeCount: 2 });
      expect(created.body.item.whereToWatch).toEqual([
        "gagaoolala::https://www.gagaoolala.com/en/videos/4530/Ayaka-Title"
      ]);

      await request(app)
        .patch(`/api/admin/catalog/items/${itemId}`)
        .set("Authorization", `Bearer ${token}`)
        .send({
          completedSeasons: 2,
          seasons: [
            { seasonNumber: 1, episodeCount: 2, episodes: [{ episodeNumber: 1, title: "Updated pilot" }] },
            { seasonNumber: 2, episodeCount: 3, episodes: [] }
          ]
        })
        .expect(200);

      const fetched = await request(app)
        .get(`/api/admin/catalog/items/${itemId}`)
        .set("Authorization", `Bearer ${token}`)
        .expect(200);
      expect(fetched.body.item).toMatchObject({ completedSeasons: 2, prominence: "Main" });
      expect(fetched.body.item.seasons).toHaveLength(2);
      expect(fetched.body.item.seasons[0].id).toBe(originalSeasonId);
      expect(fetched.body.item.seasons[0].episodes[0].id).toBe(originalEpisodeId);
      expect(fetched.body.item.seasons[0].episodes[0].title).toBe("Updated pilot");
      expect(fetched.body.item.seasons[1]).toMatchObject({ seasonNumber: 2, episodeCount: 3, episodes: [] });
    } finally {
      if (itemId) await prisma.mediaItem.delete({ where: { id: itemId } });
    }
  });

  it("lets admins store Anime season and episode totals", async () => {
    const login = await request(app)
      .post("/api/auth/login")
      .send({ email: "admin@lesola.local", password: "admin12345" })
      .expect(200);
    const title = `Admin Anime Structure Test ${Date.now()}`;
    let itemId = "";

    try {
      const created = await request(app)
        .post("/api/admin/catalog/items")
        .set("Authorization", `Bearer ${login.body.token}`)
        .send({
          type: "ANIME",
          title,
          creator: "Test Studio",
          completedSeasons: 1,
          tags: ["anime"],
          seasons: [{ seasonNumber: 1, airYear: 2026, episodeCount: 12, episodes: [] }]
        })
        .expect(201);
      itemId = created.body.item.id;
      expect(created.body.item).toMatchObject({ type: "ANIME", completedSeasons: 1, creator: "Test Studio" });
      expect(created.body.item.seasons[0]).toMatchObject({ seasonNumber: 1, episodeCount: 12 });
    } finally {
      if (itemId) await prisma.mediaItem.delete({ where: { id: itemId } });
    }
  });

  it("stores stable source identities and maintains browse sort summaries", async () => {
    const [adminLogin, userLogin] = await Promise.all([
      request(app).post("/api/auth/login").send({ email: "admin@lesola.local", password: "admin12345" }).expect(200),
      request(app).post("/api/auth/login").send({ email: "demo@lesola.local", password: "password123" }).expect(200)
    ]);
    const sourceId = String(Date.now());
    let itemId = "";

    try {
      const created = await request(app)
        .post("/api/admin/catalog/items")
        .set("Authorization", `Bearer ${adminLogin.body.token}`)
        .send({
          type: "MOVIE",
          title: `P2 summary test ${sourceId}`,
          externalUrl: `https://www.themoviedb.org/movie/${sourceId}-p2-test`,
          tags: [],
          representationTags: [],
          toneTags: [],
          whereToWatch: []
        })
        .expect(201);
      itemId = created.body.item.id;
      expect(created.body.item).toMatchObject({ sourceProvider: "tmdb_movie", sourceId });

      await request(app)
        .put("/api/ratings")
        .set("Authorization", `Bearer ${userLogin.body.token}`)
        .send({ mediaItemId: itemId, score: 5 })
        .expect(200);
      await request(app)
        .put("/api/bookmarks")
        .set("Authorization", `Bearer ${userLogin.body.token}`)
        .send({ mediaItemId: itemId, status: "IN_PROGRESS" })
        .expect(200);

      const stored = await prisma.mediaItem.findUniqueOrThrow({ where: { id: itemId } });
      expect(stored).toMatchObject({ ratingAverage: 5, ratingCount: 1 });
      expect(stored.lastMarkedAt).toBeInstanceOf(Date);

      const byRating = await request(app).get(`/api/media?sort=rating&search=${encodeURIComponent(created.body.item.title)}`).expect(200);
      const byRecentMark = await request(app).get(`/api/media?sort=recently_marked&search=${encodeURIComponent(created.body.item.title)}`).expect(200);
      expect(byRating.body.items[0]).toMatchObject({ id: itemId, ratingAverage: 5, ratingCount: 1 });
      expect(byRecentMark.body.items[0]).toMatchObject({ id: itemId });
    } finally {
      if (itemId) await prisma.mediaItem.delete({ where: { id: itemId } });
    }
  });

  it("lists seeded news posts", async () => {
    const response = await request(app).get("/api/news").expect(200);

    expect(response.body.posts).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          title: "Building a community catalog",
          sourceName: "LESOLA demo"
        })
      ])
    );

    const seededPost = response.body.posts.find((post: { title: string }) => post.title === "Building a community catalog");
    expect(seededPost).toBeTruthy();
    await request(app).get(`/api/news/${seededPost.id}`).expect(200);
    const bySlug = await request(app).get(`/api/news/${seededPost.slug}`).expect(200);
    expect(bySlug.body.post).toMatchObject({ id: seededPost.id, slug: seededPost.slug });
  });

  it("returns a render-ready collection when it is created as published", async () => {
    const adminLogin = await request(app)
      .post("/api/auth/login")
      .send({ email: "admin@lesola.local", password: "admin12345" })
      .expect(200);
    const title = `Published collection ${Date.now()}`;
    let collectionId = "";

    try {
      const response = await request(app)
        .post("/api/admin/editorial/collections")
        .set("Authorization", `Bearer ${adminLogin.body.token}`)
        .send({ title, status: "published" })
        .expect(201);
      collectionId = response.body.collection.id;

      expect(response.body.collection).toMatchObject({ title, status: "published", items: [] });
      expect(response.body.collection.slug).toMatch(/^published-collection-/);

      const mediaItem = await prisma.mediaItem.findFirstOrThrow({ where: { pending: false } });
      const note = "A thoughtful paragraph explaining why this title belongs in the guide.";
      await request(app)
        .post(`/api/admin/editorial/collections/${collectionId}/items`)
        .set("Authorization", `Bearer ${adminLogin.body.token}`)
        .send({ mediaItemId: mediaItem.id, note, sortOrder: 0 })
        .expect(201);

      const bySlug = await request(app)
        .get(`/api/discover/collections/${response.body.collection.slug}`)
        .expect(200);
      expect(bySlug.body.collection).toMatchObject({
        id: collectionId,
        slug: response.body.collection.slug,
        items: [{ note, mediaItem: { id: mediaItem.id, title: mediaItem.title } }]
      });

      const byId = await request(app)
        .get(`/api/discover/collections/${collectionId}`)
        .expect(200);
      expect(byId.body.collection.slug).toBe(response.body.collection.slug);
    } finally {
      if (collectionId) await prisma.collection.delete({ where: { id: collectionId } });
    }
  });

  it("creates a list and adds a media item to it", async () => {
    const login = await request(app)
      .post("/api/auth/login")
      .send({ email: "demo@lesola.local", password: "password123" })
      .expect(200);
    const token = login.body.token;
    const name = `Test List ${Date.now()}`;

    const list = await request(app)
      .post("/api/lists")
      .set("Authorization", `Bearer ${token}`)
      .send({ name })
      .expect(201);
    expect(list.body.list.isPublic).toBe(true);

    const media = await request(app).get("/api/media?limit=1").expect(200);
    const mediaItemId = media.body.items[0].id;

    const added = await request(app)
      .post(`/api/lists/${list.body.list.id}/items`)
      .set("Authorization", `Bearer ${token}`)
      .send({ mediaItemId })
      .expect(201);

    expect(added.body.listItem.mediaItemId).toBe(mediaItemId);

    const fetched = await request(app)
      .get(`/api/lists/${list.body.list.id}`)
      .set("Authorization", `Bearer ${token}`)
      .expect(200);
    expect(fetched.body.list.items).toHaveLength(1);
    expect(fetched.body.list._count).toEqual({ items: 1 });

    await prisma.list.deleteMany({ where: { name } });
  });

  it("shows public lists containing an item without exposing private lists", async () => {
    const login = await request(app)
      .post("/api/auth/login")
      .send({ email: "demo@lesola.local", password: "password123" })
      .expect(200);
    const token = login.body.token;
    const displayName = login.body.user.displayName;
    const media = await request(app).get("/api/media?limit=1").expect(200);
    const mediaItemId = media.body.items[0].id;
    const suffix = Date.now();
    const publicName = `Public Detail List ${suffix}`;
    const privateName = `Private Detail List ${suffix}`;
    const listIds: string[] = [];

    try {
      for (const [name, isPublic] of [[publicName, true], [privateName, false]] as const) {
        const created = await request(app)
          .post("/api/lists")
          .set("Authorization", `Bearer ${token}`)
          .send({ name, description: `${name} description`, isPublic })
          .expect(201);
        listIds.push(created.body.list.id);
        await request(app)
          .post(`/api/lists/${created.body.list.id}/items`)
          .set("Authorization", `Bearer ${token}`)
          .send({ mediaItemId })
          .expect(201);
      }

      const detail = await request(app).get(`/api/media/${mediaItemId}`).expect(200);
      expect(detail.body.item.includedInLists).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            name: publicName,
            isPublic: true,
            user: expect.objectContaining({ displayName }),
            items: [expect.objectContaining({ mediaItem: expect.objectContaining({ id: mediaItemId }) })],
            _count: { items: 1 }
          })
        ])
      );
      expect(detail.body.item.includedInLists).not.toEqual(
        expect.arrayContaining([expect.objectContaining({ name: privateName })])
      );

      const publicList = await request(app)
        .get(`/api/lists/user/${login.body.user.id}/${encodeURIComponent(publicName)}`)
        .expect(200);
      expect(publicList.body.list).toEqual(expect.objectContaining({
        name: publicName,
        user: expect.objectContaining({ id: login.body.user.id, displayName }),
        items: [expect.objectContaining({ mediaItemId })],
        _count: { items: 1 }
      }));
      await request(app)
        .get(`/api/lists/user/${login.body.user.id}/${encodeURIComponent(privateName)}`)
        .expect(404);
    } finally {
      await prisma.list.deleteMany({ where: { id: { in: listIds } } });
    }
  });

  it("fetches notifications for the signed-in user", async () => {
    const login = await request(app)
      .post("/api/auth/login")
      .send({ email: "demo@lesola.local", password: "password123" })
      .expect(200);

    const response = await request(app)
      .get("/api/notifications/me")
      .set("Authorization", `Bearer ${login.body.token}`)
      .expect(200);

    expect(response.body).toHaveProperty("unreadCount");
    expect(Array.isArray(response.body.notifications)).toBe(true);
  });

  it("paginates notifications with a stable cursor", async () => {
    const login = await request(app)
      .post("/api/auth/login")
      .send({ email: "demo@lesola.local", password: "password123" })
      .expect(200);
    const ids = await prisma.$transaction([1, 2, 3].map((number) => prisma.notification.create({
      data: { userId: login.body.user.id, type: "NEW_ARTICLE", message: `Cursor test ${number}` }
    })));

    try {
      const first = await request(app)
        .get("/api/notifications/me?limit=2")
        .set("Authorization", `Bearer ${login.body.token}`)
        .expect(200);
      expect(first.body.notifications).toHaveLength(2);
      expect(first.body.nextCursor).toBeTruthy();

      const second = await request(app)
        .get(`/api/notifications/me?limit=2&cursor=${encodeURIComponent(first.body.nextCursor)}`)
        .set("Authorization", `Bearer ${login.body.token}`)
        .expect(200);
      const returnedIds = [...first.body.notifications, ...second.body.notifications].map((entry: { id: string }) => entry.id);
      expect(new Set(returnedIds).size).toBe(returnedIds.length);
      expect(ids.every((entry) => returnedIds.includes(entry.id))).toBe(true);
    } finally {
      await prisma.notification.deleteMany({ where: { id: { in: ids.map((entry) => entry.id) } } });
    }
  });

  it("paginates public thread replies with a stable cursor", async () => {
    const author = await prisma.user.findUniqueOrThrow({ where: { email: "demo@lesola.local" }, select: { id: true } });
    const category = await prisma.forumCategory.findFirstOrThrow({ where: { status: "approved" }, select: { id: true } });
    const post = await prisma.forumPost.create({
      data: { categoryId: category.id, authorId: author.id, title: `Reply cursor ${Date.now()}`, body: "Cursor test" }
    });
    const replies = await prisma.$transaction([1, 2, 3].map((number) => prisma.forumReply.create({
      data: { postId: post.id, authorId: author.id, body: `Reply ${number}` }
    })));

    try {
      const first = await request(app).get(`/api/forum/posts/${post.id}?replyLimit=2`).expect(200);
      expect(first.body.post.replies).toHaveLength(2);
      expect(first.body.nextReplyCursor).toBeTruthy();

      const second = await request(app)
        .get(`/api/forum/posts/${post.id}?replyLimit=2&replyCursor=${encodeURIComponent(first.body.nextReplyCursor)}`)
        .expect(200);
      const returnedIds = [...first.body.post.replies, ...second.body.post.replies].map((entry: { id: string }) => entry.id);
      expect(new Set(returnedIds).size).toBe(returnedIds.length);
      expect(replies.every((entry) => returnedIds.includes(entry.id))).toBe(true);
    } finally {
      await prisma.forumPost.delete({ where: { id: post.id } });
    }
  });

  it("enforces named moderator capabilities", async () => {
    const suffix = Date.now();
    const moderator = await prisma.user.create({
      data: {
        email: `moderator-${suffix}@example.test`,
        passwordHash: "not-used-in-this-test",
        displayName: "Moderator Test",
        role: "MODERATOR",
        emailVerifiedAt: new Date()
      }
    });
    const token = signAccessToken({ userId: moderator.id, role: moderator.role, authVersion: moderator.authVersion });

    try {
      await request(app).get("/api/reports").set("Authorization", `Bearer ${token}`).expect(200);
      await request(app).get("/api/admin/people").set("Authorization", `Bearer ${token}`).expect(200);
      await request(app).get("/api/admin/catalog/items").set("Authorization", `Bearer ${token}`).expect(403);
      await request(app).get("/api/admin/overview").set("Authorization", `Bearer ${token}`).expect(403);
    } finally {
      await prisma.user.delete({ where: { id: moderator.id } });
    }
  });

  it("returns fresh admin community, user, and daily visitor totals", async () => {
    const startedAt = new Date();
    const adminLogin = await request(app)
      .post("/api/auth/login")
      .send({ email: "admin@lesola.local", password: "admin12345" })
      .expect(200);
    const headers = { Authorization: `Bearer ${adminLogin.body.token}` };
    const initial = await request(app).get("/api/admin/overview").set(headers).expect(200);
    const author = await prisma.user.findUniqueOrThrow({ where: { email: "demo@lesola.local" }, select: { id: true } });
    const category = await prisma.forumCategory.findFirstOrThrow({ where: { status: "approved" }, select: { id: true } });
    const post = await prisma.forumPost.create({
      data: { categoryId: category.id, authorId: author.id, title: `Fresh overview ${Date.now()}`, body: "Dashboard refresh test" }
    });
    await prisma.forumReply.create({ data: { postId: post.id, authorId: author.id, body: "Fresh reply" } });
    const visitorId = randomUUID();

    try {
      await request(app).post("/api/analytics/visit").send({ visitorId }).expect(204);
      await request(app).post("/api/analytics/visit").send({ visitorId }).expect(204);

      const trackedVisitors = await prisma.dailyVisitor.findMany({ where: { createdAt: { gte: startedAt } } });
      expect(trackedVisitors).toHaveLength(1);
      expect(trackedVisitors[0].visitorHash).not.toBe(visitorId);
      expect(trackedVisitors[0].visitorHash).toMatch(/^[0-9a-f]{64}$/);

      const refreshed = await request(app).get("/api/admin/overview").set(headers).expect(200);
      expect(refreshed.headers["cache-control"]).toContain("no-store");
      expect(refreshed.body.overview).toMatchObject({
        totalUsers: await prisma.user.count(),
        forumPosts: initial.body.overview.forumPosts + 1,
        forumReplies: initial.body.overview.forumReplies + 1,
        visitorsToday: initial.body.overview.visitorsToday + 1,
        updatedAt: expect.any(String)
      });

      await prisma.forumPost.update({ where: { id: post.id }, data: { moderationStatus: "hidden" } });
      const afterModeration = await request(app).get("/api/admin/overview").set(headers).expect(200);
      expect(afterModeration.body.overview).toMatchObject({
        forumPosts: initial.body.overview.forumPosts,
        forumReplies: initial.body.overview.forumReplies
      });
    } finally {
      await prisma.forumPost.delete({ where: { id: post.id } });
      await prisma.dailyVisitor.deleteMany({ where: { createdAt: { gte: startedAt } } });
    }
  });

  it("validates and resolves report targets while rejecting duplicate reports", async () => {
    const userLogin = await request(app)
      .post("/api/auth/login")
      .send({ email: "demo@lesola.local", password: "password123" })
      .expect(200);
    const adminLogin = await request(app)
      .post("/api/auth/login")
      .send({ email: "admin@lesola.local", password: "admin12345" })
      .expect(200);
    const media = await prisma.mediaItem.findFirstOrThrow({ where: { pending: false }, select: { id: true, title: true } });

    await request(app)
      .post("/api/reports")
      .set("Authorization", `Bearer ${userLogin.body.token}`)
      .send({ targetType: "MEDIA_ITEM", targetId: "missing-target", reason: "This target should not exist" })
      .expect(404);

    const created = await request(app)
      .post("/api/reports")
      .set("Authorization", `Bearer ${userLogin.body.token}`)
      .send({ targetType: "MEDIA_ITEM", targetId: media.id, reason: "Test moderation report" })
      .expect(201);

    try {
      await request(app)
        .post("/api/reports")
        .set("Authorization", `Bearer ${userLogin.body.token}`)
        .send({ targetType: "MEDIA_ITEM", targetId: media.id, reason: "Duplicate moderation report" })
        .expect(409);

      const reports = await request(app)
        .get("/api/reports")
        .set("Authorization", `Bearer ${adminLogin.body.token}`)
        .expect(200);
      expect(reports.body.reports).toEqual(expect.arrayContaining([
        expect.objectContaining({ id: created.body.report.id, target: expect.objectContaining({ id: media.id, title: media.title }) })
      ]));
    } finally {
      await prisma.report.deleteMany({ where: { id: created.body.report.id } });
    }
  });

  it("sanitizes rich admin content, validates and tracks images, and records the mutation", async () => {
    const login = await request(app)
      .post("/api/auth/login")
      .send({ email: "admin@lesola.local", password: "admin12345" })
      .expect(200);
    const suffix = Date.now();
    const auditStartedAt = new Date();
    let uploadedFileName = "";
    let uploadAssetId = "";
    const created = await request(app)
      .post("/api/admin/news")
      .set("Authorization", `Bearer ${login.body.token}`)
      .send({
        title: `Sanitizer test ${suffix}`,
        slug: `sanitizer-test-${suffix}`,
        status: "draft",
        body: JSON.stringify({ version: 2, html: '<p onclick="alert(1)">Safe</p><script>alert(1)</script><a href="javascript:alert(1)">bad</a>' })
      })
      .expect(201);

    try {
      const richBody = JSON.parse(created.body.post.body) as { html: string };
      expect(richBody.html).toContain("Safe");
      expect(richBody.html).not.toMatch(/script|onclick|javascript:/i);

      await request(app)
        .post("/api/admin/news/assets")
        .set("Authorization", `Bearer ${login.body.token}`)
        .set("Content-Type", "image/png")
        .send(Buffer.from("not a png"))
        .expect(400);

      const png = await sharp({ create: { width: 24, height: 24, channels: 3, background: "#663399" } }).png().toBuffer();
      const uploaded = await request(app)
        .post("/api/admin/news/assets")
        .set("Authorization", `Bearer ${login.body.token}`)
        .set("Content-Type", "image/png")
        .send(png)
        .expect(201);
      uploadedFileName = path.basename(new URL(uploaded.body.url).pathname);
      const asset = await prisma.uploadAsset.findUnique({
        where: { folder_fileName: { folder: "news", fileName: uploadedFileName } }
      });
      expect(asset).toMatchObject({ ownerId: login.body.user.id, width: 24, height: 24, byteSize: png.length });
      uploadAssetId = asset!.id;

      await vi.waitFor(async () => {
        const audit = await prisma.auditLog.findFirst({
          where: {
            actorId: login.body.user.id,
            action: "POST /api/admin/news/",
            createdAt: { gte: auditStartedAt }
          }
        });
        expect(audit).not.toBeNull();
        expect(audit?.metadata).toMatchObject({ statusCode: 201 });
      });

      const logs = await request(app)
        .get("/api/admin/audit-logs?limit=10")
        .set("Authorization", `Bearer ${login.body.token}`)
        .expect(200);
      expect(logs.body.logs.some((entry: { actorId: string }) => entry.actorId === login.body.user.id)).toBe(true);
    } finally {
      if (uploadedFileName) await unlink(path.join(uploadsRoot, "news", uploadedFileName)).catch(() => undefined);
      if (uploadAssetId) await prisma.uploadAsset.deleteMany({ where: { id: uploadAssetId } });
      await prisma.newsPost.deleteMany({ where: { id: created.body.post.id } });
    }
  });

  it("delivers published-article notifications through the durable outbox", async () => {
    const login = await request(app)
      .post("/api/auth/login")
      .send({ email: "admin@lesola.local", password: "admin12345" })
      .expect(200);
    const suffix = Date.now();
    let postId = "";

    try {
      const created = await request(app)
        .post("/api/admin/news")
        .set("Authorization", `Bearer ${login.body.token}`)
        .send({ title: `Outbox test ${suffix}`, slug: `outbox-test-${suffix}`, status: "published" })
        .expect(201);
      postId = created.body.post.id;

      const pending = await prisma.outboxEvent.findUnique({ where: { dedupeKey: `new-article:${postId}` } });
      expect(pending).toMatchObject({ status: "pending", attempts: 0 });
      expect(await prisma.notification.count({ where: { linkNewsPostId: postId } })).toBe(0);

      expect(await processOutboxBatch(1)).toBe(1);
      expect(await prisma.outboxEvent.findUnique({ where: { dedupeKey: `new-article:${postId}` } })).toMatchObject({ status: "processed", attempts: 1 });
      expect(await prisma.notification.count({ where: { linkNewsPostId: postId } })).toBeGreaterThan(0);
      expect(await processOutboxBatch(1)).toBe(0);
    } finally {
      if (postId) {
        await prisma.notification.deleteMany({ where: { linkNewsPostId: postId } });
        await prisma.outboxEvent.deleteMany({ where: { dedupeKey: `new-article:${postId}` } });
        await prisma.newsPost.deleteMany({ where: { id: postId } });
      }
    }
  });

  it("lets guests read public catalog, Discover, and group discussions", async () => {
    const media = await request(app).get("/api/media?limit=1").expect(200);
    expect(media.body.items).toHaveLength(1);

    await request(app).get(`/api/media/${media.body.items[0].id}`).expect(200);
    await request(app).get("/api/discover").expect(200);
    await request(app).get("/api/forum/categories").expect(200);
    await request(app).get("/api/forum/posts").expect(200);
  });

  it("requires sign-in for marks, ratings, lists, discussion writes, and notifications", async () => {
    await request(app).put("/api/bookmarks").send({ mediaItemId: "guest", status: "COMPLETED" }).expect(401);
    await request(app).put("/api/ratings").send({ mediaItemId: "guest", score: 5 }).expect(401);
    await request(app).post("/api/lists").send({ name: "Guest list" }).expect(401);
    await request(app).post("/api/forum/posts").send({ categoryId: "guest", title: "Guest", body: "Guest" }).expect(401);
    await request(app).post("/api/forum/posts/guest/replies").send({ body: "Guest" }).expect(401);
    await request(app).get("/api/notifications/me").expect(401);
  });

  it("keeps pending media out of every public projection and interaction target", async () => {
    const login = await request(app)
      .post("/api/auth/login")
      .send({ email: "demo@lesola.local", password: "password123" })
      .expect(200);
    const suffix = Date.now();
    const pendingItem = await prisma.mediaItem.create({
      data: { type: "MOVIE", title: `Pending visibility ${suffix}`, tags: [], pending: true }
    });
    const person = await prisma.person.create({ data: { name: `Pending Person ${suffix}` } });
    const list = await prisma.list.create({
      data: { userId: login.body.user.id, name: `Pending list ${suffix}`, isPublic: true }
    });
    const collection = await prisma.collection.create({
      data: { title: `Pending collection ${suffix}`, slug: `pending-collection-${suffix}`, status: "published" }
    });

    try {
      await prisma.$transaction([
        prisma.mediaCredit.create({ data: { mediaItemId: pendingItem.id, personId: person.id, role: "actor", billingOrder: 0 } }),
        prisma.listItem.create({ data: { listId: list.id, mediaItemId: pendingItem.id } }),
        prisma.collectionItem.create({ data: { collectionId: collection.id, mediaItemId: pendingItem.id } })
      ]);

      await request(app).get(`/api/media/${pendingItem.id}`).expect(404);

      const discover = await request(app).get("/api/discover").expect(200);
      expect(discover.body.newFinds).not.toEqual(expect.arrayContaining([expect.objectContaining({ id: pendingItem.id })]));
      expect(discover.body.collections.find((entry: { id: string }) => entry.id === collection.id)?.items).toEqual([]);
      const publicCollection = await request(app).get(`/api/discover/collections/${collection.slug}`).expect(200);
      expect(publicCollection.body.collection.items).toEqual([]);

      const personDetail = await request(app).get(`/api/people/${person.id}`).expect(200);
      expect(personDetail.body.person.credits).toEqual([]);
      const people = await request(app).get(`/api/people?q=${encodeURIComponent(person.name)}`).expect(200);
      expect(people.body.people[0]._count.credits).toBe(0);

      const publicList = await request(app).get(`/api/lists/${list.id}`).expect(200);
      expect(publicList.body.list.items).toEqual([]);

      await request(app)
        .put("/api/bookmarks")
        .set("Authorization", `Bearer ${login.body.token}`)
        .send({ mediaItemId: pendingItem.id, status: "COMPLETED" })
        .expect(404);
      await request(app)
        .put("/api/ratings")
        .set("Authorization", `Bearer ${login.body.token}`)
        .send({ mediaItemId: pendingItem.id, score: 5 })
        .expect(404);
    } finally {
      await prisma.collection.deleteMany({ where: { id: collection.id } });
      await prisma.list.deleteMany({ where: { id: list.id } });
      await prisma.person.deleteMany({ where: { id: person.id } });
      await prisma.mediaItem.deleteMany({ where: { id: pendingItem.id } });
    }
  });

  it("fetches personalized recommendations", async () => {
    const login = await request(app)
      .post("/api/auth/login")
      .send({ email: "demo@lesola.local", password: "password123" })
      .expect(200);

    const response = await request(app)
      .get("/api/media/recommendations?type=TV")
      .set("Authorization", `Bearer ${login.body.token}`)
      .expect(200);

    expect(Array.isArray(response.body.items)).toBe(true);
  });

  it("edits and deletes a user's own review", async () => {
    const login = await request(app)
      .post("/api/auth/login")
      .send({ email: "demo@lesola.local", password: "password123" })
      .expect(200);
    const token = login.body.token;

    const media = await request(app).get("/api/media?limit=1").expect(200);
    const mediaItemId = media.body.items[0].id;

    await request(app)
      .put("/api/ratings")
      .set("Authorization", `Bearer ${token}`)
      .send({ mediaItemId, score: 4, reviewBody: "Initial review." })
      .expect(200);

    const edited = await request(app)
      .patch(`/api/ratings/${mediaItemId}/review`)
      .set("Authorization", `Bearer ${token}`)
      .send({ body: "Edited review." })
      .expect(200);
    expect(edited.body.review.body).toBe("Edited review.");

    await request(app)
      .delete(`/api/ratings/${mediaItemId}/review`)
      .set("Authorization", `Bearer ${token}`)
      .expect(200);

    const detail = await request(app)
      .get(`/api/media/${mediaItemId}`)
      .set("Authorization", `Bearer ${token}`)
      .expect(200);
    expect(detail.body.item.viewerReview).toBeFalsy();
  });

  it("lists a user's own pending submissions", async () => {
    const login = await request(app)
      .post("/api/auth/login")
      .send({ email: "demo@lesola.local", password: "password123" })
      .expect(200);
    const token = login.body.token;
    const title = `Submissions Test ${Date.now()}`;

    await request(app)
      .post("/api/media/submissions")
      .set("Authorization", `Bearer ${token}`)
      .send({ type: "BOOK", title, tags: [], representationTags: [], toneTags: [] })
      .expect(201);

    const response = await request(app)
      .get("/api/users/me/submissions")
      .set("Authorization", `Bearer ${token}`)
      .expect(200);

    expect(response.body.submissions).toEqual(
      expect.arrayContaining([expect.objectContaining({ title, pending: true })])
    );

    await prisma.mediaItem.deleteMany({ where: { title } });
  });

  it("exports and permanently deletes a signed-in account", async () => {
    const suffix = Date.now();
    const email = `account-controls-${suffix}@example.test`;
    const password = "DeleteAccount123!";
    const user = await prisma.user.create({
      data: {
        email,
        passwordHash: await bcrypt.hash(password, 4),
        displayName: "Account Controls",
        emailVerifiedAt: new Date()
      }
    });
    const token = signAccessToken({ userId: user.id, role: user.role, authVersion: user.authVersion });
    const fileName = `preserved-${suffix}.png`;
    const asset = await prisma.uploadAsset.create({
      data: { ownerId: user.id, folder: "news", fileName, contentType: "image/png", byteSize: 10, width: 1, height: 1 }
    });
    const news = await prisma.newsPost.create({
      data: {
        title: `Preserved account asset ${suffix}`,
        slug: `preserved-account-asset-${suffix}`,
        status: "draft",
        imageUrl: `https://assets.example.test/uploads/news/${fileName}`
      }
    });
    const media = await prisma.mediaItem.create({
      data: { type: "BOOK", title: `Account aggregate cleanup ${suffix}`, tags: [], pending: false }
    });
    await prisma.rating.create({ data: { userId: user.id, mediaItemId: media.id, score: 4 } });
    await prisma.bookmark.create({ data: { userId: user.id, mediaItemId: media.id, status: "COMPLETED" } });

    try {
      const exported = await request(app)
        .get("/api/users/me/export")
        .set("Authorization", `Bearer ${token}`)
        .expect(200);
      expect(exported.headers["content-disposition"]).toContain("attachment;");
      expect(exported.body.account).toMatchObject({ id: user.id, email });
      expect(JSON.stringify(exported.body)).not.toContain("passwordHash");

      await request(app)
        .delete("/api/users/me")
        .set("Authorization", `Bearer ${token}`)
        .send({ password: "incorrect" })
        .expect(400);
      await request(app)
        .delete("/api/users/me")
        .set("Authorization", `Bearer ${token}`)
        .send({ password })
        .expect(204);
      expect(await prisma.user.findUnique({ where: { id: user.id } })).toBeNull();
      expect(await prisma.uploadAsset.findUnique({ where: { id: asset.id } })).toMatchObject({ ownerId: null });
      expect(await prisma.mediaItem.findUnique({ where: { id: media.id } })).toMatchObject({ ratingAverage: 0, ratingCount: 0, lastMarkedAt: null });
      await request(app).get("/api/auth/me").set("Authorization", `Bearer ${token}`).expect(401);
    } finally {
      await prisma.newsPost.deleteMany({ where: { id: news.id } });
      await prisma.uploadAsset.deleteMany({ where: { id: asset.id } });
      await prisma.mediaItem.deleteMany({ where: { id: media.id } });
      await prisma.user.deleteMany({ where: { id: user.id } });
    }
  });
});
