import { Router } from "express";
import { auditPrivilegedMutation } from "../middleware/audit.js";
import { adminRouter } from "../modules/admin/admin.routes.js";
import { adminCatalogRouter } from "../modules/admin/catalog.routes.js";
import { adminCommunityRouter } from "../modules/admin/community.routes.js";
import { adminEditorialRouter } from "../modules/admin/editorial.routes.js";
import { adminNewsRouter } from "../modules/admin/news.routes.js";
import { analyticsRouter } from "../modules/analytics/analytics.routes.js";
import { authRouter } from "../modules/auth/auth.routes.js";
import { bookmarksRouter } from "../modules/bookmarks/bookmarks.routes.js";
import { discoverRouter } from "../modules/discover/discover.routes.js";
import { forumRouter } from "../modules/forum/forum.routes.js";
import { listsRouter } from "../modules/lists/lists.routes.js";
import { mediaRouter } from "../modules/media/media.routes.js";
import { newsRouter } from "../modules/news/news.routes.js";
import { notificationsRouter } from "../modules/notifications/notifications.routes.js";
import { ratingsRouter } from "../modules/ratings/ratings.routes.js";
import { adminPeopleRouter, peopleRouter } from "../modules/people/people.routes.js";
import { reportsRouter } from "../modules/reports/reports.routes.js";
import { seoRouter } from "../modules/seo/seo.routes.js";
import { usersRouter } from "../modules/users/users.routes.js";

export const apiRouter = Router();

apiRouter.use("/admin", auditPrivilegedMutation);

apiRouter.use("/auth", authRouter);
apiRouter.use("/analytics", analyticsRouter);
apiRouter.use("/users", usersRouter);
apiRouter.use("/discover", discoverRouter);
apiRouter.use("/media", mediaRouter);
apiRouter.use("/ratings", ratingsRouter);
apiRouter.use("/bookmarks", bookmarksRouter);
apiRouter.use("/news", newsRouter);
apiRouter.use("/forum", forumRouter);
apiRouter.use("/people", peopleRouter);
apiRouter.use("/reports", reportsRouter);
apiRouter.use("/seo", seoRouter);
apiRouter.use("/lists", listsRouter);
apiRouter.use("/notifications", notificationsRouter);
apiRouter.use("/admin/people", adminPeopleRouter);
apiRouter.use("/admin/catalog", adminCatalogRouter);
apiRouter.use("/admin/editorial", adminEditorialRouter);
apiRouter.use("/admin/news", adminNewsRouter);
apiRouter.use("/admin/groups", adminCommunityRouter);
// Keep the generic router last. Otherwise its router-level authorization runs
// for every child path before Express reaches the capability-specific router.
apiRouter.use("/admin", adminRouter);
