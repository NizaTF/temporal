import { QmodProjectConfig, TargetGamePreset } from '../types/qmod';

export const GAME_PRESETS: TargetGamePreset[] = [
  {
    id: 'gorilla-tag',
    label: 'Gorilla Tag (Meta Quest)',
    packageId: 'com.AnotherAxiom.GorillaTag',
    packageVersion: '1.1.78',
    playerClass: 'GorillaLocomotion::GTPlayer',
    notes:
      'Configurado para com.AnotherAxiom.GorillaTag en Meta Quest 3S con Scotland2 y ModsBeforeFriday (MBF). Verifica tu versionName real con ADB antes de instalar.',
  },
  {
    id: 'capuchin',
    label: 'Capuchin VR',
    packageId: 'com.Duttbust.Capuchin',
    packageVersion: '1.0.0',
    playerClass: 'CapuchinLocomotion::Player',
    notes: 'Fangame clásico de locomoción con Unity IL2CPP en arm64-v8a.',
  },
  {
    id: 'custom-fangame',
    label: 'Otro Fangame Unity IL2CPP',
    packageId: 'com.TuEstudio.MonkeVR',
    packageVersion: '0.1.0',
    playerClass: 'GorillaLocomotion::Player',
    notes: 'Configura manualmente el Package ID de tu APK compilado con Unity IL2CPP ARM64.',
  },
  {
    id: 'gilla-vr',
    label: 'GILLA VR (Protegido)',
    packageId: 'com.playgilla.gilla',
    packageVersion: '0.1.0',
    playerClass: 'GorillaLocomotion::Player',
    notes:
      'Aviso: GILLA VR incluye GillaGuard/GillaMeta que oculta il2cpp_init (0x0) e impide cargar Scotland2.',
  },
];

export const DEFAULT_PROJECT: QmodProjectConfig = {
  presetId: 'gorilla-tag',
  modId: 'monke-wrist-color',
  modName: 'Monke Wrist Color Menu',
  author: 'QuestDev',
  version: '1.0.0',
  description:
    'Mod menu 3D en tu brazo para cambiar colores RGB y modo Rainbow de forma segura en Gorilla Tag (Quest 3S).',
  packageId: 'com.AnotherAxiom.GorillaTag',
  packageVersion: '1.1.78',
  modloader: 'Scotland2',
  isLibrary: false,
  useLateLoad: true,
  ndkVersion: 'r26d',
  cppStandard: 'c++20',
  dependencies: [
    {
      id: 'scotland2',
      versionRange: '^0.1.6',
      downloadIfMissing: 'https://github.com/sc2ad/scotland2/releases/latest',
    },
  ],
  il2cpp: {
    playerNamespace: 'GorillaLocomotion',
    playerClass: 'GTPlayer',
    colorClass: 'GorillaTagger',
    colorMethod: 'UpdateColor',
    cosmeticsClass: 'CosmeticsController',
    cosmeticsMethod: 'ApplyCosmeticItemToSet',
  },
  hooks: {
    wristMenu: {
      enabled: true,
      hand: 'left',
      toggleButton: 'Y',
      tabSwitchButton: 'X',
      menuScale: 'large',
      menuTitle: 'Monke Wrist Studio',
      hapticFeedback: true,
    },
    colorChanger: {
      enabled: true,
      rainbowMode: true,
      rainbowSpeed: 0.65,
      syncOverPhoton: true,
      presets: [
        { id: 'emerald', name: 'Esmeralda', hex: '#10b981' },
        { id: 'crimson', name: 'Carmesí', hex: '#ef4444' },
        { id: 'gold', name: 'Oro', hex: '#f59e0b' },
        { id: 'cobalt', name: 'Cobalto', hex: '#3b82f6' },
        { id: 'cyan', name: 'Cian Neón', hex: '#06b6d4' },
        { id: 'purple', name: 'Púrpura Neón', hex: '#a855f7' },
        { id: 'rose', name: 'Oro Rosa', hex: '#fb7185' },
        { id: 'obsidian', name: 'Obsidiana', hex: '#0f172a' },
        { id: 'ghost', name: 'Blanco Ártico', hex: '#f8fafc' },
      ],
    },
    visualMods: {
      enabled: true,
      nightVision: false,
      clearFog: true,
      ambientBoost: 0.85,
      fovZoom: 75,
      thirdPersonCam: false,
    },
    cosmeticsChanger: {
      enabled: false,
      allowInMatch: false,
      fallbackGameObjectSearch: false,
      items: [
        {
          id: 'tophat',
          name: 'Sombrero de Copa',
          category: 'Cabeza',
          unityObjectName: 'TopHat',
        },
        {
          id: 'sunglasses',
          name: 'Gafas Negras',
          category: 'Cara',
          unityObjectName: 'Sunglasses',
        },
      ],
    },
    speedBoost: {
      enabled: false,
      maxJumpSpeed: 8.5,
      jumpMultiplier: 1.35,
      velocityLimit: 0.45,
      onlyModdedLobbies: true,
    },
    longArms: {
      enabled: false,
      armScale: 1.2,
      handOffsetMeters: 0.12,
    },
    airPlatforms: {
      enabled: false,
      platformSize: 0.34,
      stickyGrip: false,
      colorHex: '#10b981',
    },
    lowGravity: {
      enabled: false,
      gravityY: -4.9,
      toggleWithTrigger: true,
    },
    noClip: {
      enabled: false,
      activationButton: 'B',
    },
  },
};

export interface QuestBuildStep {
  id: string;
  title: string;
  detail: string;
  command?: string;
}

export const QUEST_BUILD_STEPS: QuestBuildStep[] = [
  {
    id: 'dev-mode',
    title: '1. Comprobar Package ID y versión exacta de Gorilla Tag',
    detail:
      'Conecta tu Meta Quest 3S por USB-C con Modo Desarrollador activo y verifica la versión real instalada para ponerla en "Versión objetivo del juego" en Configuración.',
    command: 'adb shell dumpsys package com.AnotherAxiom.GorillaTag | grep versionName',
  },
  {
    id: 'mbf-scotland2',
    title: '2. Parchear Gorilla Tag con ModsBeforeFriday (MBF) / Scotland2',
    detail:
      'Parchea Gorilla Tag con ModsBeforeFriday (recomendado en Quest 3S) o QuestPatcher usando Scotland2 para habilitar la carga de mods .qmod de forma segura.',
  },
  {
    id: 'compile-so',
    title: '3. Compilar el Mod Menu ARM64 (arm64-v8a) con build.bat',
    detail:
      'Descarga el proyecto .zip, descomprímelo y haz doble clic en build.bat (detecta tu Android NDK automáticamente) para generar libmonke_wrist_color.so y el .qmod.',
    command: 'build.bat',
  },
  {
    id: 'install-qmod',
    title: '4. Instalar el .qmod y probar el cambio de color en tu brazo',
    detail:
      'Instala el .qmod desde MBF o QuestPatcher. Entra al juego (usa modo local o salas Modded para ir 100% seguro), pulsa Y para abrir el menú en tu brazo izquierdo y toca un color con la mano derecha.',
    command: 'adb logcat -s QuestHook Scotland2 monke-wrist-color',
  },
];
