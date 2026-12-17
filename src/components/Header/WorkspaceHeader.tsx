import {
  ChartNoAxesCombined,
  ClipboardList,
  HeartHandshake,
  House,
  NotebookPen,
  Repeat2,
  LogOut,
  Layers3,
} from "lucide-react";
import { appRoutes } from "../../lib/appRoutes";
import type { AppPage } from "../../lib/appRoutes";
import styles from "./WorkspaceHeader.module.css";
import { useAccountSession } from "../Account/AccountAccess";
import { supabase } from "../../lib/supabase";
import { useState } from "react";
const icons = {
  home: House,
  activities: ClipboardList,
  planning: NotebookPen,
  cycle: Repeat2,
  tracking: ChartNoAxesCombined,
  blog: HeartHandshake,
};
export default function WorkspaceHeader({
  page,
}: {
  page: AppPage | "not-found";
}) {
  const { session, loading } = useAccountSession();
  const [accountMessage, setAccountMessage] = useState("");
  return (
    <header
      id="workspace-header"
      className={styles.header}
    >
      <a
        id="workspace-brand"
        className={styles.brand}
        href="#/"
        aria-label="Espaço de Estudo Lufano, início"
      >
        <Layers3 size={34} strokeWidth={2} aria-hidden="true" />
        <span>Espaço de Estudo Lufano</span>
      </a>
      <nav
        id="workspace-main-navigation"
        aria-label="Navegação principal"
        className={styles.navigation}
      >
        {appRoutes.map((route) => {
          const Icon = icons[route.id];
          return (
            <a
              id={`workspace-nav-${route.id}`}
              key={route.id}
              href={`#${route.path}`}
              aria-current={page === route.id ? "page" : undefined}
            >
              <Icon size={25} strokeWidth={1.7} />
              <span>{route.label}</span>
            </a>
          );
        })}
      </nav>
      <div id="workspace-account-actions" className={styles.accountActions}>
        {session && (
          <>
            <span
              className={styles.accountEmail}
              title={session.user.email || "Conta conectada"}
            >
              {session.user.email}
            </span>
            <button
              id="workspace-sign-out"
              type="button"
              disabled={!supabase || loading}
              onClick={async () => {
                const { error } = await supabase!.auth.signOut();
                setAccountMessage(
                  error ? error.message : "Você saiu da conta.",
                );
                window.setTimeout(() => setAccountMessage(""), 4000);
              }}
            >
              <LogOut size={15} />
              <span>Sair</span>
            </button>
          </>
        )}
      </div>
      {accountMessage && (
        <span className={styles.accountStatus} role="status">
          {accountMessage}
        </span>
      )}
    </header>
  );
}
