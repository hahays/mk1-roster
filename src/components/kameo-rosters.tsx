import { useEffect, useState } from "react";
import type { KameoBans, KameoSide } from "../hooks/use-kameo-bans";
import type { Fighter } from "../types/fighter";
import { FighterCard } from "./fighter-card";

type KameoRostersProps = {
  fighters: Fighter[];
  bans: KameoBans;
  isOverlay: boolean;
  onToggle: (side: KameoSide, id: string) => void;
};

type KameoNames = Record<KameoSide, string>;

const sides: KameoSide[] = ["left", "right"];
const storageKey = "mk1-stream-roster:kameo-names:v1";
const sideCopy: Record<KameoSide, string> = { left: "Team 1", right: "Team 2" };

function readNames(): KameoNames {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(storageKey) ?? "null");
    if (!saved || typeof saved !== "object" || Array.isArray(saved)) return { left: "", right: "" };

    const record = saved as Record<string, unknown>;
    const read = (value: unknown) => (typeof value === "string" ? value.slice(0, 32) : "");
    return { left: read(record.left), right: read(record.right) };
  } catch {
    return { left: "", right: "" };
  }
}

export function KameoRosters({ fighters, bans, isOverlay, onToggle }: KameoRostersProps) {
  const [names, setNames] = useState(readNames);

  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(names));
    } catch {
      // Keep the name plates usable when browser storage is unavailable.
    }
  }, [names]);

  useEffect(() => {
    function handleStorage(event: StorageEvent) {
      if (event.key === storageKey) setNames(readNames());
    }

    window.addEventListener("storage", handleStorage);
    return () => window.removeEventListener("storage", handleStorage);
  }, []);

  return (
    <section className={`kameo-rosters mt-3 flex-1 sm:mt-4 ${isOverlay ? "kameo-rosters--overlay" : ""}`} aria-label="Kameo bans">
      {sides.map((side) => {
        const label = names[side].trim() || sideCopy[side];
        const banned = fighters.filter((fighter) => bans[side].has(fighter.id));

        return (
          <div className="kameo-rosters__column" key={side}>
            <label className="kameo-rosters__name">
              <input
                aria-label={`${sideCopy[side]} nickname`}
                autoComplete="off"
                maxLength={32}
                placeholder={sideCopy[side]}
                readOnly={isOverlay}
                spellCheck={false}
                value={names[side]}
                onChange={(event) => setNames((current) => ({ ...current, [side]: event.target.value }))}
              />
            </label>
            <div className="kameo-rosters__side" role="group" aria-label={`${label} kameos`}>
              {fighters.map((fighter, index) => (
                <FighterCard
                  fighter={fighter}
                  index={index}
                  isEliminated={bans[side].has(fighter.id)}
                  key={fighter.id}
                  onToggle={(id) => onToggle(side, id)}
                  eliminationLabel="BANNED"
                />
              ))}
            </div>
            <div className="kameo-rosters__bans" aria-label={`${label} banned`}>
              <span>Banned</span>
              {banned.length > 0 ? (
                <ul>
                  {banned.map((fighter) => (
                    <li key={fighter.id}>{fighter.name}</li>
                  ))}
                </ul>
              ) : (
                <p>—</p>
              )}
            </div>
          </div>
        );
      })}
    </section>
  );
}
