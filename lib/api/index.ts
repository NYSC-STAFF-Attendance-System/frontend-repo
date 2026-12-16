import type { ApiClient } from "./types";
import { profileFromAdminSession, readAdminSession, clearAdminSession } from "./admin-session";
import { mockApi } from "./mock";
import { realApi } from "./real";

/**
 * The single object every screen talks to.
 *
 * Mock is the default for the staff app. Set NEXT_PUBLIC_USE_MOCK_API=false
 * to point every method at the Django API. The dashboard is the exception: it
 * always uses the live client, because the mock flag must not hide it.
 */
const useMock = process.env.NEXT_PUBLIC_USE_MOCK_API !== "false";

/** Every dashboard method is wired, so the dashboard always uses the live client. */
const liveAdmin: ApiClient["admin"] = realApi.admin;

const apiWithLiveAdmin: ApiClient = {
  ...mockApi,
  auth: {
    ...mockApi.auth,
    async getProfile() {
      const session = readAdminSession();
      if (session) return profileFromAdminSession(session);
      return mockApi.auth.getProfile();
    },
    async logout() {
      clearAdminSession();
      await mockApi.auth.logout();
    },
  },
  admin: liveAdmin,
};

export const api: ApiClient = useMock ? apiWithLiveAdmin : realApi;

export type { ApiClient };
