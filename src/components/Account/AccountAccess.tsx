import { useEffect, useState } from "react";
import { HardDrive, LogIn, LogOut, UserPlus } from "lucide-react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "../../lib/supabase";
import { GlassButton, GlassModal } from "../Glass/Glass";
import styles from "./AccountAccess.module.css";
import {
  syncStudyWorkspace,
  useStudySyncStatus,
} from "../../services/studySyncService";
export type AccountMode = "login" | "signup" | "reset";
type AuthError = { message?: string; code?: string; status?: number };

function getAuthErrorMessage(error: unknown, mode: AccountMode) {
  const authError = (error || {}) as AuthError;
  const details =
    `${authError.message || ""} ${authError.code || ""}`.toLowerCase();

  if (
    authError.status === 521 ||
    authError.status === 522 ||
    authError.status === 503 ||
    /project.*paused|project.*inactive|database.*not active|service unavailable/.test(
      details,
    )
  ) {
    return "O banco de dados está pausado ou indisponível. Retome o projeto no painel da Supabase e tente novamente.";
  }
  if (
    error instanceof TypeError ||
    /failed to fetch|network|fetch error|connection/.test(details)
  ) {
    return "Não foi possível conectar à Supabase. Verifique sua internet e tente novamente.";
  }
  if (/invalid login credentials|invalid_credentials/.test(details)) {
    return "E-mail ou senha incorretos. Confira os dados e tente novamente.";
  }
  if (/email not confirmed/.test(details)) {
    return "A confirmação obrigatória ainda está ativa no projeto Supabase usado por esta tela. Verifique se ele recebeu a configuração atualizada.";
  }
  if (/over_email_send_rate_limit|email rate limit exceeded/.test(details)) {
    return "A Supabase bloqueou o envio por limite de e-mail. Aguarde o intervalo configurado antes de tentar novamente. Se o projeto usa o provedor padrão, o limite atual é 2 e-mails por hora; para cadastros em produção, configure SMTP próprio.";
  }
  if (/over_request_rate_limit/.test(details)) {
    return "Muitas tentativas deste dispositivo. Aguarde alguns minutos antes de tentar novamente.";
  }
  if (/email_address_not_authorized/.test(details)) {
    return "O envio padrão da Supabase só permite destinatários autorizados da equipe. Configure SMTP próprio para enviar confirmações aos usuários.";
  }
  if (/already registered|user already exists/.test(details)) {
    return "Este e-mail já possui uma conta. Entre ou use a recuperação de senha.";
  }
  if (/rate limit|too many requests/.test(details)) {
    return "Muitas tentativas em pouco tempo. Aguarde alguns minutos e tente novamente.";
  }
  if (/password.*(weak|short)|weak_password/.test(details)) {
    return "A senha não atende aos requisitos. Use uma senha mais forte e tente novamente.";
  }
  if (/invalid email|email_address_invalid/.test(details)) {
    return "Informe um endereço de e-mail válido.";
  }
  if (/signup is disabled|signups not allowed/.test(details)) {
    return "A criação de contas está desativada neste momento.";
  }
  if (mode === "reset")
    return "Não foi possível enviar o link de recuperação. Confira o e-mail e tente novamente.";
  if (mode === "signup")
    return "Não foi possível criar sua conta agora. Tente novamente.";
  return "Não foi possível entrar agora. Tente novamente.";
}

export function useAccountSession() {
  const [session, setSession] = useState<Session | null>(null),
    [loading, setLoading] = useState(!!supabase),
    [sessionError, setSessionError] = useState("");
  useEffect(() => {
    if (!supabase) {
      setLoading(false);
      return;
    }
    let alive = true;
    void supabase!.auth
      .getSession()
      .then(({ data, error }) => {
        if (alive) {
          setSession(data.session);
          if (error) setSessionError(getAuthErrorMessage(error, "login"));
          setLoading(false);
        }
      })
      .catch((error: unknown) => {
        if (alive) {
          setSessionError(getAuthErrorMessage(error, "login"));
          setLoading(false);
        }
      });
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, next) => {
      if (alive) {
        setSession(next);
        setLoading(false);
      }
    });
    return () => {
      alive = false;
      subscription.unsubscribe();
    };
  }, []);
  return { session, loading, sessionError };
}
export default function AccountAccess({
  open,
  onClose,
  mode = "login",
  onModeChange,
  idPrefix = "account",
  inline = false,
}: {
  open: boolean;
  onClose: () => void;
  mode?: AccountMode;
  onModeChange?: (mode: AccountMode) => void;
  idPrefix?: string;
  inline?: boolean;
}) {
  const { session, loading, sessionError } = useAccountSession();
  const syncStatus = useStudySyncStatus();
  const [current, setCurrent] = useState<AccountMode>(mode),
    [pending, setPending] = useState(false),
    [message, setMessage] = useState(""),
    [messageIsError, setMessageIsError] = useState(false);
  useEffect(() => {
    if (open) {
      setCurrent(mode);
      setMessage("");
      setMessageIsError(false);
    }
  }, [open, mode]);
  const changeMode = (next: AccountMode) => {
    setCurrent(next);
    setMessage("");
    setMessageIsError(false);
    onModeChange?.(next);
  };
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase) return;
    const data = new FormData(event.currentTarget),
      email = String(data.get("email")),
      password = String(data.get("password") || "");
    setPending(true);
    setMessage("");
    setMessageIsError(false);
    try {
      const result =
        current === "login"
          ? await supabase.auth.signInWithPassword({ email, password })
          : current === "signup"
            ? await supabase.auth.signUp({ email, password })
            : await supabase.auth.resetPasswordForEmail(email, {
                redirectTo: window.location.origin,
              });
      const signupHasSession =
        current === "signup" &&
        !result.error &&
        "session" in result.data &&
        !!result.data.session;
      setMessage(
        result.error
          ? getAuthErrorMessage(result.error, current)
          : current === "login"
            ? "Você entrou na sua conta. A sincronização dos estudos foi iniciada."
            : current === "signup"
              ? signupHasSession
                ? "Conta criada. Você já está conectado e pode sincronizar seus dados."
                : "A conta foi criada, mas o servidor não iniciou uma sessão. Tente entrar; se falhar, verifique as configurações de Auth do Supabase."
              : "Enviamos um link de recuperação para seu e-mail.",
      );
      setMessageIsError(!!result.error);
    } catch (error) {
      setMessage(getAuthErrorMessage(error, current));
      setMessageIsError(true);
    } finally {
      setPending(false);
    }
  }
  const content = (
    <>
      {sessionError && !session && (
        <p
          id={`${idPrefix}-session-error`}
          className="error-message"
          role="alert"
        >
          {sessionError}
        </p>
      )}
      {!supabase ? (
        <div className="empty-state">
          <HardDrive size={28} />
          <strong>Conta online não configurada</strong>
          <p>
            Defina VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY no ambiente para
            habilitar login e cadastro. Seus estudos seguem salvos neste
            dispositivo.
          </p>
        </div>
      ) : loading ? (
        <p className="form-hint" role="status">
          Verificando sua conta…
        </p>
      ) : session ? (
        <div id={`${idPrefix}-signed-in`} className={styles.accountState}>
          <div className={styles.accountIdentity}>
            <span>
              <LogIn size={18} />
            </span>
            <div>
              <strong>Conta conectada</strong>
              <small>{session.user.email}</small>
            </div>
          </div>
          <p id={`${idPrefix}-sync-status`} role="status">
            {syncStatus.message}
          </p>
          <p>Áudios, imagens e PET permanecem locais neste dispositivo.</p>
          <GlassButton
            id={`${idPrefix}-sync-now`}
            disabled={syncStatus.busy}
            onClick={() => void syncStudyWorkspace()}
          >
            <LogIn size={15} /> Sincronizar agora
          </GlassButton>
          <GlassButton
            id={`${idPrefix}-sign-out`}
            onClick={async () => {
              setPending(true);
              try {
                const { error } = await supabase!.auth.signOut();
                setMessage(
                  error
                    ? getAuthErrorMessage(error, "login")
                    : "Você saiu da conta neste dispositivo.",
                );
                setMessageIsError(!!error);
              } catch (error) {
                setMessage(getAuthErrorMessage(error, "login"));
                setMessageIsError(true);
              }
              setPending(false);
            }}
            disabled={pending}
          >
            <LogOut size={15} />
            {pending ? "Saindo…" : "Sair da conta"}
          </GlassButton>
          {message && (
            <p
              role={messageIsError ? "alert" : "status"}
              className={messageIsError ? "error-message" : "form-hint"}
            >
              {message}
            </p>
          )}
        </div>
      ) : (
        <form
          id={`${idPrefix}-auth-form`}
          className="form-stack"
          onSubmit={submit}
        >
          <label>
            E-mail
            <input
              id={`${idPrefix}-auth-email`}
              name="email"
              type="email"
              autoComplete="email"
              required
            />
          </label>
          {current !== "reset" && (
            <label>
              Senha
              <input
                id={`${idPrefix}-auth-password`}
                name="password"
                type="password"
                autoComplete={
                  current === "signup" ? "new-password" : "current-password"
                }
                minLength={8}
                required
              />
            </label>
          )}
          <GlassButton
            id={`${idPrefix}-auth-submit`}
            type="submit"
            variant="primary"
            disabled={pending}
          >
            {pending
              ? "Aguarde…"
              : current === "login"
                ? "Entrar"
                : current === "signup"
                  ? "Criar conta"
                  : "Enviar link de recuperação"}
          </GlassButton>
          <div className={styles.accountLinks}>
            {current !== "reset" && (
              <button
                type="button"
                onClick={() =>
                  changeMode(current === "login" ? "signup" : "login")
                }
              >
                {current === "login" ? (
                  <>
                    <UserPlus size={14} /> Criar conta
                  </>
                ) : (
                  <>
                    <LogIn size={14} /> Já tenho conta
                  </>
                )}
              </button>
            )}
            <button
              type="button"
              onClick={() =>
                changeMode(current === "reset" ? "login" : "reset")
              }
            >
              {current === "reset" ? "Voltar ao login" : "Esqueci minha senha"}
            </button>
          </div>
          {message && (
            <p
              id={`${idPrefix}-auth-status`}
              role={messageIsError ? "alert" : "status"}
              className={messageIsError ? "error-message" : "form-hint"}
            >
              {message}
            </p>
          )}
        </form>
      )}
    </>
  );
  if (inline) return content;
  return (
    <GlassModal
      id={`${idPrefix}-access-modal`}
      title={
        current === "login"
          ? "Entrar na conta"
          : current === "signup"
            ? "Criar sua conta"
            : "Recuperar acesso"
      }
      description="Acesse sua conta no Espaço de Estudo Lufano."
      open={open}
      onClose={onClose}
    >
      {content}
    </GlassModal>
  );
}
