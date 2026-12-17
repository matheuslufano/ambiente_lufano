import { useEffect, useState } from "react";
import { liveQuery } from "dexie";
import { db } from "../lib/db";
import type { PetRecord, PetReward } from "../types/pet";
import { ensurePet, petRecordId } from "../services/petService";
export function usePet() {
  const [pet, setPet] = useState<PetRecord | null>(null),
    [rewards, setRewards] = useState<PetReward[]>([]),
    [error, setError] = useState("");
  useEffect(() => {
    let alive = true;
    void ensurePet().catch(
      () =>
        alive &&
        setError(
          "Não foi possível abrir os dados do pet. Verifique o armazenamento do navegador.",
        ),
    );
    const subscription = liveQuery(async () => {
      const id = await petRecordId();
      const rewards = await db.petRewards
        .orderBy("date")
        .reverse()
        .toArray();
      return {
        pet: await db.petStates.get(id),
        rewards: rewards.filter((reward) => reward.id.startsWith(`${id}:`)).slice(0, 20),
      };
    }).subscribe({
      next: (data) => {
        setPet(data.pet || null);
        setRewards(data.rewards);
        setError("");
      },
      error: () => setError("O armazenamento do pet está indisponível."),
    });
    return () => {
      alive = false;
      subscription.unsubscribe();
    };
  }, []);
  return { pet, rewards, error };
}
