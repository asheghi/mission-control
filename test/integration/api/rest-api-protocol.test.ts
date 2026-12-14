// Task 8 black-box HTTP tests: every endpoint is exercised through a real
// Bun.serve instance with fetch — no direct service calls in assertions
// unless seeding (tokens) or driving SSE mutations.
import { describe, expect, test } from "bun:test";
import { issueToken } from "../../../src/auth/service/issueToken";
import { revokeTokenById } from "../../../src/auth/service/revokeTokenById";
import { authHeader } from "../../helpers/api/authHeader";
import { probe } from "../../helpers/api/probe";
import { withApi } from "../../helpers/api/withApi";

describe("REST API: protocol", () => {
  test("health endpoint needs no auth and echoes correlation id", async () => {
    await withApi(async ({ url }) => {
      const correlationId = "123e4567-e89b-42d3-a456-426614174000";
      const result = await probe(fetch(`${url}/api/health`, { headers: { "X-Request-Id": correlationId } }));
      expect(result.status).toBe(200);
      expect(result.body.data.status).toBe("ok");
      expect(result.requestId).toBe(correlationId);
    });
  });


  test("missing, malformed, and revoked credentials all yield identical 401s", async () => {
    await withApi(async ({ url, db, alice }) => {
      const noAuth = await probe(fetch(`${url}/api/items`));
      expect(noAuth.status).toBe(401);
      expect(noAuth.body.error.code).toBe("UNAUTHENTICATED");

      const garbage = await probe(fetch(`${url}/api/items`, { headers: { Authorization: "Bearer nonsense" } }));
      expect(garbage.status).toBe(401);
      expect(garbage.body.error.code).toBe("UNAUTHENTICATED");

      const issued = issueToken(db, { participantId: alice.participantId, name: "short-lived", now: "2026-01-01T00:10:00.000Z" });
      revokeTokenById(db, issued.token.id, "2026-01-01T00:11:00.000Z");
      const revoked = await probe(fetch(`${url}/api/items`, { headers: authHeader(issued.plaintext) }));
      expect(revoked.status).toBe(401);
      expect(revoked.body.error.code).toBe("UNAUTHENTICATED");
      expect(revoked.body.error.message).toBe(noAuth.body.error.message);
    });
  });


  test("oversized request bodies are rejected with 413", async () => {
    await withApi(
      async ({ url, aliceToken }) => {
        const result = await probe(
          fetch(`${url}/api/items`, {
            method: "POST",
            headers: { ...authHeader(aliceToken), "Content-Type": "application/json" },
            body: JSON.stringify({ title: "x".repeat(500) }),
          }),
        );
        expect(result.status).toBe(413);
        expect(result.body.error.code).toBe("PAYLOAD_TOO_LARGE");
      },
      { maxBodyBytes: 128 },
    );
  });

  test("method mismatch yields 405 with Allow header", async () => {
    await withApi(async ({ url, aliceToken }) => {
      const result = await probe(fetch(`${url}/api/health`, { method: "PATCH", headers: authHeader(aliceToken) }));
      expect(result.status).toBe(405);
      expect(result.body.error.code).toBe("METHOD_NOT_ALLOWED");
      expect(result.headers.get("Allow")).toContain("GET");
    });
  });

  test("unknown paths yield 404 envelope", async () => {
    await withApi(async ({ url, aliceToken }) => {
      const result = await probe(fetch(`${url}/api/definitely-not-here`, { headers: authHeader(aliceToken) }));
      expect(result.status).toBe(404);
      expect(result.body.error.code).toBe("NOT_FOUND");
    });
  });

  test("malformed percent-encoding maps to the 400 envelope, not a bare 500", async () => {
    await withApi(async ({ url, aliceToken }) => {
      const result = await probe(fetch(`${url}/api/items/%zz`, { headers: authHeader(aliceToken) }));
      expect(result.status).toBe(400);
      expect(result.body.error.code).toBe("VALIDATION");
      expect(result.headers.get("X-Request-Id")).toBeTruthy();
    });
  });


  test("SSE streams heartbeats and events, and abort cleans up", async () => {
    await withApi(
      async ({ url, service, aliceToken, broker, alice }) => {
        const controller = new AbortController();
        const response = await fetch(`${url}/api/events`, { headers: authHeader(aliceToken), signal: controller.signal });
        expect(response.status).toBe(200);
        expect(response.headers.get("content-type")).toContain("text/event-stream");

        const reader = (response.body as ReadableStream<Uint8Array>).getReader();
        const decoder = new TextDecoder();
        let text = "";
        // Single in-flight read, re-raced across ticks: issuing a new read
        // per tick would orphan earlier queued reads on the stream.
        let pending = reader.read();
        const readUntil = async (needle: string, deadlineMs: number): Promise<boolean> => {
          const deadline = Date.now() + deadlineMs;
          while (Date.now() < deadline && !text.includes(needle)) {
            const result = await Promise.race([
              pending,
              new Promise<"tick">((resolve) => setTimeout(() => resolve("tick"), 50)),
            ]);
            if (result === "tick") continue;
            pending = reader.read();
            // After controller.abort() the outstanding read rejects with
            // AbortError by design; keep it handled so it cannot surface as
            // an unhandled rejection.
            pending.catch(() => {});
            if (result.done) break;
            text += decoder.decode(result.value, { stream: true });
          }
          return text.includes(needle);
        };

        expect(await readUntil(": connected", 2000)).toBe(true);
        expect(await readUntil(": heartbeat", 2000)).toBe(true);

        const created = service.createItem(alice, { title: "Live" });
        expect(await readUntil("event: item.created", 2000)).toBe(true);
        expect(text).toContain('"type":"item.created"');
        expect(text).toContain(`"itemId":${created.item.id}`);

        controller.abort();
        await new Promise((resolve) => setTimeout(resolve, 100));
        expect(broker.subscriberCount()).toBe(0);
      },
      { heartbeatMs: 30 },
    );
  });


  test("SSE requires authentication", async () => {
    await withApi(async ({ url }) => {
      const response = await fetch(`${url}/api/events`);
      expect(response.status).toBe(401);
    });
  });
});
