import { useEffect, useRef, useState, type ClipboardEvent, type CSSProperties, type DragEvent, type FormEvent } from "react";
import { TIER_IDS, useTierList, type TierId, type TierPlayer } from "../hooks/use-tier-list";
import { ModeSwitch, type AppMode } from "./mode-switch";
import "../tier-list.css";

type TierMeta = {
  id: TierId;
  label: string;
  tone: "teal" | "gold" | "silver" | "bronze" | "steel";
};

const TIERS: TierMeta[] = [
  { id: "tier1", label: "TIER 1", tone: "teal" },
  { id: "tier2", label: "TIER 2", tone: "gold" },
  { id: "tier3", label: "TIER 3", tone: "silver" },
  { id: "tier4", label: "TIER 4", tone: "bronze" },
  { id: "tier5", label: "TIER 5", tone: "steel" },
];

type DragState = {
  fromTier: TierId;
  playerId: string;
};

type TooltipState = {
  text: string;
  x: number;
  y: number;
};

const TWO_COLUMN_THRESHOLD = 11;

const sparks = Array.from({ length: 36 }, (_, index) => (
  <i
    key={index}
    style={{
      "--x": `${(index * 47) % 101}%`,
      "--drift": `${((index % 7) - 3) * 24}px`,
      "--duration": `${6 + (index % 6)}s`,
      "--delay": `${-index * 0.73}s`,
      "--size": `${index % 3 === 0 ? 3 : 2}px`,
    } as CSSProperties}
  />
));

type PlayerRowProps = {
  player: TierPlayer;
  tierId: TierId;
  isOverlay: boolean;
  isDragging: boolean;
  isDropBefore: boolean;
  onRename: (tierId: TierId, playerId: string, nextName: string) => void;
  onRemove: (tierId: TierId, playerId: string) => void;
  onStep: (tierId: TierId, playerId: string, direction: -1 | 1) => void;
  onDragStart: (tierId: TierId, playerId: string, event: DragEvent<HTMLElement>) => void;
  onDragOver: (tierId: TierId, playerId: string, event: DragEvent<HTMLElement>) => void;
  onDrop: (tierId: TierId, playerId: string, event: DragEvent<HTMLElement>) => void;
  onDragEnd: () => void;
  onShowTooltip: (tooltip: TooltipState | null) => void;
};

function PlayerRow({
  player,
  tierId,
  isOverlay,
  isDragging,
  isDropBefore,
  onRename,
  onRemove,
  onStep,
  onDragStart,
  onDragOver,
  onDrop,
  onDragEnd,
  onShowTooltip,
}: PlayerRowProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [draft, setDraft] = useState(player.name);
  const inputRef = useRef<HTMLInputElement>(null);
  const textRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (isEditing) {
      inputRef.current?.focus();
      inputRef.current?.select();
    }
  }, [isEditing]);

  function startEdit() {
    if (isOverlay) return;
    onShowTooltip(null);
    setDraft(player.name);
    setIsEditing(true);
  }

  function commitEdit() {
    const trimmed = draft.trim();
    if (trimmed && trimmed !== player.name) {
      onRename(tierId, player.id, trimmed);
    }
    setIsEditing(false);
  }

  function cancelEdit() {
    setDraft(player.name);
    setIsEditing(false);
  }

  function checkAndShowTooltip() {
    const el = textRef.current;
    if (!el || el.scrollWidth <= el.clientWidth + 1) {
      onShowTooltip(null);
      return;
    }
    const rect = el.getBoundingClientRect();
    onShowTooltip({
      text: player.name,
      x: rect.left + rect.width / 2,
      y: rect.top,
    });
  }

  return (
    <div
      className={`tier-player ${isEditing ? "is-editing" : ""} ${isDragging ? "is-dragging" : ""} ${isDropBefore ? "is-drop-before" : ""}`}
      draggable={!isOverlay && !isEditing}
      onDragStart={(event) => {
        onShowTooltip(null);
        onDragStart(tierId, player.id, event);
      }}
      onDragOver={(event) => onDragOver(tierId, player.id, event)}
      onDrop={(event) => onDrop(tierId, player.id, event)}
      onDragEnd={onDragEnd}
    >
      {isEditing ? (
        <input
          ref={inputRef}
          className="tier-player__input"
          aria-label={`Edit player ${player.name}`}
          maxLength={32}
          autoComplete="off"
          spellCheck={false}
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onBlur={commitEdit}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              commitEdit();
            } else if (event.key === "Escape") {
              event.preventDefault();
              cancelEdit();
            }
          }}
        />
      ) : isOverlay ? (
        <span
          ref={textRef}
          className="tier-player__name"
          onMouseEnter={checkAndShowTooltip}
          onMouseLeave={() => onShowTooltip(null)}
        >
          {player.name}
        </span>
      ) : (
        <button
          className="tier-player__name-btn"
          type="button"
          onClick={startEdit}
          onMouseEnter={checkAndShowTooltip}
          onMouseLeave={() => onShowTooltip(null)}
          onFocus={checkAndShowTooltip}
          onBlur={() => onShowTooltip(null)}
          onKeyDown={(event) => {
            if (event.altKey && event.key === "ArrowLeft") {
              event.preventDefault();
              onShowTooltip(null);
              onStep(tierId, player.id, -1);
            } else if (event.altKey && event.key === "ArrowRight") {
              event.preventDefault();
              onShowTooltip(null);
              onStep(tierId, player.id, 1);
            }
          }}
        >
          <span ref={textRef}>{player.name}</span>
        </button>
      )}

      {!isOverlay && !isEditing && (
        <button
          className="tier-player__remove"
          type="button"
          aria-label={`Remove ${player.name}`}
          onClick={() => {
            onShowTooltip(null);
            onRemove(tierId, player.id);
          }}
        >
          ×
        </button>
      )}
    </div>
  );
}

export function TierListBoard({
  isOverlay,
  onChangeMode,
}: {
  isOverlay: boolean;
  onChangeMode: (mode: AppMode) => void;
}) {
  const { tiers, totalPlayers, addPlayers, renamePlayer, removePlayer, movePlayer, stepPlayer, reset } = useTierList();
  const [drafts, setDrafts] = useState<Record<TierId, string>>({
    tier1: "",
    tier2: "",
    tier3: "",
    tier4: "",
    tier5: "",
  });
  const [confirmingReset, setConfirmingReset] = useState(false);
  const [dragging, setDragging] = useState<DragState | null>(null);
  const [dropTier, setDropTier] = useState<TierId | null>(null);
  const [dropBeforeId, setDropBeforeId] = useState<string | null>(null);
  const [tooltip, setTooltip] = useState<TooltipState | null>(null);

  useEffect(() => {
    if (!confirmingReset) return;
    const timeout = window.setTimeout(() => setConfirmingReset(false), 4500);
    function handleKey(event: KeyboardEvent) {
      if (event.key === "Escape") setConfirmingReset(false);
    }
    window.addEventListener("keydown", handleKey);
    return () => {
      window.clearTimeout(timeout);
      window.removeEventListener("keydown", handleKey);
    };
  }, [confirmingReset]);

  function handleResetClick() {
    if (totalPlayers === 0) return;
    if (!confirmingReset) {
      setConfirmingReset(true);
      return;
    }
    reset();
    setTooltip(null);
    setConfirmingReset(false);
  }

  function handleSubmit(tierId: TierId, event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = drafts[tierId];
    if (!value.trim()) return;
    addPlayers(tierId, value);
    setDrafts((current) => ({ ...current, [tierId]: "" }));
  }

  function handlePaste(tierId: TierId, event: ClipboardEvent<HTMLInputElement>) {
    const text = event.clipboardData.getData("text");
    if (!/[\r\n]/.test(text)) return;
    event.preventDefault();
    const combined = drafts[tierId].trim() ? `${drafts[tierId]}\n${text}` : text;
    addPlayers(tierId, combined);
    setDrafts((current) => ({ ...current, [tierId]: "" }));
  }

  function clearDragState() {
    setDragging(null);
    setDropTier(null);
    setDropBeforeId(null);
  }

  function handleDragStart(fromTier: TierId, playerId: string, event: DragEvent<HTMLElement>) {
    setDragging({ fromTier, playerId });
    event.dataTransfer.effectAllowed = "move";
    event.dataTransfer.setData("text/plain", JSON.stringify({ fromTier, playerId }));
  }

  function readDragPayload(event: DragEvent<HTMLElement>): DragState | null {
    if (dragging) return dragging;
    try {
      const parsed: unknown = JSON.parse(event.dataTransfer.getData("text/plain"));
      if (
        parsed &&
        typeof parsed === "object" &&
        "fromTier" in parsed &&
        "playerId" in parsed &&
        typeof parsed.fromTier === "string" &&
        typeof parsed.playerId === "string" &&
        (TIER_IDS as readonly string[]).includes(parsed.fromTier)
      ) {
        return { fromTier: parsed.fromTier as TierId, playerId: parsed.playerId };
      }
    } catch {
      // Ignore unrelated drag payloads.
    }
    return null;
  }

  function handleColumnDragOver(tierId: TierId, event: DragEvent<HTMLElement>) {
    if (isOverlay) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = "move";
    if (dropTier !== tierId) setDropTier(tierId);
    if (dropBeforeId !== null) setDropBeforeId(null);
  }

  function handleRowDragOver(tierId: TierId, playerId: string, event: DragEvent<HTMLElement>) {
    if (isOverlay) return;
    event.preventDefault();
    event.stopPropagation();
    event.dataTransfer.dropEffect = "move";
    if (dropTier !== tierId) setDropTier(tierId);
    if (dropBeforeId !== playerId) setDropBeforeId(playerId);
  }

  function handleColumnDrop(tierId: TierId, event: DragEvent<HTMLElement>) {
    if (isOverlay) return;
    event.preventDefault();
    const payload = readDragPayload(event);
    if (payload) movePlayer(payload.fromTier, tierId, payload.playerId);
    clearDragState();
  }

  function handleRowDrop(tierId: TierId, targetPlayerId: string, event: DragEvent<HTMLElement>) {
    if (isOverlay) return;
    event.preventDefault();
    event.stopPropagation();
    const payload = readDragPayload(event);
    if (payload) movePlayer(payload.fromTier, tierId, payload.playerId, targetPlayerId);
    clearDragState();
  }

  return (
    <>
      <div className="tier-sparks" aria-hidden="true">
        {sparks}
      </div>

      <header className="app-page-header">
        <div className="app-page-header__top">
          <div>
            <p className="page-eyebrow">ELKAMUSAEV EVENTS CENTER</p>
            <h1 className="page-title">CIS PLAYERS TIER LIST</h1>
          </div>
        </div>
      </header>

      {!isOverlay && (
        <div className="app-page-nav page-mode-row">
          <ModeSwitch activeMode="tierlist" onChange={onChangeMode} />
          <div className="tier-list-actions">
            <button
              className={`reset-button tier-list-reset ${confirmingReset ? "is-confirming" : ""}`}
              type="button"
              disabled={totalPlayers === 0}
              onClick={handleResetClick}
            >
              {confirmingReset ? "Confirm reset" : "Reset tier list"}
            </button>
          </div>
        </div>
      )}

      <section
        className={`tier-table ${isOverlay ? "tier-table--overlay" : ""}`}
        aria-label="CIS Players Tier List"
      >
        {TIERS.map((tier) => {
          const players = tiers[tier.id];
          const isTwoCol = players.length >= TWO_COLUMN_THRESHOLD;
          const isDropTarget = dropTier === tier.id && dragging !== null;

          return (
            <div
              key={tier.id}
              className={`tier-column tier-column--${tier.tone} ${isDropTarget ? "is-drop-target" : ""}`}
              role="region"
              aria-label={tier.label}
              onDragOver={(event) => handleColumnDragOver(tier.id, event)}
              onDragLeave={(event) => {
                if (!event.currentTarget.contains(event.relatedTarget as Node | null) && dropTier === tier.id) {
                  setDropTier(null);
                  setDropBeforeId(null);
                }
              }}
              onDrop={(event) => handleColumnDrop(tier.id, event)}
            >
              <div className="tier-column__head">
                <h2 className="tier-column__title">{tier.label}</h2>
                {players.length > 0 && (
                  <span className="tier-column__count" aria-label={`${players.length} players`}>
                    {players.length}
                  </span>
                )}
              </div>

              <div
                className="tier-column__body"
                data-columns={isTwoCol ? "2" : "1"}
                onScroll={() => setTooltip(null)}
              >
                {players.map((player) => (
                  <PlayerRow
                    key={player.id}
                    player={player}
                    tierId={tier.id}
                    isOverlay={isOverlay}
                    isDragging={dragging?.playerId === player.id}
                    isDropBefore={dropTier === tier.id && dropBeforeId === player.id && dragging?.playerId !== player.id}
                    onRename={renamePlayer}
                    onRemove={removePlayer}
                    onStep={stepPlayer}
                    onDragStart={handleDragStart}
                    onDragOver={handleRowDragOver}
                    onDrop={handleRowDrop}
                    onDragEnd={clearDragState}
                    onShowTooltip={setTooltip}
                  />
                ))}
              </div>

              {!isOverlay && (
                <form className="tier-column__add" onSubmit={(event) => handleSubmit(tier.id, event)}>
                  <input
                    className="tier-column__input"
                    aria-label={`Add player to ${tier.label}`}
                    placeholder="Add player"
                    autoComplete="off"
                    spellCheck={false}
                    value={drafts[tier.id]}
                    onChange={(event) => setDrafts((current) => ({ ...current, [tier.id]: event.target.value }))}
                    onPaste={(event) => handlePaste(tier.id, event)}
                  />
                  <button
                    className="tier-column__submit"
                    type="submit"
                    aria-label={`Add to ${tier.label}`}
                    disabled={!drafts[tier.id].trim()}
                  >
                    +
                  </button>
                </form>
              )}
            </div>
          );
        })}
      </section>

      {tooltip && (
        <div
          className="tier-tooltip"
          role="tooltip"
          style={{ left: `${tooltip.x}px`, top: `${tooltip.y}px` }}
        >
          {tooltip.text}
        </div>
      )}
    </>
  );
}
