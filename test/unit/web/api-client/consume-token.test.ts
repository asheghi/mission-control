// Unit tests for the development auto-login fragment.
import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { consumeTokenFromHash } from "../../../../src/web/api/consumeTokenFromHash";
import { getToken } from "../../../../src/web/api/getToken";
import { setToken } from "../../../../src/web/api/setToken";
import { installStorageStub } from "../../../helpers/web/installStorageStub";
import { removeGlobals } from "../../../helpers/web/removeGlobals";

beforeEach(() => {
  installStorageStub();
  setToken("wb_test_token");
});

afterEach(() => {
  removeGlobals("localStorage", "sessionStorage");
});

  // A `#token=...` link is how `bun run dev:board` signs a developer in. The
// parsing is load-bearing: the token ends at the NEXT "#", and getting that
// wrong stores a token the server rejects while also losing the route the link
// asked for — a silent sign-in failure with no visible cause.
describe("consumeTokenFromHash", () => {
  let replaced: string[];

  beforeEach(() => {
    replaced = [];
    const fakeLocation = { pathname: "/", search: "", hash: "" };
    Object.assign(globalThis, {
      location: fakeLocation,
      history: {
        state: null,
        replaceState: (_state: unknown, _title: string, url: string) => {
          replaced.push(url);
          const i = url.indexOf("#");
          fakeLocation.hash = i === -1 ? "" : url.slice(i);
        },
      },
    });
  });

  afterEach(() => {
    removeGlobals("location", "history");
  });

  test("adopts the token and strips it from the URL", () => {
    const result = consumeTokenFromHash("#token=wb_abc123");
    expect(result).toBe("wb_abc123");
    expect(getToken()).toBe("wb_abc123");
    expect(replaced).toEqual(["/"]);
  });

  test("the token ends at the next #, so the route survives", () => {
    const result = consumeTokenFromHash("#token=wb_abc123#/list?type=bug");
    expect(result).toBe("wb_abc123");
    expect(getToken()).toBe("wb_abc123");
    // The route must be restored, and must NOT have been swallowed into the token.
    expect(replaced).toEqual(["/#/list?type=bug"]);
    expect(getToken()).not.toContain("#");
  });

  test("a token with no route leaves a clean path", () => {
    expect(consumeTokenFromHash("#token=wb_abc")).toBe("wb_abc");
    expect(replaced).toEqual(["/"]);
  });

  test("anything that is not a token fragment is ignored", () => {
    for (const hash of ["#/backlog", "#/item/3", "", "#token=", "#tokenX=abc"]) {
      const before = getToken();
      expect(consumeTokenFromHash(hash), hash).toBeNull();
      expect(getToken(), hash).toBe(before);
    }
    expect(replaced).toEqual([]);
  });

  test("a failed URL rewrite refuses the token rather than leaving it in the bar", () => {
    Object.assign(globalThis, {
      history: {
        state: null,
        replaceState: () => {
          throw new Error("blocked");
        },
      },
    });
    setToken(null);
    expect(consumeTokenFromHash("#token=wb_leaky")).toBeNull();
    expect(getToken()).toBeNull();
  });
});

