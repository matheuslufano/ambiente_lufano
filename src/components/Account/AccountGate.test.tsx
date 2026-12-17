import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import AccountGate from "./AccountGate";

const auth = vi.hoisted(() => ({
  loading: true,
  session: null as null | { user: { id: string } },
}));
vi.mock("./AccountAccess", () => ({ useAccountSession: () => auth }));
vi.mock("../../pages/LoginPage", () => ({
  default: ({ loading }: { loading: boolean }) => (
    <main>{loading ? "checking-session" : "login-form"}</main>
  ),
}));
vi.mock("react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("react")>()),
  useEffect: (effect: () => unknown) => {
    effect();
  },
}));
const replace = vi.fn();
const addEventListener = vi.fn();
const render = () =>
  renderToStaticMarkup(
    <AccountGate>
      <main>private-study-data</main>
    </AccountGate>,
  );

beforeEach(() => {
  auth.loading = false;
  auth.session = null;
  vi.stubGlobal("window", {
    location: { hash: "#/planejamento", replace },
    addEventListener,
    removeEventListener: vi.fn(),
  });
});
afterEach(() => {
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});

describe("required account access", () => {
  it("does not expose panels or redirect while restoring the session", () => {
    auth.loading = true;
    expect(render()).toContain("checking-session");
    expect(render()).not.toContain("private-study-data");
    expect(replace).not.toHaveBeenCalled();
  });
  it("redirects an anonymous deep link to login and keeps panels unmounted", () => {
    expect(render()).toContain("login-form");
    expect(replace).toHaveBeenCalledWith("#/login");
  });
  it("keeps authenticated deep links accessible", () => {
    auth.session = { user: { id: "test-user" } };
    expect(render()).toContain("private-study-data");
    expect(replace).not.toHaveBeenCalled();
  });
  it("returns to home after authenticating on the login route", () => {
    auth.session = { user: { id: "test-user" } };
    window.location.hash = "#/login";
    render();
    expect(replace).toHaveBeenCalledWith("#/");
  });
  it("blocks manual route changes without a session", () => {
    window.location.hash = "#/login";
    render();
    window.location.hash = "#/blog";
    addEventListener.mock.calls[0][1]();
    expect(replace).toHaveBeenCalledWith("#/login");
  });
  it("hides the workspace again after sign out", () => {
    auth.session = { user: { id: "test-user" } };
    expect(render()).toContain("private-study-data");
    auth.session = null;
    expect(render()).not.toContain("private-study-data");
    expect(replace).toHaveBeenCalledWith("#/login");
  });
});
