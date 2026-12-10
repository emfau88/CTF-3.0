import type {
  ActorState,
  TeamId,
  WorldPosition,
} from "../actors";
import type { GameModeId } from "../modes";
import { enemyKnownToTeam } from "./BotTeamKnowledge";
import type { ArenaParticipant } from "../spawning";
import type { WorldMapData, WorldSnapshot } from "../world";
import {
  BOT_DIFFICULTY_PROFILES,
  type BotDifficultyProfile,
  type BotPersonality,
} from "./BotDifficulty";
import {
  selectBotRouteLandmark,
  selectBotStrategicPickup,
} from "./BotStrategicPlanning";
import type {
  ClassicCtfBotRole,
  ClassicCtfTeamCommand,
} from "./ClassicCtfBotDecisionController";

export type OneFlagBotTacticalRole =
  | "runner"
  | "carrier"
  | "escort"
  | "screen"
  | "interceptor"
  | "cutoff"
  | "controller";

export interface BotTeamAssignment {
  readonly actorId: string;
  readonly combatTargetActorId: string | null;
  readonly classicCtfRole: ClassicCtfBotRole | null;
  readonly classicCtfCommand: ClassicCtfTeamCommand;
  readonly classicCtfEmergencyDuty: boolean;
  readonly oneFlagRole: OneFlagBotTacticalRole | null;
  readonly reservedPickupId: string | null;
  readonly routeLandmarkId: string | null;
  readonly reason: string;
}

export class ArenaBotTeamCoordinator {
  private readonly commands = new Map<TeamId, ClassicCtfTeamCommand>();
  private readonly assignments = new Map<string, BotTeamAssignment>();
  private readonly classicRoleMemory = new Map<TeamId, {
    readonly defenderId: string | null;
    readonly supportId: string | null;
    readonly expiresAtMs: number;
  }>();
  private readonly oneFlagFormationMemory = new Map<TeamId, {
    readonly situationKey: string;
    readonly primaryId: string | null;
    readonly secondaryId: string | null;
    readonly expiresAtMs: number;
  }>();
  private lastSnapshotTimeMs = Number.NaN;

  constructor(
    private readonly modeId: GameModeId,
    private readonly map: WorldMapData,
    private readonly participants: readonly ArenaParticipant[],
    private readonly humanActorIds: readonly string[] = [],
    private readonly difficultyByActorId: ReadonlyMap<
      string,
      BotDifficultyProfile
    > = new Map(),
    private readonly personalityByActorId: ReadonlyMap<
      string,
      BotPersonality
    > = new Map(),
  ) {}

  assignmentFor(
    actorId: string,
    snapshot: WorldSnapshot,
  ): BotTeamAssignment | null {
    if (snapshot.timeMs !== this.lastSnapshotTimeMs) {
      this.rebuildAssignments(snapshot);
    }
    return this.assignments.get(actorId) ?? null;
  }

  setTeamCommand(teamId: TeamId, command: ClassicCtfTeamCommand): void {
    this.commands.set(teamId, command);
    this.lastSnapshotTimeMs = Number.NaN;
  }

  reset(): void {
    this.commands.clear();
    this.assignments.clear();
    this.classicRoleMemory.clear();
    this.oneFlagFormationMemory.clear();
    this.lastSnapshotTimeMs = Number.NaN;
  }

  private rebuildAssignments(snapshot: WorldSnapshot): void {
    this.assignments.clear();
    this.lastSnapshotTimeMs = snapshot.timeMs;
    for (const teamId of ["blue", "red"] as const) {
      const teamParticipants = this.participants.filter((participant) =>
        participant.teamId === teamId
      );
      if (teamParticipants.length === 0) continue;
      const actors = teamParticipants
        .map((participant) =>
          snapshot.actors.find((actor) => actor.id === participant.actorId)
        )
        .filter((actor): actor is Readonly<ActorState> =>
          actor !== undefined && actor.lifeState === "active"
        );
      if (this.modeId === "team-deathmatch") {
        this.assignTdmTeam(actors, snapshot);
      } else if (this.modeId === "classic-ctf") {
        this.assignClassicCtfTeam(teamId, actors, snapshot);
      } else if (this.modeId === "one-flag") {
        this.assignOneFlagTeam(teamId, actors, snapshot);
      }
      this.applyStrategicAssignments(teamParticipants, actors, snapshot);
    }
  }

  private assignTdmTeam(
    actors: readonly Readonly<ActorState>[],
    snapshot: WorldSnapshot,
  ): void {
    const allEnemies = snapshot.actors.filter((candidate) =>
      candidate.lifeState === "active" &&
      candidate.teamId !== null &&
      candidate.teamId !== actors[0]?.teamId
    );
    const reservations = new Map<string, number>();
    for (const actor of [...actors].sort(actorIdOrder)) {
      const difficulty = this.difficultyFor(actor.id);
      // v2: the team only shares what one of its players can see.
      const enemies = difficulty.fairness
        ? allEnemies.filter((enemy) =>
          enemyKnownToTeam(
            enemy,
            actor.teamId,
            snapshot,
            difficulty.awarenessRange,
          )
        )
        : allEnemies;
      const personality = this.personalityByActorId.get(actor.id);
      if (!difficulty.coordinatesCombatTargets) {
        this.assignments.set(actor.id, baseAssignment(actor.id, {
          reason: "tdm-independent-targeting",
        }));
        continue;
      }
      const target = [...enemies].sort((left, right) =>
        coordinatedTargetCost(
          actor,
          left,
          snapshot,
          reservations,
          (difficulty.id === "strong" ? .62 : .34) *
            (personality ? .72 + personality.teamwork * .46 : 1),
        ) - coordinatedTargetCost(
          actor,
          right,
          snapshot,
          reservations,
          (difficulty.id === "strong" ? .62 : .34) *
            (personality ? .72 + personality.teamwork * .46 : 1),
        ) ||
        left.id.localeCompare(right.id)
      )[0] ?? null;
      if (target) {
        reservations.set(target.id, (reservations.get(target.id) ?? 0) + 1);
      }
      this.assignments.set(actor.id, baseAssignment(actor.id, {
        combatTargetActorId: target?.id ?? null,
        reason: target
          ? `tdm-distributed-target:${target.id}`
          : "tdm-no-active-target",
      }));
    }
  }

  private assignClassicCtfTeam(
    teamId: TeamId,
    actors: readonly Readonly<ActorState>[],
    snapshot: WorldSnapshot,
  ): void {
    const ownBase = centerOf(
      teamId === "red" ? this.map.gameplay.redBase : this.map.gameplay.blueBase,
    );
    const midpoint = this.map.botProfile.tacticalZones.find((zone) =>
      zone.kind === "control"
    )?.position ?? centerOf(
      this.map.gameplay.combatZone ?? boundsRect(this.map),
    );
    const orderedForDefense = [...actors].sort((left, right) =>
      defenseRoleCost(left, ownBase, this.personalityByActorId) -
        defenseRoleCost(right, ownBase, this.personalityByActorId) ||
      left.id.localeCompare(right.id)
    );
    const fullTeamSize = snapshot.actors.filter((actor) =>
      actor.teamId === teamId
    ).length;
    const rememberedRoles = this.classicRoleMemory.get(teamId);
    const canKeepRoles = rememberedRoles &&
      snapshot.timeMs < rememberedRoles.expiresAtMs &&
      rememberedRoles.defenderId !== rememberedRoles.supportId &&
      actorIsAvailable(actors, rememberedRoles.defenderId) &&
      actorIsAvailable(actors, rememberedRoles.supportId);
    const computedDefender = fullTeamSize >= 2
      ? orderedForDefense[0]?.id ?? null
      : null;
    const computedSupport = [...actors]
      .filter((actor) => actor.id !== computedDefender)
      .sort((left, right) =>
        supportRoleCost(left, midpoint, this.personalityByActorId) -
          supportRoleCost(right, midpoint, this.personalityByActorId) ||
        left.id.localeCompare(right.id)
      )[0]?.id ?? null;
    const defender = canKeepRoles
      ? rememberedRoles.defenderId
      : computedDefender;
    const activeSupport = fullTeamSize >= 3
      ? canKeepRoles
        ? rememberedRoles.supportId
        : computedSupport
      : null;
    if (!canKeepRoles) {
      this.classicRoleMemory.set(teamId, {
        defenderId: defender,
        supportId: activeSupport,
        expiresAtMs: snapshot.timeMs + 3_000,
      });
    }
    const emergencyActors = classicCtfEmergencyResponders(
      teamId,
      actors,
      snapshot,
      ownBase,
    );
    const command = this.commands.get(teamId) ?? "auto";
    const human = snapshot.actors.find((actor) =>
      this.humanActorIds.includes(actor.id) &&
      actor.teamId === teamId &&
      actor.lifeState === "active"
    );
    const followActorId = command === "follow" && human
      ? [...actors].sort((left, right) =>
        distance(left.position, human.position) -
          distance(right.position, human.position) ||
        left.id.localeCompare(right.id)
      )[0]?.id ?? null
      : null;
    for (const actor of actors) {
      const role: ClassicCtfBotRole = actor.id === defender
        ? "defender"
        : actor.id === activeSupport
        ? "support"
        : "attacker";
      const actorCommand = distributedClassicCtfCommand(
        command,
        actor.id,
        role,
        followActorId,
      );
      const difficulty = this.difficultyFor(actor.id);
      const coordinatedObjectives = difficulty.coordinatesObjectives ||
        actorCommand !== "auto";
      const target = difficulty.coordinatesCombatTargets
        ? coordinatedCombatTarget(actor, snapshot, difficulty)
        : null;
      this.assignments.set(actor.id, baseAssignment(actor.id, {
        combatTargetActorId: target?.id ?? null,
        classicCtfRole: coordinatedObjectives ? role : null,
        classicCtfCommand: actorCommand,
        classicCtfEmergencyDuty:
          !difficulty.coordinatesObjectives ||
          emergencyActors.size === 0 || emergencyActors.has(actor.id),
        reason: coordinatedObjectives
          ? `ctf-${role}:${actorCommand}`
          : `ctf-independent-${role}`,
      }));
    }
  }

  private assignOneFlagTeam(
    teamId: TeamId,
    actors: readonly Readonly<ActorState>[],
    snapshot: WorldSnapshot,
  ): void {
    const flag = snapshot.objectives.find((objective) =>
      objective.kind === "neutral-flag"
    );
    const carrier = flag?.state.interactingActorId
      ? snapshot.actors.find((actor) =>
        actor.id === flag.state.interactingActorId &&
        actor.lifeState === "active"
      ) ?? null
      : null;
    const flagPosition = flag?.position ?? centerOf(boundsRect(this.map));
    const orderedToFlag = [...actors].sort((left, right) =>
      oneFlagPrimaryCost(
        left,
        flagPosition,
        carrier,
        teamId,
        this.personalityByActorId,
      ) - oneFlagPrimaryCost(
        right,
        flagPosition,
        carrier,
        teamId,
        this.personalityByActorId,
      ) || left.id.localeCompare(right.id)
    );
    const eligibleSupport = carrier?.teamId === teamId
      ? orderedToFlag.filter((actor) => actor.id !== carrier.id)
      : orderedToFlag;
    const situationKey = carrier
      ? `${carrier.teamId === teamId ? "ally" : "enemy"}:${carrier.id}:${carrier.lifeId}`
      : "flag-home";
    const rememberedFormation = this.oneFlagFormationMemory.get(teamId);
    const canKeepFormation = rememberedFormation &&
      rememberedFormation.situationKey === situationKey &&
      snapshot.timeMs < rememberedFormation.expiresAtMs &&
      rememberedFormation.primaryId !== rememberedFormation.secondaryId &&
      actorIsAvailable(eligibleSupport, rememberedFormation.primaryId) &&
      actorIsAvailable(eligibleSupport, rememberedFormation.secondaryId);
    const primary = canKeepFormation
      ? rememberedFormation.primaryId
      : eligibleSupport[0]?.id ?? null;
    const secondary = canKeepFormation
      ? rememberedFormation.secondaryId
      : eligibleSupport[1]?.id ?? null;
    if (!canKeepFormation) {
      this.oneFlagFormationMemory.set(teamId, {
        situationKey,
        primaryId: primary,
        secondaryId: secondary,
        expiresAtMs: snapshot.timeMs + 2_000,
      });
    }
    for (const actor of actors) {
      let role: OneFlagBotTacticalRole = "controller";
      if (carrier?.teamId === teamId) {
        if (actor.id === carrier.id) role = "carrier";
        else if (actor.id === primary) role = "escort";
        else if (actor.id === secondary) role = "screen";
      } else if (carrier && carrier.teamId !== teamId) {
        if (actor.id === primary) role = "interceptor";
        else if (actor.id === secondary) role = "cutoff";
      } else if (actor.id === primary) {
        role = "runner";
      }
      const difficulty = this.difficultyFor(actor.id);
      const target = difficulty.coordinatesCombatTargets
        ? coordinatedCombatTarget(actor, snapshot, difficulty)
        : null;
      const coordinatedRole = !carrier &&
          difficulty.landmarkRouteMode === "distributed" &&
          actor.id === secondary
        ? "runner"
        : difficulty.landmarkRouteMode === "distributed" &&
            actors.length <= 3 && role === "screen"
        ? "escort"
        : difficulty.landmarkRouteMode === "distributed" &&
            actors.length <= 3 && role === "cutoff"
        ? "interceptor"
        : role;
      const assignedRole = difficulty.coordinatesObjectives
        ? coordinatedRole
        : basicOneFlagRole(actor.id, teamId, carrier, primary);
      this.assignments.set(actor.id, baseAssignment(actor.id, {
        combatTargetActorId: target?.id ?? null,
        oneFlagRole: assignedRole,
        reason: difficulty.coordinatesObjectives
          ? `one-flag-${coordinatedRole}`
          : `one-flag-basic-${assignedRole}`,
      }));
    }
  }

  private applyStrategicAssignments(
    teamParticipants: readonly ArenaParticipant[],
    actors: readonly Readonly<ActorState>[],
    snapshot: WorldSnapshot,
  ): void {
    const reservedPickupIds = new Set<string>();
    const ordered = [...actors].sort((left, right) =>
      Number(this.difficultyFor(right.id).coordinatesPickups) -
        Number(this.difficultyFor(left.id).coordinatesPickups) ||
      left.id.localeCompare(right.id)
    );
    for (const actor of ordered) {
      const participant = teamParticipants.find((candidate) =>
        candidate.actorId === actor.id
      );
      const assignment = this.assignments.get(actor.id);
      if (!participant || !assignment) continue;
      const difficulty = this.difficultyFor(actor.id);
      const routeLandmark = selectBotRouteLandmark(
        this.map,
        actor,
        participant.slot,
        difficulty,
      );
      const pickup = difficulty.coordinatesPickups
        ? selectBotStrategicPickup({
          map: this.map,
          snapshot,
          actor,
          slot: participant.slot,
          difficulty,
          excludedPickupIds: reservedPickupIds,
          humanActorIds: this.humanActorIds,
        })
        : null;
      if (pickup) reservedPickupIds.add(pickup.id);
      this.assignments.set(actor.id, {
        ...assignment,
        reservedPickupId: pickup?.id ?? null,
        routeLandmarkId: routeLandmark?.id ?? null,
        reason: `${assignment.reason}:` +
          `${routeLandmark ? `route-${routeLandmark.id}` : "direct"}:` +
          `${pickup ? `reserve-${pickup.id}` : "no-reserve"}`,
      });
    }
  }

  private difficultyFor(actorId: string): BotDifficultyProfile {
    return this.difficultyByActorId.get(actorId) ??
      BOT_DIFFICULTY_PROFILES.normal;
  }
}

function defenseRoleCost(
  actor: Readonly<ActorState>,
  base: WorldPosition,
  personalities: ReadonlyMap<string, BotPersonality>,
): number {
  const personality = personalities.get(actor.id);
  return distance(actor.position, base) - (personality
    ? (personality.selfPreservation * .68 + personality.teamwork * .32) * 340
    : 0);
}

function supportRoleCost(
  actor: Readonly<ActorState>,
  midpoint: WorldPosition,
  personalities: ReadonlyMap<string, BotPersonality>,
): number {
  const personality = personalities.get(actor.id);
  return distance(actor.position, midpoint) - (personality
    ? (personality.teamwork * .65 + personality.objectiveFocus * .35) * 280
    : 0);
}

function oneFlagPrimaryCost(
  actor: Readonly<ActorState>,
  flagPosition: WorldPosition,
  carrier: Readonly<ActorState> | null,
  teamId: TeamId,
  personalities: ReadonlyMap<string, BotPersonality>,
): number {
  const personality = personalities.get(actor.id);
  if (!personality) return distance(actor.position, flagPosition);
  const roleAffinity = !carrier
    ? personality.objectiveFocus * .8 + personality.aggression * .2
    : carrier.teamId === teamId
    ? personality.teamwork * .78 + personality.selfPreservation * .22
    : personality.objectiveFocus * .58 + personality.aggression * .42;
  return distance(actor.position, flagPosition) - roleAffinity * 360;
}

function basicOneFlagRole(
  actorId: string,
  teamId: TeamId,
  carrier: Readonly<ActorState> | null,
  primaryId: string | null,
): OneFlagBotTacticalRole {
  if (!carrier) return actorId === primaryId ? "runner" : "controller";
  if (carrier.teamId === teamId) {
    if (actorId === carrier.id) return "carrier";
    return actorId === primaryId ? "escort" : "controller";
  }
  return actorId === primaryId ? "interceptor" : "controller";
}

function actorIsAvailable(
  actors: readonly Readonly<ActorState>[],
  actorId: string | null,
): boolean {
  return actorId === null || actors.some((actor) => actor.id === actorId);
}

function baseAssignment(
  actorId: string,
  override: Partial<BotTeamAssignment>,
): BotTeamAssignment {
  return {
    actorId,
    combatTargetActorId: null,
    classicCtfRole: null,
    classicCtfCommand: "auto",
    classicCtfEmergencyDuty: true,
    oneFlagRole: null,
    reservedPickupId: null,
    routeLandmarkId: null,
    reason: "unassigned",
    ...override,
  };
}

function coordinatedCombatTarget(
  actor: Readonly<ActorState>,
  snapshot: WorldSnapshot,
  difficulty: BotDifficultyProfile,
): Readonly<ActorState> | null {
  return snapshot.actors
    .filter((candidate) =>
      candidate.lifeState === "active" &&
      candidate.teamId !== null &&
      candidate.teamId !== actor.teamId &&
      (
        !difficulty.fairness ||
        enemyKnownToTeam(
          candidate,
          actor.teamId,
          snapshot,
          difficulty.awarenessRange,
        )
      )
    )
    .sort((left, right) =>
      targetThreatScore(actor, right, snapshot) -
        targetThreatScore(actor, left, snapshot) ||
      left.id.localeCompare(right.id)
    )[0] ?? null;
}

function coordinatedTargetCost(
  actor: Readonly<ActorState>,
  target: Readonly<ActorState>,
  snapshot: WorldSnapshot,
  reservations: ReadonlyMap<string, number>,
  reservationPenalty: number,
): number {
  const objectiveCarrier = snapshot.objectives.some((objective) =>
    objective.state.interactingActorId === target.id &&
    objective.state.status === "carried"
  );
  return distance(actor.position, target.position) / 1_000 +
    (reservations.get(target.id) ?? 0) * reservationPenalty -
    (1 - target.health / Math.max(1, target.maxHealth)) * .18 -
    (objectiveCarrier ? .55 : 0);
}

function targetThreatScore(
  actor: Readonly<ActorState>,
  target: Readonly<ActorState>,
  snapshot: WorldSnapshot,
): number {
  const objectiveCarrier = snapshot.objectives.some((objective) =>
    objective.state.interactingActorId === target.id &&
    objective.state.status === "carried"
  );
  return 1 - Math.min(1, distance(actor.position, target.position) / 1_200) +
    (objectiveCarrier ? .8 : 0) +
    (1 - target.health / Math.max(1, target.maxHealth)) * .2;
}

function classicCtfEmergencyResponders(
  teamId: TeamId,
  actors: readonly Readonly<ActorState>[],
  snapshot: WorldSnapshot,
  ownBase: WorldPosition,
): ReadonlySet<string> {
  const ownFlag = snapshot.objectives.find((objective) =>
    objective.kind === "team-flag" &&
    objective.state.controllingTeamId === teamId
  );
  if (!ownFlag || ownFlag.state.status === "home") return new Set();
  const emergencyPoint = ownFlag.state.interactingActorId
    ? snapshot.actors.find((actor) =>
      actor.id === ownFlag.state.interactingActorId
    )?.position ?? ownFlag.position
    : ownFlag.position;
  const responderCount = actors.length >= 4 ? 2 : 1;
  return new Set(
    [...actors]
      .sort((left, right) =>
        (
          distance(left.position, emergencyPoint) +
          distance(left.position, ownBase) * .15
        ) -
          (
            distance(right.position, emergencyPoint) +
            distance(right.position, ownBase) * .15
          ) ||
        left.id.localeCompare(right.id)
      )
      .slice(0, responderCount)
      .map((actor) => actor.id),
  );
}

function distributedClassicCtfCommand(
  command: ClassicCtfTeamCommand,
  actorId: string,
  role: ClassicCtfBotRole,
  followActorId: string | null,
): ClassicCtfTeamCommand {
  if (command === "auto") return "auto";
  if (command === "follow") {
    return actorId === followActorId ? "follow" : "auto";
  }
  if (command === "defend") {
    return role === "defender" || role === "support" ? "defend" : "auto";
  }
  return role === "attacker" || role === "support" ? "attack" : "auto";
}

function actorIdOrder(
  left: Readonly<ActorState>,
  right: Readonly<ActorState>,
): number {
  return left.id.localeCompare(right.id);
}

function boundsRect(map: WorldMapData) {
  const bounds = map.geometry.bounds;
  return {
    x: bounds.minX,
    y: bounds.minY,
    width: bounds.maxX - bounds.minX,
    height: bounds.maxY - bounds.minY,
  };
}

function centerOf(rect: {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}): WorldPosition {
  return {
    x: rect.x + rect.width / 2,
    y: rect.y + rect.height / 2,
  };
}

function distance(left: WorldPosition, right: WorldPosition): number {
  return Math.hypot(right.x - left.x, right.y - left.y);
}
