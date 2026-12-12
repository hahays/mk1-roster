import { useCallback, useEffect, useState } from "react";

export const TIER_IDS = ["tier1", "tier2", "tier3", "tier4", "tier5"] as const;
export type TierId = (typeof TIER_IDS)[number];

export type TierPlayer = {
  id: string;
  name: string;
};

export type TierListState = Record<TierId, TierPlayer[]>;

const STORAGE_KEY = "mk1-tier-list:v1";
const MAX_NAME_LENGTH = 32;

function createId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;
}

function emptyState(): TierListState {
  return { tier1: [], tier2: [], tier3: [], tier4: [], tier5: [] };
}

function sanitizeName(value: string): string {
  return value.trim().slice(0, MAX_NAME_LENGTH);
}

function readTierList(): TierListState {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null");
    if (!saved || typeof saved !== "object" || Array.isArray(saved)) return emptyState();

    const record = saved as Record<string, unknown>;
    const seenIds = new Set<string>();
    const next = emptyState();

    for (const tierId of TIER_IDS) {
      const entries = record[tierId];
      if (!Array.isArray(entries)) continue;

      const list: TierPlayer[] = [];
      for (const entry of entries) {
        if (!entry || typeof entry !== "object" || Array.isArray(entry)) continue;
        const item = entry as Record<string, unknown>;
        if (typeof item.name !== "string") continue;

        const name = sanitizeName(item.name);
        if (!name) continue;

        const rawId = typeof item.id === "string" && item.id.trim() ? item.id.trim() : createId();
        const id = seenIds.has(rawId) ? createId() : rawId;
        seenIds.add(id);
        list.push({ id, name });
      }
      next[tierId] = list;
    }

    return next;
  } catch {
    return emptyState();
  }
}

export function useTierList() {
  const [tiers, setTiers] = useState<TierListState>(readTierList);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(tiers));
    } catch {
      // Keep the tier list usable when browser storage is unavailable.
    }
  }, [tiers]);

  useEffect(() => {
    function handleStorage(event: StorageEvent) {
      if (event.key === STORAGE_KEY) setTiers(readTierList());
    }

    window.addEventListener("storage", handleStorage);
    return () => window.removeEventListener("storage", handleStorage);
  }, []);

  const addPlayers = useCallback((tierId: TierId, rawInput: string) => {
    const names = rawInput
      .split(/[\r\n,]+/)
      .map(sanitizeName)
      .filter(Boolean);
    if (names.length === 0) return;

    setTiers((current) => ({
      ...current,
      [tierId]: [
        ...current[tierId],
        ...names.map((name) => ({ id: createId(), name })),
      ],
    }));
  }, []);

  const renamePlayer = useCallback((tierId: TierId, playerId: string, nextName: string) => {
    const cleaned = sanitizeName(nextName);
    if (!cleaned) return;

    setTiers((current) => ({
      ...current,
      [tierId]: current[tierId].map((player) =>
        player.id === playerId ? { ...player, name: cleaned } : player,
      ),
    }));
  }, []);

  const removePlayer = useCallback((tierId: TierId, playerId: string) => {
    setTiers((current) => ({
      ...current,
      [tierId]: current[tierId].filter((player) => player.id !== playerId),
    }));
  }, []);

  const movePlayer = useCallback(
    (fromTier: TierId, toTier: TierId, playerId: string, targetPlayerId?: string) => {
      setTiers((current) => {
        const sourceList = current[fromTier];
        const moving = sourceList.find((player) => player.id === playerId);
        if (!moving) return current;

        if (fromTier === toTier) {
          if (!targetPlayerId || targetPlayerId === playerId) return current;
          const remaining = sourceList.filter((player) => player.id !== playerId);
          const insertAt = remaining.findIndex((player) => player.id === targetPlayerId);
          if (insertAt === -1) return current;
          remaining.splice(insertAt, 0, moving);
          return { ...current, [fromTier]: remaining };
        }

        const nextSource = sourceList.filter((player) => player.id !== playerId);
        const nextTarget = [...current[toTier]];
        if (targetPlayerId) {
          const insertAt = nextTarget.findIndex((player) => player.id === targetPlayerId);
          if (insertAt !== -1) {
            nextTarget.splice(insertAt, 0, moving);
          } else {
            nextTarget.push(moving);
          }
        } else {
          nextTarget.push(moving);
        }

        return {
          ...current,
          [fromTier]: nextSource,
          [toTier]: nextTarget,
        };
      });
    },
    [],
  );

  const stepPlayer = useCallback(
    (tierId: TierId, playerId: string, direction: -1 | 1) => {
      const index = TIER_IDS.indexOf(tierId);
      const nextTier = TIER_IDS[index + direction];
      if (!nextTier) return;
      movePlayer(tierId, nextTier, playerId);
    },
    [movePlayer],
  );

  const reset = useCallback(() => setTiers(emptyState()), []);

  const totalPlayers = TIER_IDS.reduce((sum, tierId) => sum + tiers[tierId].length, 0);

  return {
    tiers,
    totalPlayers,
    addPlayers,
    renamePlayer,
    removePlayer,
    movePlayer,
    stepPlayer,
    reset,
  };
}
