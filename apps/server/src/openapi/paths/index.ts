import { ADMIN_SECURITY } from "../components.js";
import type { RouteDoc } from "../route-doc.js";
import { ADMIN_ROUTES } from "./admin.js";
import { ADMIN_CONTENT_ROUTES } from "./admin-content.js";
import { ADMIN_CONTENT_DELETE_ROUTES } from "./admin-content-delete.js";
import { ADMIN_EDITOR_ROUTES } from "./admin-editors.js";
import { ADMIN_MEDIA_ROUTES } from "./admin-media.js";
import { AUTH_ROUTES, BETTER_AUTH_ROUTES } from "./auth.js";
import { CHARACTERS_ROUTES } from "./characters.js";
import { CHILDREN_ROUTES } from "./children.js";
import { CONTENT_ROUTES } from "./content.js";
import { EVENTS_ROUTES } from "./events.js";
import { HEALTH_ROUTES } from "./health.js";
import { JOBS_ROUTES } from "./jobs.js";
import { ME_ROUTES } from "./me.js";
import { OPEN_LESSONS_ROUTES } from "./open-lessons.js";
import { PARENT_ROUTES } from "./parent.js";
import { PROGRESS_ROUTES } from "./progress.js";
import { STORIES_ROUTES } from "./stories.js";

/** Every route behind `requireAdmin`. Applied here so a new one cannot be documented with the parent's cookie by omission. */
const ADMIN_GUARDED_ROUTES: RouteDoc[] = [
  ...ADMIN_ROUTES,
  ...ADMIN_CONTENT_ROUTES,
  ...ADMIN_EDITOR_ROUTES,
  ...ADMIN_CONTENT_DELETE_ROUTES,
  ...ADMIN_MEDIA_ROUTES,
].map((route) => ({
  ...route,
  operation: { ...route.operation, security: ADMIN_SECURITY },
}));

export const ROUTE_DOCS: RouteDoc[] = [
  ...HEALTH_ROUTES,
  ...AUTH_ROUTES,
  ...PARENT_ROUTES,
  ...CHILDREN_ROUTES,
  ...CHARACTERS_ROUTES,
  ...CONTENT_ROUTES,
  ...STORIES_ROUTES,
  ...OPEN_LESSONS_ROUTES,
  ...PROGRESS_ROUTES,
  ...EVENTS_ROUTES,
  ...ME_ROUTES,
  ...JOBS_ROUTES,
  ...ADMIN_GUARDED_ROUTES,
];

export const EXTERNAL_ROUTE_DOCS: RouteDoc[] = [...BETTER_AUTH_ROUTES];

export const ALL_ROUTE_DOCS: RouteDoc[] = [
  ...ROUTE_DOCS,
  ...EXTERNAL_ROUTE_DOCS,
];
