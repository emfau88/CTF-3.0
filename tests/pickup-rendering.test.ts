import assert from "node:assert/strict";
import test from "node:test";
import type Phaser from "phaser";
import {
  createEmptyWorldState,
  createPickupState,
  createWorldSnapshot,
  V2_ARENA_PICKUP_PARITY_CONFIG,
  type PickupState,
} from "../src/core";
import { PhaserArenaPickupRenderer } from
  "../src/adapters/phaser/PhaserArenaPickupRenderer";
import { PhaserArenaRendererPort } from
  "../src/adapters/phaser/PhaserArenaRendererPort";

class DisplayObjectStub {
  name = "";
  visible = true;
  text = "";
  y = 0;
  destroyed = false;
  circles = 0;
  arcs = 0;
  children: DisplayObjectStub[] = [];
  constructor(readonly texture?: string) {}
  setName(name: string) { this.name = name; return this; }
  setVisible(visible: boolean) { this.visible = visible; return this; }
  setText(text: string) { this.text = text; return this; }
  setY(y: number) { this.y = y; return this; }
  setPosition(_x: number, y: number) { this.y = y; return this; }
  setDepth(_depth: number) { return this; }
  setScale(_scale: number) { return this; }
  setAlpha(_alpha: number) { return this; }
  setTint(_tint: number) { return this; }
  setBlendMode(_mode: number) { return this; }
  setOrigin(_origin: number) { return this; }
  play(_animation: string) { return this; }
  lineStyle(_width: number, _color: number, _alpha: number) { return this; }
  strokeCircle(_x: number, _y: number, _radius: number) { this.circles++; return this; }
  beginPath() { return this; }
  arc(_x: number, _y: number, _radius: number, _start: number, _end: number) {
    this.arcs++; return this;
  }
  strokePath() { return this; }
  clear() { this.circles = 0; this.arcs = 0; return this; }
  add(children: DisplayObjectStub[]) { this.children.push(...children); return this; }
  destroy(children = false) {
    this.destroyed = true;
    if (children) for (const child of this.children) child.destroy();
  }
}

function rendererFixture() {
  const containers: DisplayObjectStub[] = [];
  const scene = {
    time: { now: 0 },
    textures: { exists: () => true },
    anims: { exists: () => true },
    add: {
      container: (_x: number, _y: number) => {
        const container = new DisplayObjectStub();
        containers.push(container);
        return container;
      },
      image: (_x: number, _y: number, texture: string) => new DisplayObjectStub(texture),
      sprite: (_x: number, _y: number, texture: string) => new DisplayObjectStub(texture),
      graphics: () => new DisplayObjectStub(),
      text: () => new DisplayObjectStub(),
    },
  };
  const renderer = new PhaserArenaPickupRenderer(scene as unknown as Phaser.Scene);
  const render = (pickups: PickupState[]) => {
    const world = createEmptyWorldState("team-deathmatch");
    world.pickups = pickups;
    renderer.render(createWorldSnapshot(world));
  };
  return { renderer, containers, scene, render };
}

test("death drops render only the weapon, with no station, glow, ring or label", () => {
  for (const type of ["rocket", "rail", "pulse", "disc", "grenade", "shard"] as const) {
    const { render, containers, scene } = rendererFixture();
    const drop = createPickupState({
      id: `drop-${type}`, type, position: { x: 320, y: 240 },
      value: 7, origin: "death-drop", expiresAfterMs: 4_000,
    }, V2_ARENA_PICKUP_PARITY_CONFIG);
    render([drop]);
    const child = (name: string) => containers[0]!.children.find((node) => node.name === name)!;
    const assertWeaponOnly = () => {
      assert.equal(child("icon").visible, true);
      assert.equal(child("icon").y, 0, "drop rests at the death position");
      for (const name of ["pad", "pad-energy", "pad-glow", "respawn-label"]) {
        assert.equal(child(name).visible, false, `${type}: ${name} must not be visible`);
      }
      assert.equal(child("respawn-label").text, "");
      assert.equal(child("state-ring").circles, 0);
      assert.equal(child("state-ring").arcs, 0);
    };
    assertWeaponOnly();
    scene.time.now = 3_900;
    drop.expiresRemainingMs = 100;
    drop.value = 3;
    render([drop]);
    assertWeaponOnly();
    render([]);
    assert.equal(containers[0]!.destroyed, true, "expired/collected drop leaves no visual residue");
  }
});

test("fixed map pickups retain their station and respawn countdown", () => {
  const { render, containers } = rendererFixture();
  const pickup = createPickupState({
    id: "map-pulse", type: "pulse", position: { x: 675, y: 700 },
  }, V2_ARENA_PICKUP_PARITY_CONFIG);
  render([pickup]);
  const child = (name: string) => containers[0]!.children.find((node) => node.name === name)!;
  for (const name of ["pad", "pad-energy", "pad-glow", "icon"]) {
    assert.equal(child(name).visible, true);
  }
  assert.equal(child("respawn-label").visible, false);
  pickup.lifeState = "inactive";
  pickup.respawnRemainingMs = 2_500;
  render([pickup]);
  assert.equal(child("pad").visible, true);
  assert.equal(child("pad-glow").visible, true);
  assert.equal(child("pad-energy").visible, false);
  assert.equal(child("icon").visible, false);
  assert.equal(child("respawn-label").visible, true);
  assert.equal(child("respawn-label").text, "3");
  assert.equal(child("state-ring").circles, 1);
  assert.equal(child("state-ring").arcs, 1);
});

test("spawn-pad particles are emitted only by active fixed map pickups", () => {
  const world = createEmptyWorldState("team-deathmatch");
  world.pickups = [
    createPickupState({
      id: "drop", type: "pulse", position: { x: 300, y: 240 },
      origin: "death-drop", expiresAfterMs: 4_000,
    }, V2_ARENA_PICKUP_PARITY_CONFIG),
    createPickupState({
      id: "fixed", type: "rail", position: { x: 600, y: 240 },
    }, V2_ARENA_PICKUP_PARITY_CONFIG),
    createPickupState({
      id: "inactive", type: "rocket", position: { x: 900, y: 240 },
    }, V2_ARENA_PICKUP_PARITY_CONFIG),
  ];
  world.pickups[2]!.lifeState = "inactive";
  let allocations = 0;
  // Exercise the real emitter without constructing the unrelated arena/camera.
  const emitter = Reflect.get(PhaserArenaRendererPort.prototype, "renderSpawnPadParticles");
  const state = {
    scene: { time: { now: 0 } },
    lastRenderTimeMs: 0,
    spawnPadParticleTimerMs: 0,
    spawnPadParticles: [] as { x: number }[],
    spawnPadParticlePool: [],
    acquireSpawnPadParticleView: () => {
      allocations++;
      return {
        setTint() { return this; }, setVisible() { return this; },
        setPosition() { return this; }, setDisplaySize() { return this; },
        setAlpha() { return this; },
      };
    },
  };
  emitter.call(state, createWorldSnapshot(world));
  assert.equal(allocations, 1);
  assert.ok(Math.abs(state.spawnPadParticles[0]!.x - 600) <= 14);
  world.pickups = [world.pickups[0]!];
  state.scene.time.now = 200;
  emitter.call(state, createWorldSnapshot(world));
  assert.equal(allocations, 1, "a drop must never emit a spawn-pad particle");
});
