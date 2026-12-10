import Phaser from "phaser";
import { preloadArenaAssets } from "../../../assets";
import { playerSkinPortraitAssetStem } from "../../../playerSkinPreference";
import { readLeagueMatchRosterPresentation } from "../../../meta/league";
import {
  readV2Route,
  resolveV2TeamSizes,
  type V2PlayerSkinId,
} from "../../../v2Route";
import { prefersV2TouchControls } from "../../../v2Controls";
import { loadLabSession } from "../../../labSession";
import {
  ArenaBotControllerGroup,
  ClassicCtfMode,
  createArenaBotControllerGroup,
  createBotArchetypePersonality,
  createArenaRoster,
  createClassicCtfWorldState,
  createOneFlagWorldState,
  createTeamDeathmatchWorldState,
  GameplayCoreRuntime,
  OneFlagMode,
  resolveWorldMap,
  TeamDeathmatchMode,
  toggleClassicCtfTeamCommand,
  weaponAmmo,
  weaponCooldown,
  type ArenaWeaponId,
  type ClassicCtfManualTeamCommand,
  type ClassicCtfTeamCommand,
  type WorldMapData,
  V2_ACTOR_LIFECYCLE_CONFIG,
  V2_COLLISION_GROUNDWORK_CONFIG,
  V2_GAMEPLAY_RUNTIME_TIMING_CONFIG,
  createPlaytestTelemetryState,
  recordPlaytestFrame,
  summarizePlaytestTelemetry,
  type PlaytestTelemetryState,
} from "../../../core";
import {
  PLAYTEST_REQUEST_EVENT,
  PLAYTEST_TELEMETRY_EVENT,
} from "../../../playtestReport";
import {
  AugmentedInputAdapter,
  type InputAdapterPort,
} from "../../input";
import {
  PhaserDiagnosticInputAdapter,
} from "../PhaserDiagnosticInputAdapter";
import { PhaserArenaAudioPort } from "../PhaserArenaAudioPort";
import {
  PhaserArenaRendererPort,
  type ArenaCollisionDiagnostics,
} from "../PhaserArenaRendererPort";
import { PhaserGameBridge } from "../PhaserGameBridge";
import { PhaserMobileInputAdapter } from "../PhaserMobileInputAdapter";
import { PhaserArenaHudPort } from "../PhaserArenaHudPort";
import { PhaserWeaponEffectsPort } from "../PhaserWeaponEffectsPort";
import {
  BotTraversalSmokeController,
  configureBotTraversalSmokeWorld,
  createBotTraversalSmokeSetup,
} from "../BotTraversalSmoke";
import { PhaserBotTraversalSmokeOverlay } from "../PhaserBotTraversalSmokeOverlay";
import {
  GAMEPLAY_V2_HUD_SCENE_KEY,
  GameplayV2HudScene,
} from "./GameplayV2HudScene";
import { requiredV2CharacterSkinIds } from "../v2CharacterPresentation";
import { bindArenaLoadingUi } from "../../../arenaLoadingUi";
import { PhaserMatchStartOverlay } from "../PhaserMatchStartOverlay";
import {
  CORE_ARENA_LIFECYCLE_EVENT,
  type TutorialAction,
  type PlatformLifecycleState,
} from "../../../platform";
import {
  QUALIFIER_TDM_CONFIG,
  QUALIFIER_TUTORIAL_EVENT,
  createQualifierWorld,
  detectQualifierTutorialActions,
  isQualifierMatch,
} from "../../../qualifier";

export class GameplayV2Scene extends Phaser.Scene {
  private bridge?: PhaserGameBridge;
  private inputAdapter?: InputAdapterPort;
  private menuKey?: Phaser.Input.Keyboard.Key;
  private pauseForVisibility = false;
  private pauseForOverlay = false;
  private skipNextFrame = false;
  private lastReportedMatchSignature = "";
  private playtestTelemetry?: PlaytestTelemetryState;
  private traversalSmokeOverlay?: PhaserBotTraversalSmokeOverlay;
  private mapPreviewRenderer?: PhaserArenaRendererPort;
  private mapPreviewResize?: () => void;
  private hudScene?: GameplayV2HudScene;
  private matchStartOverlay?: PhaserMatchStartOverlay;
  private qualifierActive = false;
  private qualifierLastPointer?: { x: number; y: number };
  private readonly qualifierReportedActions = new Set<TutorialAction>();

  constructor() {
    super("GameplayV2Scene");
  }

  preload(): void {
    const search = new URLSearchParams(window.location.search);
    const route = readV2Route(search);
    const map = resolveWorldMap(route.map);
    bindArenaLoadingUi(this, map.displayName);
    const leagueRosterPresentation = readLeagueMatchRosterPresentation(search);
    const captainSkinId = leagueRosterPresentation?.captainSkinId ?? route.skin;
    const characterRosterPresentation = leagueRosterPresentation
      ? {
          blueBotSkinIds: [leagueRosterPresentation.playerWingmanSkinId],
          redSkinIds: leagueRosterPresentation.opponentSkinIds,
        }
      : undefined;
    preloadArenaAssets(this, {
      mapId: map.id,
      mapTheme: map.presentation.theme,
      characterSkinIds: requiredV2CharacterSkinIds(
        route.teamSize,
        captainSkinId,
        characterRosterPresentation,
      ),
      playerHudPortraitAssetStem: playerSkinPortraitAssetStem(captainSkinId),
    });
  }

  create(): void {
    const search = new URLSearchParams(window.location.search);
    const route = readV2Route(search);
    const leagueRosterPresentation = readLeagueMatchRosterPresentation(search);
    const captainSkinId = leagueRosterPresentation?.captainSkinId ?? route.skin;
    const characterRosterPresentation = leagueRosterPresentation
      ? {
          blueBotSkinIds: [leagueRosterPresentation.playerWingmanSkinId],
          redSkinIds: leagueRosterPresentation.opponentSkinIds,
        }
      : undefined;
    const isTeamDeathmatch = route.mode === "tdm";
    const isClassicCtf = route.mode === "ctf";
    const isOneFlag = route.mode === "one-flag";
    const selectedMap = resolveWorldMap(route.map);
    this.qualifierActive = isQualifierMatch(search);
    const collisionDiagnostics: ArenaCollisionDiagnostics =
      search.get("landmarkDebug") === "1"
        ? "landmarks"
        : search.get("clearanceHeatmap") === "1"
        ? "heatmap"
        : search.get("collisionDebug") === "1"
        ? "solids"
        : "off";
    if (search.get("mapPreview") === "1") {
      this.createMapPreview(selectedMap, route.skin, collisionDiagnostics);
      this.events.once(Phaser.Scenes.Events.SHUTDOWN, this.shutdown, this);
      return;
    }
    this.scene.launch(GAMEPLAY_V2_HUD_SCENE_KEY);
    this.hudScene = this.scene.get(
      GAMEPLAY_V2_HUD_SCENE_KEY,
    ) as GameplayV2HudScene;
    this.scene.bringToTop(GAMEPLAY_V2_HUD_SCENE_KEY);
    const traversalSmokeSetup =
      search.get("traversalSmoke") === "1" &&
      isTeamDeathmatch &&
      route.players === "bot" &&
      route.teamSize === 1
        ? createBotTraversalSmokeSetup(
          selectedMap,
          search.get("traversalLink") ?? undefined,
        )
        : null;
    // Product V2 routes only resolve arena modes via readV2Route().
    const useMobileControls = prefersV2TouchControls(route.controls);
    const useBotOpponent = prefersBotOpponent(route.players, useMobileControls);
    const humanActorIds = route.players === "bot"
      ? ["blue-player"]
      : ["blue-player", "red-player"];
    const labSession = loadLabSession();
    this.playtestTelemetry = labSession.settings.telemetry
      ? createPlaytestTelemetryState(humanActorIds)
      : undefined;
    const teamSizes = resolveV2TeamSizes(route);
    const botParticipants = createArenaRoster(teamSizes).filter(
      (participant) => !humanActorIds.includes(participant.actorId),
    );
    const leaguePersonalityByActorId = leagueRosterPresentation
      ? {
          "blue-player-2": createBotArchetypePersonality(
            leagueRosterPresentation.playerWingmanArchetypeId,
            2,
          ),
          "red-player": createBotArchetypePersonality(
            leagueRosterPresentation.opponentArchetypeIds[0],
            1,
          ),
          "red-player-2": createBotArchetypePersonality(
            leagueRosterPresentation.opponentArchetypeIds[1],
            2,
          ),
        }
      : undefined;
    const botControllers = traversalSmokeSetup
      ? new ArenaBotControllerGroup([
          new BotTraversalSmokeController(traversalSmokeSetup),
        ])
      : createArenaBotControllerGroup({
        modeId: isClassicCtf
          ? "classic-ctf"
          : isOneFlag
          ? "one-flag"
          : "team-deathmatch",
        map: selectedMap,
        participants: botParticipants,
        humanActorIds,
        difficultyByTeam: {
          blue: route.blueBotDifficulty,
          red: route.redBotDifficulty,
        },
        personalityByActorId: leaguePersonalityByActorId,
        botRules: labSession.botRules,
      });
    this.sound.mute = route.sfx === "off";
    const runtime = new GameplayCoreRuntime({
      mode: isClassicCtf
        ? new ClassicCtfMode(selectedMap)
        : isOneFlag
        ? new OneFlagMode(selectedMap)
        : new TeamDeathmatchMode(
          this.qualifierActive ? QUALIFIER_TDM_CONFIG : undefined,
        ),
      createWorld: () => {
        const world = isClassicCtf
          ? createClassicCtfWorldState(selectedMap, { teamSizes })
          : isOneFlag
          ? createOneFlagWorldState(selectedMap, { teamSizes })
          : this.qualifierActive
            ? createQualifierWorld(selectedMap, teamSizes)
            : createTeamDeathmatchWorldState(selectedMap, { teamSizes });
        return traversalSmokeSetup
          ? configureBotTraversalSmokeWorld(world, traversalSmokeSetup)
          : world;
      },
      humanActorIds,
      startCountdownMs: traversalSmokeSetup
        ? 0
        : V2_GAMEPLAY_RUNTIME_TIMING_CONFIG.matchStartCountdownMs,
    });
    const readBlueWeaponStatus = (weaponId: ArenaWeaponId) => {
      const actor = (this.bridge?.snapshot ?? runtime.snapshot).actors.find(
        (candidate) => candidate.id === "blue-player",
      );
      if (!actor) return { ammo: 0, cooldownMs: 0 };
      return {
        ammo: weaponAmmo(actor.weapons, weaponId),
        cooldownMs: weaponCooldown(actor.weapons, weaponId),
      };
    };
    const mobileInput = useMobileControls
      ? new PhaserMobileInputAdapter(
        this,
        "blue-player",
        false,
        readBlueWeaponStatus,
        () => this.bridge?.snapshot ?? runtime.snapshot,
        this.hudScene,
      )
      : undefined;
    let activeTeamCommand: ClassicCtfTeamCommand = "auto";
    const requestTeamCommand = (
      selected: ClassicCtfManualTeamCommand,
    ): void => {
      activeTeamCommand = toggleClassicCtfTeamCommand(
        activeTeamCommand,
        selected,
      );
      botControllers.setTeamCommand("blue", activeTeamCommand);
      hud.showTeamCommand(activeTeamCommand);
    };
    const hud = new PhaserArenaHudPort(
      this.hudScene,
      useMobileControls,
      useBotOpponent,
      captainSkinId,
      isClassicCtf && useBotOpponent ? requestTeamCommand : undefined,
    );
    const playerInput = useMobileControls && mobileInput
      ? mobileInput
      : new PhaserDiagnosticInputAdapter(
        this,
        useBotOpponent ? "tdm-solo" : "tdm",
        readBlueWeaponStatus,
        () => this.bridge?.snapshot ?? runtime.snapshot,
        "blue-player",
        isClassicCtf && useBotOpponent ? requestTeamCommand : undefined,
        this.hudScene,
      );
    this.inputAdapter = botControllers.size > 0
      ? new AugmentedInputAdapter(
        playerInput,
        () => this.bridge?.snapshot ?? runtime.snapshot,
        botControllers,
      )
      : playerInput;
    this.bridge = new PhaserGameBridge(runtime, {
      renderer: new PhaserArenaRendererPort(
        this,
        selectedMap,
        useBotOpponent ? "blue-player" : undefined,
        captainSkinId,
        useBotOpponent,
        1,
        useMobileControls ? "mobile" : "desktop",
        collisionDiagnostics,
        characterRosterPresentation,
        humanActorIds,
      ),
      audio: new PhaserArenaAudioPort(this, "blue-player"),
      diagnostics: hud,
      effects: new PhaserWeaponEffectsPort(this, "blue-player"),
      hud,
    });
    this.bridge.initialize();
    if (this.qualifierActive) {
      this.qualifierLastPointer = {
        x: this.input.activePointer.x,
        y: this.input.activePointer.y,
      };
    }
    if (this.hudScene) {
      this.matchStartOverlay = new PhaserMatchStartOverlay(this.hudScene);
      this.matchStartOverlay.render(this.bridge.snapshot.match);
    }
    if (traversalSmokeSetup) {
      this.traversalSmokeOverlay = new PhaserBotTraversalSmokeOverlay(
        traversalSmokeSetup,
      );
      this.traversalSmokeOverlay.render(this.bridge.snapshot);
    }
    this.publishMatchState();
    window.addEventListener("v2-sfx-changed", this.handleSfxChanged);
    window.addEventListener("v2-overlay-state", this.handleOverlayState);
    window.addEventListener(PLAYTEST_REQUEST_EVENT, this.handlePlaytestRequest);
    this.pauseForVisibility = document.hidden || !document.hasFocus();
    window.addEventListener(
      CORE_ARENA_LIFECYCLE_EVENT,
      this.handlePlatformLifecycle,
    );

    if (this.input.keyboard) {
      this.menuKey = this.input.keyboard.addKey(
        Phaser.Input.Keyboard.KeyCodes.M,
      );
    }
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, this.shutdown, this);
  }

  update(_time: number, delta: number): void {
    if (!this.bridge || !this.inputAdapter) {
      return;
    }
    if (this.pauseForVisibility || this.pauseForOverlay || document.hidden) {
      return;
    }
    if (this.menuKey && Phaser.Input.Keyboard.JustDown(this.menuKey)) {
      window.dispatchEvent(new CustomEvent("v2-request-pause"));
      return;
    }
    if (this.skipNextFrame) {
      this.skipNextFrame = false;
      this.inputAdapter.reset();
      return;
    }
    const frame = this.inputAdapter.readFrame(delta);
    const aimMoved = this.readQualifierAimMovement();
    const result = this.bridge.advance(frame);
    if (this.playtestTelemetry) {
      recordPlaytestFrame(
        this.playtestTelemetry,
        this.bridge.snapshot,
        result.events,
        this.isActorOnScreen,
      );
    }
    if (this.qualifierActive) {
      for (const action of detectQualifierTutorialActions({
        frame,
        events: result.events,
        aimMoved,
      })) {
        this.reportQualifierAction(action);
      }
    }
    this.matchStartOverlay?.render(this.bridge.snapshot.match);
    this.traversalSmokeOverlay?.render(this.bridge.snapshot);
    this.publishMatchState();
  }

  private shutdown(): void {
    window.removeEventListener("v2-sfx-changed", this.handleSfxChanged);
    window.removeEventListener("v2-overlay-state", this.handleOverlayState);
    window.removeEventListener(PLAYTEST_REQUEST_EVENT, this.handlePlaytestRequest);
    this.playtestTelemetry = undefined;
    window.removeEventListener(
      CORE_ARENA_LIFECYCLE_EVENT,
      this.handlePlatformLifecycle,
    );
    this.bridge?.dispose();
    this.mapPreviewRenderer?.dispose();
    this.traversalSmokeOverlay?.dispose();
    this.matchStartOverlay?.dispose();
    this.inputAdapter?.dispose();
    if (this.scene.isActive(GAMEPLAY_V2_HUD_SCENE_KEY)) {
      this.scene.stop(GAMEPLAY_V2_HUD_SCENE_KEY);
    }
    this.menuKey?.destroy();
    this.bridge = undefined;
    if (this.mapPreviewResize) {
      this.scale.off("resize", this.mapPreviewResize);
    }
    document.body.classList.remove("v2-map-preview");
    this.inputAdapter = undefined;
    this.menuKey = undefined;
    this.traversalSmokeOverlay = undefined;
    this.mapPreviewRenderer = undefined;
    this.mapPreviewResize = undefined;
    this.matchStartOverlay = undefined;
    this.hudScene = undefined;
    this.qualifierActive = false;
    this.qualifierLastPointer = undefined;
    this.qualifierReportedActions.clear();
    this.pauseForVisibility = false;
    this.pauseForOverlay = false;
    this.skipNextFrame = false;
    this.lastReportedMatchSignature = "";
  }

  private createMapPreview(
    map: WorldMapData,
    skin: V2PlayerSkinId,
    collisionDiagnostics: ArenaCollisionDiagnostics,
  ): void {
    document.body.classList.add("v2-map-preview");
    this.mapPreviewRenderer = new PhaserArenaRendererPort(
      this,
      map,
      undefined,
      skin,
      false,
      1,
      "desktop",
      collisionDiagnostics,
    );
    const bounds = map.geometry.bounds;
    this.mapPreviewResize = () => {
      const camera = this.cameras.main;
      const width = bounds.maxX - bounds.minX;
      const height = bounds.maxY - bounds.minY;
      camera
        .setBounds(bounds.minX, bounds.minY, width, height)
        .setZoom(Math.min(camera.width / width, camera.height / height))
        .centerOn(
          bounds.minX + width / 2,
          bounds.minY + height / 2,
        );
    };
    this.scale.on("resize", this.mapPreviewResize);
    this.mapPreviewResize();
  }

  private readonly handleSfxChanged = (event: Event): void => {
    const enabled = Boolean(
      (event as CustomEvent<{ enabled?: boolean }>).detail?.enabled,
    );
    this.sound.mute = !enabled;
  };

  private readonly handlePlatformLifecycle = (event: Event): void => {
    const state = (event as CustomEvent<PlatformLifecycleState>).detail;
    this.pauseForVisibility = state?.shouldPause ?? true;
    this.skipNextFrame = true;
    this.inputAdapter?.reset();
  };

  private readonly handleOverlayState = (event: Event): void => {
    this.pauseForOverlay = Boolean(
      (event as CustomEvent<{ paused?: boolean }>).detail?.paused,
    );
    if (this.pauseForOverlay) {
      this.inputAdapter?.reset();
    }
  };

  private readQualifierAimMovement(): boolean {
    if (!this.qualifierActive) return false;
    const pointer = this.input.activePointer;
    const previous = this.qualifierLastPointer;
    this.qualifierLastPointer = { x: pointer.x, y: pointer.y };
    return Boolean(previous && Math.hypot(
      pointer.x - previous.x,
      pointer.y - previous.y,
    ) >= 8);
  }

  private reportQualifierAction(action: TutorialAction): void {
    if (this.qualifierReportedActions.has(action)) return;
    this.qualifierReportedActions.add(action);
    window.dispatchEvent(new window.CustomEvent(QUALIFIER_TUTORIAL_EVENT, {
      detail: { action },
    }));
  }

  /** Owner playtest: answers the result dialog with this match's telemetry. */
  private readonly handlePlaytestRequest = (): void => {
    if (!this.playtestTelemetry) return;
    window.dispatchEvent(new CustomEvent(PLAYTEST_TELEMETRY_EVENT, {
      detail: summarizePlaytestTelemetry(this.playtestTelemetry),
    }));
  };

  /** Whether an actor was inside the visible camera area (with its radius). */
  private readonly isActorOnScreen = (actorId: string): boolean | undefined => {
    const actor = this.bridge?.snapshot.actors.find((candidate) => candidate.id === actorId);
    const view = this.cameras.main?.worldView;
    if (!actor || !view || view.width <= 0 || view.height <= 0) return undefined;
    return actor.position.x + actor.radius >= view.x &&
      actor.position.x - actor.radius <= view.right &&
      actor.position.y + actor.radius >= view.y &&
      actor.position.y - actor.radius <= view.bottom;
  };

  private publishMatchState(): void {
    const hudState = this.bridge?.hudState;
    if (!hudState) {
      return;
    }
    const resultKey = hudState.matchResult?.kind === "winner"
      ? `${hudState.matchResult.kind}:${hudState.matchResult.winnerEntryId}`
      : hudState.matchResult?.kind ?? "none";
    const stats = this.bridge?.snapshot.matchStats.entries ?? [];
    const controlledActor = this.bridge?.snapshot.actors.find((actor) =>
      actor.id === "blue-player"
    );
    const playerRespawnMs = controlledActor?.lifeState === "falling"
      ? (controlledActor.respawn?.remainingMs ?? 0) +
        V2_ACTOR_LIFECYCLE_CONFIG.respawnDelayMs -
        V2_COLLISION_GROUNDWORK_CONFIG.fallDurationMs
      : controlledActor?.respawn?.remainingMs ?? 0;
    const statsKey = stats.map((entry) =>
      `${entry.actorId}:${entry.kills}:${entry.deaths}:${entry.flagPickups}:${entry.flagCaptures}:${entry.flagReturns}`
    ).join("|");
    const respawnKey = `${controlledActor?.lifeState ?? "missing"}:${Math.ceil(playerRespawnMs / 100)}`;
    const signature = `${hudState.phase}:${resultKey}:${statsKey}:${respawnKey}`;
    if (signature === this.lastReportedMatchSignature) {
      return;
    }
    this.lastReportedMatchSignature = signature;
    window.dispatchEvent(new CustomEvent("v2-match-state", {
      detail: {
        phase: hudState.phase,
        result: hudState.matchResult ?? null,
        scores: hudState.scores,
        stats,
        playerLifeState: controlledActor?.lifeState,
        playerRespawnMs,
      },
    }));
  }
}

function prefersBotOpponent(
  players: string,
  mobileControls: boolean,
): boolean {
  if (players === "bot") {
    return true;
  }
  if (players === "local") {
    return false;
  }
  return mobileControls;
}
