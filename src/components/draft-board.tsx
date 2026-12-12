import { useEffect, useMemo, useRef, useState } from "react";
import { canSelectFighter, draftRoundRules, getFighterDraftState, getMirroredFighterIds } from "../lib/draft";
import { useDraft } from "../hooks/use-draft";
import type { Fighter } from "../types/fighter";
import { DraftFighterCard } from "./draft-fighter-card";
import { DraftTeamPanel } from "./draft-team-panel";
import { ModeSwitch } from "./mode-switch";
import { PlayerEditorDialog } from "./player-editor-dialog";
import { DraftMatchesDialog } from "./draft-matches-dialog";
import type { RatingResult } from "../types/rating";

type DraftBoardProps = {
  fighters: Fighter[];
  isOverlay: boolean;
  onShowBracket: () => void;
  onShowRating: () => void;
  onShowTierList: () => void; onShowKing: () => void;
  onShowRoster: () => void;
  onShowVersus: () => void;
  onRecordRating: (results: RatingResult[]) => void;
};

export function DraftBoard({ fighters, isOverlay, onShowBracket, onShowRating, onShowTierList, onShowKing, onShowRoster, onShowVersus, onRecordRating }: DraftBoardProps) {
  const draft = useDraft();
  const [isEditorOpen, setIsEditorOpen] = useState(false);
  const [isMatchesOpen, setIsMatchesOpen] = useState(false);
  const [isRandomizing, setIsRandomizing] = useState(false);
  const randomizeTimer = useRef<number | null>(null);
  const fightersById = useMemo(() => new Map(fighters.map((fighter) => [fighter.id, fighter])), [fighters]);
  const mirroredIds = useMemo(() => getMirroredFighterIds(draft.selections), [draft.selections]);
  const firePlayers = draft.assignments.fire.map((index) => draft.players[index]);
  const shadowPlayers = draft.assignments.shadow.map((index) => draft.players[index]);
  const currentTeamName = draft.currentStep ? draft.teamNames[draft.currentStep.teamId] : "";
  const picks = useMemo(() => ({
    fire: draft.selections.filter((selection) => selection.teamId === "fire" && selection.action === "pick").map((selection) => selection.fighterId),
    shadow: draft.selections.filter((selection) => selection.teamId === "shadow" && selection.action === "pick").map((selection) => selection.fighterId),
  }), [draft.selections]);

  useEffect(() => () => {
    if (randomizeTimer.current !== null) window.clearTimeout(randomizeTimer.current);
  }, []);

  function randomizeTeams() {
    if (randomizeTimer.current !== null) window.clearTimeout(randomizeTimer.current);
    setIsRandomizing(true);
    draft.randomizeTeams();
    randomizeTimer.current = window.setTimeout(() => setIsRandomizing(false), 1450);
  }

  return (
    <>
      <header className="app-page-header draft-header">
        <div className="app-page-header__top">
        <div>
          <p className="page-eyebrow">ELKAMUSAEV EVENTS CENTER</p>
          <h1 className="page-title">TEAM DRAFT</h1>
        </div>

        <div className="draft-header__status">
          <strong>
            {isRandomizing
              ? "FORMING TEAMS"
              : !draft.hasTeams
              ? "ASSIGN PLAYERS"
              : draft.isComplete
                ? "DRAFT COMPLETE"
                : `ROUND ${draft.currentStep?.round} · ${currentTeamName} · ${draft.currentStep?.action === "ban" ? "BAN" : "PICK"}${draft.mirrorEnabled && draft.currentStep?.action === "pick" ? " · MIRROR ON" : ""}`}
          </strong>
        </div>
        </div>
      </header>

        <div className="app-page-nav draft-header__nav-row">
          {!isOverlay && (
            <div className="draft-header__controls">
            <ModeSwitch activeMode="draft" onChange={(mode) => {
              if (mode === "roster") onShowRoster();
              if (mode === "versus") onShowVersus();
              if (mode === "bracket") onShowBracket();
              if (mode === "rating") onShowRating();
              if (mode === "king") onShowKing(); if (mode === "tierlist") onShowTierList();
            }} />
            <button type="button" onClick={() => setIsEditorOpen(true)}>Players</button>
            <button
              className={`is-mirror ${draft.mirrorEnabled ? "is-on" : ""}`}
              type="button"
              aria-label={draft.mirrorEnabled ? "Mirror on" : "Mirror off"}
              aria-pressed={draft.mirrorEnabled}
              onClick={draft.toggleMirror}
            >
              Mirror
            </button>
            <button className="is-accent" type="button" disabled={isRandomizing} onClick={randomizeTeams}>
              {isRandomizing ? "Shuffling..." : "Shuffle"}
            </button>
            <button type="button" disabled={draft.selections.length === 0} onClick={draft.undo}>Undo pick</button>
            <button type="button" disabled={draft.selections.length === 0} onClick={draft.resetDraft}>Reset draft</button>
            <button className="is-match" type="button" disabled={!draft.isComplete} onClick={() => setIsMatchesOpen(true)}>Match</button>
            </div>
          )}

          <div className="draft-rounds">
          {draftRoundRules.map((rule) => (
            <div className={draft.currentStep?.round === rule.round ? "is-active" : ""} key={rule.round}>
              <span>ROUND {rule.round}</span>
              <strong>{rule.bans} {rule.bans === 1 ? "BAN" : "BANS"} · {rule.picks} {rule.picks === 1 ? "PICK" : "PICKS"}</strong>
            </div>
          ))}
          </div>
        </div>

      <section className="draft-layout">
        <DraftTeamPanel
          teamId="fire"
          name={draft.teamNames.fire}
          players={firePlayers}
          selections={draft.selections}
          mirroredIds={mirroredIds}
          fightersById={fightersById}
          isActive={draft.currentStep?.teamId === "fire"}
          isDealing={isRandomizing}
          revealVersion={draft.shuffleVersion}
        />

        <div className="draft-roster" aria-label="Draft fighter roster">
          {fighters.map((fighter, index) => {
            const { ban, picks } = getFighterDraftState(draft.selections, fighter.id);
            const canSelect = draft.hasTeams
              && !draft.isComplete
              && !isRandomizing
              && canSelectFighter(draft.selections, fighter.id, draft.currentStep, draft.mirrorEnabled);

            return (
              <DraftFighterCard
                fighter={fighter}
                index={index}
                key={fighter.id}
                selections={[...picks, ...(ban ? [ban] : [])]}
                teamNames={draft.teamNames}
                currentStep={draft.currentStep}
                locked={!draft.hasTeams || draft.isComplete || isRandomizing}
                canSelect={canSelect}
                onSelect={draft.selectFighter}
              />
            );
          })}
        </div>

        <DraftTeamPanel
          teamId="shadow"
          name={draft.teamNames.shadow}
          players={shadowPlayers}
          selections={draft.selections}
          mirroredIds={mirroredIds}
          fightersById={fightersById}
          isActive={draft.currentStep?.teamId === "shadow"}
          isDealing={isRandomizing}
          revealVersion={draft.shuffleVersion}
        />
      </section>

      {isEditorOpen && (
        <PlayerEditorDialog
          players={draft.players}
          assignments={draft.assignments}
          teamNames={draft.teamNames}
          onCancel={() => setIsEditorOpen(false)}
          onSave={(players, teamNames, assignments) => {
            draft.updateSetup(players, teamNames, assignments);
            setIsEditorOpen(false);
          }}
        />
      )}

      {isMatchesOpen && (
        <DraftMatchesDialog
          fightersById={fightersById}
          matchWinners={draft.matchWinners}
          matchParticipants={draft.matchParticipants}
          picks={picks}
          ratingRecorded={draft.ratingRecorded}
          sessionId={draft.sessionId}
          teamNames={draft.teamNames}
          teamPlayers={{ fire: firePlayers, shadow: shadowPlayers }}
          onClose={() => setIsMatchesOpen(false)}
          onRecordResults={(results) => {
            onRecordRating(results);
            draft.markRatingRecorded();
          }}
          onSelectParticipant={draft.selectMatchParticipant}
          onSelectWinner={draft.selectMatchWinner}
        />
      )}
    </>
  );
}
