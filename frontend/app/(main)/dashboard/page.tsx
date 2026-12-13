import { redirect } from "next/navigation";

/**
 * Keep the former member dashboard URL working after the main landing page
 * moved to /home. The administrative dashboard remains at /admin/dashboard.
 */
export default function DashboardRedirectPage() {
  redirect("/home");
}
