import { notFound } from "next/navigation";
import { DevQrView } from "./dev-qr-view";

/** Demo tool: available under `next dev` only, a 404 in production builds. */
export default function DevQrPage() {
  if (process.env.NODE_ENV === "production") notFound();
  return <DevQrView />;
}
