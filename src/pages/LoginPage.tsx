import { useEffect, useState } from "react";
import { BookOpen, LogIn, UserPlus } from "lucide-react";
import AccountAccess, {
  type AccountMode,
} from "../components/Account/AccountAccess";
import styles from "./LoginPage.module.css";

export default function LoginPage({ loading = false }: { loading?: boolean }) {
  const [mode, setMode] = useState<AccountMode>("login");
  useEffect(() => {
    document.title = "Entrar · Espaço de Estudo Lufano";
  }, []);
  return (
    <main id="login-page" className={styles.page}>
      <section
        id="login-access-card"
        className={styles.card}
        aria-labelledby="login-title"
      >
        <div className={styles.brand}>
          <BookOpen size={28} aria-hidden="true" /> Espaço de Estudo Lufano
        </div>
        <h1 id="login-title">
          {mode === "signup"
            ? "Comece sua jornada"
            : mode === "reset"
              ? "Recupere seu acesso"
              : "Seu próximo passo começa aqui"}
        </h1>
        <p className={styles.description}>
          Entre na sua conta para acessar seus estudos, acompanhar suas metas e
          continuar evoluindo.
        </p>
        {loading ? (
          <p id="login-session-loading" role="status">
            Verificando sua sessão…
          </p>
        ) : (
          <>
            <nav
              id="login-access-options"
              className={styles.options}
              aria-label="Acesso à conta"
            >
              <button
                id="login-mode-signin"
                type="button"
                aria-pressed={mode === "login"}
                onClick={() => setMode("login")}
              >
                <LogIn size={17} aria-hidden="true" /> Entrar
              </button>
              <button
                id="login-mode-signup"
                type="button"
                aria-pressed={mode === "signup"}
                onClick={() => setMode("signup")}
              >
                <UserPlus size={17} aria-hidden="true" /> Criar conta
              </button>
            </nav>
            <AccountAccess
              inline
              open
              onClose={() => {}}
              mode={mode}
              onModeChange={setMode}
              idPrefix="login-page"
            />
          </>
        )}
      </section>
    </main>
  );
}
