import { afterEach, describe, expect, it } from "vitest";
import { forgetGoogleDatabasePassword, googleDatabasePassword } from "../lib/db-identity";

afterEach(forgetGoogleDatabasePassword);

const reply = (token: string, expiresIn = 3600) => new Response(JSON.stringify({ access_token: token, expires_in: expiresIn }));

describe("database sign-in with the service identity", () => {
  it("asks Google's metadata server and reuses the token until shortly before it expires", async () => {
    let calls = 0;
    let clock = 1_000_000;
    const send = (async (url: string | URL | Request, init?: RequestInit) => {
      calls += 1;
      expect(String(url)).toContain("metadata.google.internal");
      expect((init?.headers as Record<string, string>)["Metadata-Flavor"]).toBe("Google");
      return reply(`token-${calls}`);
    }) as typeof fetch;
    expect(await googleDatabasePassword(send, () => clock)).toBe("token-1");
    clock += 50 * 60 * 1000;
    expect(await googleDatabasePassword(send, () => clock)).toBe("token-1");
    clock += 6 * 60 * 1000;
    expect(await googleDatabasePassword(send, () => clock)).toBe("token-2");
  });

  it("fails plainly instead of connecting without a token", async () => {
    await expect(googleDatabasePassword((async () => new Response("no", { status: 403 })) as typeof fetch)).rejects.toThrow("403");
    await expect(googleDatabasePassword((async () => new Response("{}")) as typeof fetch)).rejects.toThrow("no token");
  });
});
