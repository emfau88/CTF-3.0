import type { ActorState } from "../actors";
import type { WorldSnapshot } from "../world";
import { hasLineOfSight } from "./BotCombatOpportunity";

/**
 * v2 information fairness: what a bot team may know about an enemy.
 *
 * An enemy is known when one of the team's active actors sees it (in
 * range and line of sight) or when it carries an objective, which the HUD
 * shows to every player.
 */
export function enemyKnownToTeam(
  enemy: Readonly<ActorState>,
  teamId: string | null,
  snapshot: WorldSnapshot,
  sightRange: number,
): boolean {
  if (isObjectiveCarrier(enemy, snapshot)) return true;
  return snapshot.actors.some((watcher) =>
    watcher.lifeState === "active" &&
    watcher.teamId !== null &&
    watcher.teamId === teamId &&
    Math.hypot(
        enemy.position.x - watcher.position.x,
        enemy.position.y - watcher.position.y,
      ) <= sightRange &&
    hasLineOfSight(
      watcher.position,
      enemy.position,
      snapshot.geometry.solids,
    )
  );
}

export function isObjectiveCarrier(
  actor: Readonly<ActorState>,
  snapshot: WorldSnapshot,
): boolean {
  return snapshot.objectives.some((objective) =>
    objective.state.status === "carried" &&
    objective.state.interactingActorId === actor.id
  );
}
