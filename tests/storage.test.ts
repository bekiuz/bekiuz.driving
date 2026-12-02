import assert from 'node:assert/strict';
import test from 'node:test';

import {
  DEFAULT_PROFILE,
  DEFAULT_SETTINGS,
  loadGameSettings,
  loadPlayerProfile,
  normalizeGameSettings,
  normalizePlayerProfile,
  saveGameSettings,
  savePlayerProfile,
} from '../src/services/storage';

const PROFILE_KEY = 'bekiuz_drive_profile_v1';
const SETTINGS_KEY = 'bekiuz_drive_settings_v1';

function installStorage(initial: Record<string, string> = {}, blocked = false) {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const values = new Map(Object.entries(initial));

  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem(key: string) {
        if (blocked) throw new Error('Storage access denied');
        return values.get(key) ?? null;
      },
      setItem(key: string, value: string) {
        if (blocked) throw new Error('Storage access denied');
        values.set(key, value);
      },
    },
  });

  return {
    values,
    restore() {
      if (previous) Object.defineProperty(globalThis, 'localStorage', previous);
      else delete (globalThis as unknown as Record<string, unknown>).localStorage;
    },
  };
}

test('malformed saved profile falls back to a fresh default profile', () => {
  const storage = installStorage({ [PROFILE_KEY]: '{broken json' });
  try {
    const profile = loadPlayerProfile();
    assert.equal(profile.currency, DEFAULT_PROFILE.currency);
    assert.deepEqual(profile.unlockedCarIds, ['apex_sprint']);
  } finally {
    storage.restore();
  }
});

test('profile normalization rejects unknown cars and unsafe progress values', () => {
  const profile = normalizePlayerProfile({
    currency: -50,
    selectedCarId: 'unknown_car',
    unlockedCarIds: ['unknown_car', 'apex_sprint', 'apex_sprint'],
    carUpgrades: { apex_sprint: { engine: 9, transmission: 3 } },
    bestTrackTimes: { downtown_circuit: 65000, unknown_track: 1000, bridge_velocity: -1 },
    totalRacesFinished: -1,
    totalDriftScore: Number.POSITIVE_INFINITY,
  });

  assert.equal(profile.currency, DEFAULT_PROFILE.currency);
  assert.equal(profile.selectedCarId, 'apex_sprint');
  assert.deepEqual(profile.unlockedCarIds, ['apex_sprint']);
  assert.equal(profile.carUpgrades.apex_sprint.engine, 1);
  assert.equal(profile.carUpgrades.apex_sprint.transmission, 3);
  assert.deepEqual(profile.bestTrackTimes, { downtown_circuit: 65000 });
  assert.equal(profile.totalRacesFinished, 0);
  assert.equal(profile.totalDriftScore, 0);
});

test('valid unlocked cars and customizations are preserved', () => {
  const profile = normalizePlayerProfile({
    currency: 4200,
    selectedCarId: 'veloce_gt',
    unlockedCarIds: ['apex_sprint', 'veloce_gt'],
    carCustomizations: {
      veloce_gt: {
        bodyColor: '#123abc',
        secondaryColor: '#010203',
        rimColor: '#aabbcc',
        neonColor: 'none',
        finish: 'matte',
      },
    },
  });

  assert.equal(profile.currency, 4200);
  assert.equal(profile.selectedCarId, 'veloce_gt');
  assert.equal(profile.carCustomizations.veloce_gt.bodyColor, '#123abc');
  assert.equal(profile.carCustomizations.veloce_gt.finish, 'matte');
});

test('game settings reject invalid ranges and enum values', () => {
  const settings = normalizeGameSettings({
    masterVolume: 2,
    engineVolume: 0.25,
    sfxVolume: Number.NaN,
    musicEnabled: false,
    graphicsQuality: 'ultra',
    steeringSensitivity: -1,
    cameraDistance: 'cinematic',
    touchControls: 'voice',
  });

  assert.equal(settings.masterVolume, DEFAULT_SETTINGS.masterVolume);
  assert.equal(settings.engineVolume, 0.25);
  assert.equal(settings.sfxVolume, DEFAULT_SETTINGS.sfxVolume);
  assert.equal(settings.musicEnabled, false);
  assert.equal(settings.graphicsQuality, DEFAULT_SETTINGS.graphicsQuality);
  assert.equal(settings.steeringSensitivity, DEFAULT_SETTINGS.steeringSensitivity);
  assert.equal(settings.cameraDistance, DEFAULT_SETTINGS.cameraDistance);
  assert.equal(settings.touchControls, DEFAULT_SETTINGS.touchControls);
});

test('save helpers persist normalized profile and settings', () => {
  const storage = installStorage();
  try {
    savePlayerProfile({ ...DEFAULT_PROFILE, currency: -10 } as typeof DEFAULT_PROFILE);
    saveGameSettings({ ...DEFAULT_SETTINGS, masterVolume: 5 });

    assert.equal(JSON.parse(storage.values.get(PROFILE_KEY) || '{}').currency, DEFAULT_PROFILE.currency);
    assert.equal(JSON.parse(storage.values.get(SETTINGS_KEY) || '{}').masterVolume, DEFAULT_SETTINGS.masterVolume);
  } finally {
    storage.restore();
  }
});

test('blocked browser storage never crashes profile or settings access', () => {
  const storage = installStorage({}, true);
  try {
    assert.doesNotThrow(() => loadPlayerProfile());
    assert.doesNotThrow(() => loadGameSettings());
    assert.doesNotThrow(() => savePlayerProfile(DEFAULT_PROFILE));
    assert.doesNotThrow(() => saveGameSettings(DEFAULT_SETTINGS));
  } finally {
    storage.restore();
  }
});
