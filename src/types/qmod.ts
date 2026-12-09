export type ModLoaderType = 'Scotland2' | 'QuestLoader';

export type WorkspaceSection =
  | 'hooks'
  | 'config'
  | 'analyzer'
  | 'code'
  | 'manifest'
  | 'build'
  | 'inspector';

export interface TargetGamePreset {
  id: string;
  label: string;
  packageId: string;
  packageVersion: string;
  playerClass: string;
  notes: string;
}

export interface ModDependency {
  id: string;
  versionRange: string;
  downloadIfMissing?: string;
}

export interface ColorPreset {
  id: string;
  name: string;
  hex: string;
}

export interface CosmeticItem {
  id: string;
  name: string;
  category: 'Cabeza' | 'Cara' | 'Cuerpo' | 'Mano';
  unityObjectName: string;
}

export interface Il2CppBindings {
  playerNamespace: string;
  playerClass: string;
  colorClass: string;
  colorMethod: string;
  cosmeticsClass: string;
  cosmeticsMethod: string;
}

export interface ColorChangerConfig {
  enabled: boolean;
  rainbowMode: boolean;
  rainbowSpeed: number;
  syncOverPhoton: boolean;
  presets: ColorPreset[];
}

export interface CosmeticsChangerConfig {
  enabled: boolean;
  allowInMatch: boolean;
  fallbackGameObjectSearch: boolean;
  items: CosmeticItem[];
}

export interface SpeedBoostConfig {
  enabled: boolean;
  maxJumpSpeed: number;
  jumpMultiplier: number;
  velocityLimit: number;
  onlyModdedLobbies: boolean;
}

export interface LongArmsConfig {
  enabled: boolean;
  armScale: number;
  handOffsetMeters: number;
}

export interface AirPlatformsConfig {
  enabled: boolean;
  platformSize: number;
  stickyGrip: boolean;
  colorHex: string;
}

export interface LowGravityConfig {
  enabled: boolean;
  gravityY: number;
  toggleWithTrigger: boolean;
}

export interface VisualModsConfig {
  enabled: boolean;
  nightVision: boolean;
  clearFog: boolean;
  ambientBoost: number;
  fovZoom: number;
  thirdPersonCam: boolean;
}

export interface WristMenuConfig {
  enabled: boolean;
  hand: 'left' | 'right';
  toggleButton: 'Y' | 'X' | 'Menu' | 'GripPlusTrigger';
  tabSwitchButton: 'X' | 'A' | 'Menu' | 'Grip';
  menuScale: 'normal' | 'large' | 'extra_large';
  menuTitle: string;
  hapticFeedback: boolean;
}

export interface NoClipConfig {
  enabled: boolean;
  activationButton: 'B' | 'Y' | 'GripBoth';
}

export interface HookModuleConfig {
  wristMenu: WristMenuConfig;
  colorChanger: ColorChangerConfig;
  visualMods: VisualModsConfig;
  cosmeticsChanger: CosmeticsChangerConfig;
  speedBoost: SpeedBoostConfig;
  longArms: LongArmsConfig;
  airPlatforms: AirPlatformsConfig;
  lowGravity: LowGravityConfig;
  noClip: NoClipConfig;
}

export interface QmodProjectConfig {
  presetId: string;
  modId: string;
  modName: string;
  author: string;
  version: string;
  description: string;
  packageId: string;
  packageVersion: string;
  modloader: ModLoaderType;
  isLibrary: boolean;
  useLateLoad: boolean;
  ndkVersion: 'r26d' | 'r27b';
  cppStandard: 'c++20' | 'c++23';
  dependencies: ModDependency[];
  il2cpp: Il2CppBindings;
  hooks: HookModuleConfig;
}

export interface GeneratedFile {
  path: string;
  language: 'json' | 'cpp' | 'cmake' | 'powershell' | 'markdown';
  content: string;
  description: string;
}

export interface ValidationIssue {
  severity: 'error' | 'warning' | 'ok';
  title: string;
  detail: string;
}

export interface InspectedSoFile {
  name: string;
  sizeBytes: number;
  isValidElf: boolean;
  architecture: string;
  isArm64: boolean;
}

export interface InspectedQmodResult {
  fileName: string;
  fileSizeBytes: number;
  entries: { name: string; sizeBytes: number; dir: boolean }[];
  rawModJson: string | null;
  parsedModJson: Record<string, unknown> | null;
  soFiles: InspectedSoFile[];
  issues: ValidationIssue[];
}
