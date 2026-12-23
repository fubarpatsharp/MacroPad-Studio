/**
 * High-level device workflows (flashing and reading).
 *
 * Orchestrates `MacroPadHid` (transport) and `codec.js` (data translation),
 * reporting progress so the UI can drive a progress bar.
 */

import { LAYER_COUNT } from '../config/constants.js';
import { BUTTON_IDS, BUTTON_NAMES } from './usb-codes.js';
import { bindingToWire, lightingToWire, wireToBinding } from './codec.js';
import { formatControlTitle, isControlName } from '../config/controls.js';
import { layerDelay } from '../core/config-model.js';

/**
 * Validate and compile the entire configuration into a flash plan.
 * Throws an aggregate Error if any control fails encoding, ensuring
 * no partial writes occur on hardware.
 *
 * @param {object} config
 * @returns {Array<{ type: string, layer: number, buttonId?: number, name?: string, wire?: object, delay?: number, lightingWire?: object }>}
 */
export function planFlash(config) {
  const plan = [];
  const errors = [];

  for (let l = 1; l <= LAYER_COUNT; l += 1) {
    const layer = config.layers?.[l] || {};

    for (const [name, buttonId] of Object.entries(BUTTON_IDS)) {
      try {
        const wire = bindingToWire(layer[name]);
        plan.push({ type: 'button', layer: l, buttonId, name, wire });
      } catch (err) {
        errors.push(`Layer ${l} ${formatControlTitle(name)}: ${err.message}`);
      }
    }

    const delay = layerDelay(layer);
    plan.push({ type: 'delay', layer: l, delay });

    try {
      const lightingWire = lightingToWire(layer);
      plan.push({ type: 'lighting', layer: l, lightingWire });
    } catch (err) {
      errors.push(`Layer ${l} Lighting: ${err.message}`);
    }
  }

  if (errors.length > 0) {
    throw new Error(`Flash validation failed:\n• ${errors.join('\n• ')}`);
  }

  return plan;
}

/**
 * Flash the entire configuration (all layers, delays, and lighting) to the pad
 * and commit each write. Pre-validates everything first so no partial writes occur.
 *
 * @param {import('./hid-device.js').MacroPadHid} transport
 * @param {object} config
 * @param {(progress: { current: number, total: number, percent: number, stage: string, detail?: string }) => void} [onProgress]
 */
export async function flashDevice(transport, config, onProgress = () => {}) {
  // Pre-validate all layers and controls before issuing any hardware writes
  const plan = planFlash(config);

  const totalSteps = plan.length + 1;
  let currentStep = 0;

  const report = (stage, detail) => {
    currentStep += 1;
    const percent = Math.min(98, Math.round((currentStep / totalSteps) * 100));
    onProgress({ current: currentStep, total: totalSteps, percent, stage, detail });
  };

  for (const step of plan) {
    if (step.type === 'button') {
      await transport.writeButton(step.buttonId, step.layer, step.wire);
      report(`Writing Layer ${step.layer}`, `${formatControlTitle(step.name)}`);
    } else if (step.type === 'delay') {
      await transport.writeMacroDelay(step.layer, step.delay);
      report(`Writing Layer ${step.layer}`, 'Inter-key delay');
    } else if (step.type === 'lighting') {
      await transport.writeLayerLeds(step.layer, step.lightingWire);
      report(`Writing Layer ${step.layer}`, 'LED lighting & effect');
    }
  }

  onProgress({
    current: currentStep,
    total: totalSteps,
    percent: 99,
    stage: 'Finishing...',
    detail: 'Waiting for the pad to store the last change',
  });

  await transport.finishWrites();

  onProgress({
    current: totalSteps,
    total: totalSteps,
    percent: 100,
    stage: 'Flash Complete!',
    detail: 'Hardware ready',
  });
}

/**
 * Read back from hardware and verify that wire bindings match config.
 * @returns {Promise<{ ok: boolean, mismatches: Array<{ layer: number, control: string, expected: string, actual: string }> }>}
 */
export async function verifyFlash(transport, config) {
  const mismatches = [];
  const readBack = await readDevice(transport);

  for (let l = 1; l <= LAYER_COUNT; l += 1) {
    const layer = config.layers?.[l] || {};
    const readLayer = readBack[l] || {};

    for (const [name] of Object.entries(BUTTON_IDS)) {
      const expWire = bindingToWire(layer[name]);
      const actBinding = readLayer[name];
      const actWire = bindingToWire(actBinding);

      if (JSON.stringify(expWire) !== JSON.stringify(actWire)) {
        mismatches.push({
          layer: l,
          control: name,
          expected: String(layer[name] ?? 'none'),
          actual: String(actBinding ?? 'none'),
        });
      }
    }
  }

  return { ok: mismatches.length === 0, mismatches };
}

/**
 * Read memory across all 3 layers from hardware.
 *
 * @param {import('./hid-device.js').MacroPadHid} transport
 * @param {(progress: { layer: number, totalLayers: number }) => void} [onProgress]
 * @returns {Promise<Record<number, Record<string, string | string[]>>>}
 */
export async function readDevice(transport, onProgress = () => {}) {
  const result = {};

  for (let l = 1; l <= LAYER_COUNT; l += 1) {
    onProgress({ layer: l, totalLayers: LAYER_COUNT });
    const rawButtons = await transport.readLayer(l);
    const layerBindings = {};

    for (const [btnIdStr, wire] of Object.entries(rawButtons)) {
      const buttonId = Number.parseInt(btnIdStr, 10);
      const controlName = BUTTON_NAMES[buttonId];
      if (!controlName || !isControlName(controlName)) continue;

      const binding = wireToBinding(wire);
      if (binding !== undefined) {
        layerBindings[controlName] = binding;
      }
    }

    result[l] = layerBindings;
  }

  return result;
}
