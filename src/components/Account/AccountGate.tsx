import { useEffect, type ReactNode } from "react";
import { useAccountSession } from "./AccountAccess";
import LoginPage from "../../pages/LoginPage";

/** Keep study panels unmounted until Supabase has restored a session. */
export default function AccountGate({ children }: { children: ReactNode }) {
  const { session, loading } = useAccountSession();
  useEffect(() => {
    if (loading) return;
    const redirect = () => {
      if (!session && window.location.hash !== "#/login") {
        window.location.replace("#/login");
      } else if (session && window.location.hash === "#/login") {
        window.location.replace("#/");
      }
    };
    redirect();
    window.addEventListener("hashchange", redirect);
    return () => window.removeEventListener("hashchange", redirect);
  }, [session, loading]);

  if (loading || !session) return <LoginPage loading={loading} />;
  return children;
}
