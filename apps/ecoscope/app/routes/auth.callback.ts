import { finishLogin } from "~/lib/auth.server";
import type { Route } from "./+types/auth.callback";

/** Auth0 sends the browser back here after login (`?code=&state=`, or `?error=`). */
export function loader({ request }: Route.LoaderArgs) {
  return finishLogin(request);
}
