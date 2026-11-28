import { redirect } from "react-router";

import { logout } from "~/lib/auth.server";
import type { Route } from "./+types/logout";

/** POST only (the "Uitloggen" button), so a link or an image elsewhere cannot log someone out. */
export function action({ request }: Route.ActionArgs) {
  return logout(request);
}

export function loader() {
  return redirect("/login");
}
