import type { Metadata } from "next";
import { Suspense } from "react";
import { Screen } from "@/components/screen";
import { LoadingState } from "@/components/states";
import { AcceptInviteView } from "./accept-invite-view";

export const metadata: Metadata = {
  title: "Accept invitation | NYSC Staff Attendance",
};

/**
 * /accept-invite?token=
 *
 * Where the office-admin invitation email lands. Public on purpose: the person
 * following it has no account yet. The Suspense split is the same as
 * /verify-email: useSearchParams cannot be read while this route is prerendered.
 */
export default function AcceptInvitePage() {
  return (
    <Screen>
      <Suspense fallback={<LoadingState label="Loading" />}>
        <AcceptInviteView />
      </Suspense>
    </Screen>
  );
}
