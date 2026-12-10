import type { ArenaWeaponId } from "../../core";

export interface DesktopWeaponKey {
  readonly weaponId: ArenaWeaponId;
  readonly held: boolean;
  readonly wasHeld: boolean;
}

export interface DesktopWeaponFireResolution {
  readonly selectedWeaponId: ArenaWeaponId;
  readonly fireWeaponId: ArenaWeaponId | null;
}

export type DesktopWeaponAvailability = (
  weaponId: ArenaWeaponId,
) => boolean;

export function normalizeDesktopWeaponSelection(
  selectedWeaponId: ArenaWeaponId,
  roster: readonly ArenaWeaponId[],
  available: DesktopWeaponAvailability,
): ArenaWeaponId {
  if (roster.includes(selectedWeaponId) && available(selectedWeaponId)) {
    return selectedWeaponId;
  }

  return roster.find((weaponId) => weaponId === "whip" && available(weaponId)) ??
    roster.find(available) ??
    roster[0] ??
    "whip";
}

export function cycleDesktopWeaponSelection(
  selectedWeaponId: ArenaWeaponId,
  steps: number,
  roster: readonly ArenaWeaponId[],
  available: DesktopWeaponAvailability,
): ArenaWeaponId {
  const usable = roster.filter(available);
  if (usable.length === 0) {
    return normalizeDesktopWeaponSelection(selectedWeaponId, roster, available);
  }

  const current = normalizeDesktopWeaponSelection(
    selectedWeaponId,
    roster,
    available,
  );
  const currentIndex = Math.max(0, usable.indexOf(current));
  const integerSteps = Math.trunc(steps);
  const nextIndex = ((currentIndex + integerSteps) % usable.length + usable.length) %
    usable.length;
  return usable[nextIndex]!;
}

export function resolveDesktopWeaponFire(input: {
  readonly selectedWeaponId: ArenaWeaponId;
  readonly roster: readonly ArenaWeaponId[];
  readonly available: DesktopWeaponAvailability;
  readonly selectKeys: readonly DesktopWeaponKey[];
  readonly pointerHeld: boolean;
  readonly pointerWasHeld: boolean;
}): DesktopWeaponFireResolution {
  // Weapon keys only select a usable weapon; only the left mouse button
  // fires. Switching weapons therefore never fires by accident (owner
  // playtest, 2026-12-10). A semi-automatic weapon picked while the button
  // is still held waits for the next click.
  const pressedKey = input.selectKeys.find((key) =>
    key.held &&
    !key.wasHeld &&
    input.roster.includes(key.weaponId) &&
    input.available(key.weaponId)
  );
  const selectedWeaponId = normalizeDesktopWeaponSelection(
    pressedKey?.weaponId ?? input.selectedWeaponId,
    input.roster,
    input.available,
  );

  return {
    selectedWeaponId,
    fireWeaponId: shouldFireDesktopWeapon(
        selectedWeaponId,
        input.pointerHeld,
        input.pointerWasHeld,
      )
      ? selectedWeaponId
      : null,
  };
}

export function shouldFireDesktopWeapon(
  weaponId: ArenaWeaponId,
  held: boolean,
  wasHeld: boolean,
): boolean {
  return held && (isAutomaticDesktopWeapon(weaponId) || !wasHeld);
}

export function isAutomaticDesktopWeapon(
  weaponId: ArenaWeaponId,
): boolean {
  return weaponId === "pulse" || weaponId === "shard";
}
