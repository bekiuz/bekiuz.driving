/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { PlayerProfile, GameSettings } from '../types/game';
import { CARS } from '../data/cars';
import { TRACKS } from '../data/tracks';

const PROFILE_KEY = 'bekiuz_drive_profile_v1';
const SETTINGS_KEY = 'bekiuz_drive_settings_v1';

export const DEFAULT_PROFILE: PlayerProfile = {
  currency: 1200,
  selectedCarId: 'apex_sprint',
  unlockedCarIds: ['apex_sprint'],
  carUpgrades: {
    apex_sprint: { engine: 1, transmission: 1, suspension: 1, brakes: 1, nitro: 1 },
    veloce_gt: { engine: 1, transmission: 1, suspension: 1, brakes: 1, nitro: 1 },
    hyperion_r: { engine: 1, transmission: 1, suspension: 1, brakes: 1, nitro: 1 },
    bmw_m4: { engine: 1, transmission: 1, suspension: 1, brakes: 1, nitro: 1 },
    mercedes_amg: { engine: 1, transmission: 1, suspension: 1, brakes: 1, nitro: 1 },
    bugatti_chiron: { engine: 1, transmission: 1, suspension: 1, brakes: 1, nitro: 1 },
    ferrari_488: { engine: 1, transmission: 1, suspension: 1, brakes: 1, nitro: 1 },
  },
  carCustomizations: {
    apex_sprint: {
      bodyColor: '#e11d48',
      secondaryColor: '#18181b',
      rimColor: '#d4d4d8',
      neonColor: '#00f0ff',
      finish: 'gloss',
    },
    veloce_gt: {
      bodyColor: '#f59e0b',
      secondaryColor: '#09090b',
      rimColor: '#eab308',
      neonColor: '#ffb700',
      finish: 'metallic',
    },
    hyperion_r: {
      bodyColor: '#06b6d4',
      secondaryColor: '#18181b',
      rimColor: '#27272a',
      neonColor: '#39ff14',
      finish: 'matte',
    },
    bmw_m4: {
      bodyColor: '#2563eb',
      secondaryColor: '#09090b',
      rimColor: '#d4d4d8',
      neonColor: 'none',
      finish: 'metallic',
    },
    mercedes_amg: {
      bodyColor: '#a1a1aa',
      secondaryColor: '#09090b',
      rimColor: '#d4d4d8',
      neonColor: 'none',
      finish: 'metallic',
    },
    bugatti_chiron: {
      bodyColor: '#0e7490',
      secondaryColor: '#18181b',
      rimColor: '#eab308',
      neonColor: '#00f0ff',
      finish: 'metallic',
    },
    ferrari_488: {
      bodyColor: '#dc2626',
      secondaryColor: '#18181b',
      rimColor: '#d4d4d8',
      neonColor: 'none',
      finish: 'gloss',
    },
  },
  bestTrackTimes: {},
  totalRacesFinished: 0,
  totalDriftScore: 0,
};

export const DEFAULT_SETTINGS: GameSettings = {
  masterVolume: 0.8,
  engineVolume: 0.7,
  sfxVolume: 0.85,
  musicEnabled: true,
  graphicsQuality: 'high',
  steeringSensitivity: 1.0,
  cameraDistance: 'normal',
  touchControls: 'buttons',
};

const CAR_IDS = new Set(CARS.map((car) => car.id));
const TRACK_IDS = new Set(TRACKS.map((track) => track.id));
const UPGRADE_KEYS = ['engine', 'transmission', 'suspension', 'brakes', 'nitro'] as const;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function cloneDefaultProfile(): PlayerProfile {
  return JSON.parse(JSON.stringify(DEFAULT_PROFILE)) as PlayerProfile;
}

function readNonNegativeSafeInteger(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0
    ? value
    : fallback;
}

function readNonNegativeFiniteNumber(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0
    ? value
    : fallback;
}

function readUpgradeLevel(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= 5
    ? value
    : fallback;
}

function readHexColor(value: unknown, fallback: string): string {
  return typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value)
    ? value
    : fallback;
}

export function normalizePlayerProfile(value: unknown): PlayerProfile {
  const source = isRecord(value) ? value : {};
  const rawUnlocked = Array.isArray(source.unlockedCarIds)
    ? source.unlockedCarIds
    : DEFAULT_PROFILE.unlockedCarIds;
  const unlockedCarIds = Array.from(new Set(
    rawUnlocked.filter((id): id is string => typeof id === 'string' && CAR_IDS.has(id)),
  ));

  if (!unlockedCarIds.includes(DEFAULT_PROFILE.selectedCarId)) {
    unlockedCarIds.unshift(DEFAULT_PROFILE.selectedCarId);
  }

  const requestedCarId = typeof source.selectedCarId === 'string' && CAR_IDS.has(source.selectedCarId)
    ? source.selectedCarId
    : DEFAULT_PROFILE.selectedCarId;
  const selectedCarId = unlockedCarIds.includes(requestedCarId)
    ? requestedCarId
    : DEFAULT_PROFILE.selectedCarId;

  const rawUpgrades = isRecord(source.carUpgrades) ? source.carUpgrades : {};
  const carUpgrades = Object.fromEntries(CARS.map((car) => {
    const candidate = isRecord(rawUpgrades[car.id]) ? rawUpgrades[car.id] as Record<string, unknown> : {};
    const defaults = DEFAULT_PROFILE.carUpgrades[car.id];
    const upgrades = Object.fromEntries(UPGRADE_KEYS.map((key) => [
      key,
      readUpgradeLevel(candidate[key], defaults[key]),
    ]));
    return [car.id, upgrades];
  })) as unknown as PlayerProfile['carUpgrades'];

  const rawCustomizations = isRecord(source.carCustomizations) ? source.carCustomizations : {};
  const carCustomizations = Object.fromEntries(CARS.map((car) => {
    const candidate = isRecord(rawCustomizations[car.id])
      ? rawCustomizations[car.id] as Record<string, unknown>
      : {};
    const defaults = DEFAULT_PROFILE.carCustomizations[car.id];
    const finish = candidate.finish === 'gloss' || candidate.finish === 'matte' || candidate.finish === 'metallic'
      ? candidate.finish
      : defaults.finish;
    const neonColor = candidate.neonColor === 'none'
      ? 'none'
      : readHexColor(candidate.neonColor, defaults.neonColor);

    return [car.id, {
      bodyColor: readHexColor(candidate.bodyColor, defaults.bodyColor),
      secondaryColor: readHexColor(candidate.secondaryColor, defaults.secondaryColor),
      rimColor: readHexColor(candidate.rimColor, defaults.rimColor),
      neonColor,
      finish,
    }];
  })) as PlayerProfile['carCustomizations'];

  const bestTrackTimes: Record<string, number> = {};
  if (isRecord(source.bestTrackTimes)) {
    for (const [trackId, time] of Object.entries(source.bestTrackTimes)) {
      if (TRACK_IDS.has(trackId) && typeof time === 'number' && Number.isSafeInteger(time) && time > 0) {
        bestTrackTimes[trackId] = time;
      }
    }
  }

  return {
    currency: readNonNegativeSafeInteger(source.currency, DEFAULT_PROFILE.currency),
    selectedCarId,
    unlockedCarIds,
    carUpgrades,
    carCustomizations,
    bestTrackTimes,
    totalRacesFinished: readNonNegativeSafeInteger(source.totalRacesFinished, DEFAULT_PROFILE.totalRacesFinished),
    totalDriftScore: readNonNegativeFiniteNumber(source.totalDriftScore, DEFAULT_PROFILE.totalDriftScore),
  };
}

export function normalizeGameSettings(value: unknown): GameSettings {
  const source = isRecord(value) ? value : {};
  const volume = (candidate: unknown, fallback: number) =>
    typeof candidate === 'number' && Number.isFinite(candidate) && candidate >= 0 && candidate <= 1
      ? candidate
      : fallback;
  const steeringSensitivity =
    typeof source.steeringSensitivity === 'number' &&
    Number.isFinite(source.steeringSensitivity) &&
    source.steeringSensitivity > 0 &&
    source.steeringSensitivity <= 5
      ? source.steeringSensitivity
      : DEFAULT_SETTINGS.steeringSensitivity;

  return {
    masterVolume: volume(source.masterVolume, DEFAULT_SETTINGS.masterVolume),
    engineVolume: volume(source.engineVolume, DEFAULT_SETTINGS.engineVolume),
    sfxVolume: volume(source.sfxVolume, DEFAULT_SETTINGS.sfxVolume),
    musicEnabled: typeof source.musicEnabled === 'boolean' ? source.musicEnabled : DEFAULT_SETTINGS.musicEnabled,
    graphicsQuality: source.graphicsQuality === 'low' || source.graphicsQuality === 'medium' || source.graphicsQuality === 'high'
      ? source.graphicsQuality
      : DEFAULT_SETTINGS.graphicsQuality,
    steeringSensitivity,
    cameraDistance: source.cameraDistance === 'close' || source.cameraDistance === 'normal' ||
      source.cameraDistance === 'far' || source.cameraDistance === 'hood'
      ? source.cameraDistance
      : DEFAULT_SETTINGS.cameraDistance,
    touchControls: source.touchControls === 'buttons' || source.touchControls === 'slider'
      ? source.touchControls
      : DEFAULT_SETTINGS.touchControls,
  };
}

export function loadPlayerProfile(): PlayerProfile {
  try {
    const raw = localStorage.getItem(PROFILE_KEY);
    return raw ? normalizePlayerProfile(JSON.parse(raw)) : cloneDefaultProfile();
  } catch (e) {
    console.warn('[Storage] Error reading profile, using default:', e);
    return cloneDefaultProfile();
  }
}

export function savePlayerProfile(profile: PlayerProfile): void {
  try {
    localStorage.setItem(PROFILE_KEY, JSON.stringify(normalizePlayerProfile(profile)));
  } catch (e) {
    console.warn('[Storage] Error saving profile:', e);
  }
}

export function loadGameSettings(): GameSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    return raw ? normalizeGameSettings(JSON.parse(raw)) : { ...DEFAULT_SETTINGS };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveGameSettings(settings: GameSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(normalizeGameSettings(settings)));
  } catch (e) {
    console.warn('[Storage] Error saving settings:', e);
  }
}
