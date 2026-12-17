import { useAccountSession } from "../components/Account/AccountAccess";
import { useStudyStore } from "../store/useStudyStore";

/** Prefer the edited profile name, then the authenticated account's real name. */
export function useProfileName() {
  const savedName = useStudyStore((state) => state.preferences.name).trim();
  const { session } = useAccountSession();
  const metadata = session?.user.user_metadata;
  const accountName = [
    metadata?.full_name,
    metadata?.name,
    metadata?.display_name,
  ].find(
    (value): value is string => typeof value === "string" && !!value.trim(),
  );
  return savedName && savedName.toLocaleLowerCase("pt-BR") !== "estudante"
    ? savedName
    : accountName?.trim() || session?.user.email?.split("@")[0] || "";
}
