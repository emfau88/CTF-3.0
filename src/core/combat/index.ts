export {
  resolveNearestValidEnemy,
  type NearestValidEnemyResult,
} from "./NearestValidEnemyResolver";
export {
  V2_DIAGNOSTIC_BLASTER_CONFIG,
  type DiagnosticWeaponConfig,
} from "./DiagnosticWeaponConfig";
export {
  fireDiagnosticProjectile,
  type DiagnosticFireResult,
} from "./diagnosticWeapon";
export type {
  ProjectileId,
  ProjectileLifeState,
  ProjectileState,
  ProjectileWeaponId,
  LobProjectileState,
  HomingProjectileState,
} from "./projectile";
export {
  updateProjectiles,
  type ProjectileUpdateResult,
} from "./updateProjectiles";
export {
  V2_BASIC_AUTOSHOOT_PARITY_CONFIG,
  type BasicAutoAttackConfig,
} from "./BasicAutoAttackConfig";
export { fireBasicAttack, updateBasicAutoAttacks } from "./basicAutoAttack";
export {
  V2_V1_WEAPON_PARITY_CONFIG,
  type V1WeaponConfig,
} from "./V1WeaponConfig";
export {
  DIRECT_PROJECTILE_SPEEDS,
  fireV1Weapons,
  type V1WeaponDamageRequest,
  type V1WeaponDamageResolver,
} from "./v1Weapons";
