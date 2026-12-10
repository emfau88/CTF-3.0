import assert from "node:assert/strict";
import test from "node:test";
import { DROWNED_SUN_TEMPLE_V2, FLOW_CIRCUIT_V2, HELIX_CANOPY_V2 } from "../src/core";
import { formatMapQualityProbeMarkdown, runMapQualityProbe } from "./map-quality-probe";

test("map quality probe keeps premium maps fully reachable", () => {
  const report = runMapQualityProbe({
    maps: [HELIX_CANOPY_V2, DROWNED_SUN_TEMPLE_V2, FLOW_CIRCUIT_V2],
    slideRuns: 16,
    sightlinePoints: 60,
  });
  for (const map of report.maps) {
    assert.deepEqual(map.unreachable, [], `${map.mapId} has unreachable spawns, pickups or bases`);
    assert.deepEqual(map.isolatedPocketAreas, [], `${map.mapId} has isolated walkable pockets`);
    assert.equal(map.jumpOnlyPocketCount, 0, `${map.mapId} has pockets reachable only by jumping`);
    assert.equal(map.walkableAreaShare > 25, true);
    assert.equal(map.slide.runs, 16);
    assert.equal(map.sightlines.length, 3);
  }
  const markdown = formatMapQualityProbeMarkdown(report, {
    runId: "test",
    timestamp: "test",
    gitCommit: "test",
    gitDirty: false,
  });
  assert.match(markdown, /helix-canopy-v2/);
});
