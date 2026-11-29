import { describe, expect, it } from "vitest";
import { withAppVersion } from "./worker";

describe("withAppVersion", () => {
  it("sets x-app-version and keeps status, headers and body", async () => {
    const response = withAppVersion(
      new Response("hallo", { status: 201, headers: { "content-type": "text/plain" } }),
      "1.2.3",
    );
    expect(response.status).toBe(201);
    expect(response.headers.get("x-app-version")).toBe("1.2.3");
    expect(response.headers.get("content-type")).toBe("text/plain");
    expect(await response.text()).toBe("hallo");
  });

  it("works on responses with immutable headers", () => {
    const response = withAppVersion(Response.redirect("https://example.com/", 302), "1.2.3");
    expect(response.status).toBe(302);
    expect(response.headers.get("location")).toBe("https://example.com/");
    expect(response.headers.get("x-app-version")).toBe("1.2.3");
  });
});
