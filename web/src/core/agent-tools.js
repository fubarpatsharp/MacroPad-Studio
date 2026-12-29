/**
 * WebMCP tools: let an in-browser AI agent read and edit the layout on screen.
 *
 * Agents can only change the on-screen layout. Writing to the physical pad is
 * deliberately not exposed: that stays behind the user's own "Flash" click.
 */

import { MEDIA_ACTIONS, MOUSE_ACTIONS } from '../config/actions.js';
import { LAYERS, MAX_DELAY_MS, MAX_MACRO_STEPS, UNBOUND } from '../config/constants.js';
import { CONTROL_NAMES } from '../config/controls.js';
import { KNOWN_KEY_IDS } from '../config/key-catalog.js';
import { LED_COLOR_NAMES, LED_EFFECTS } from '../config/led.js';
import { EDITOR_MODIFIERS } from '../config/modifiers.js';
import { stepsToBinding } from './bindings.js';
import { formatCombo, parseCombo } from './combo.js';
import { getLayer } from './config-model.js';
import { textToSteps } from './text-macro.js';

const ACTION_IDS = [...MEDIA_ACTIONS, ...MOUSE_ACTIONS].map((a) => a.id).concat(UNBOUND);
const EFFECT_NAMES = LED_EFFECTS.map((e) => e.aliases[0]);
const NOT_FLASHED = 'Changed on screen only. The user must click "Flash to Pad" to write it to the device.';

const layerSchema = { type: 'integer', enum: [...LAYERS], description: 'Hardware layer' };

function oneOf(value, allowed, label) {
  if (!allowed.includes(value)) {
    throw new Error(`Invalid ${label}: ${JSON.stringify(value)}. Use one of: ${allowed.join(', ')}`);
  }
  return value;
}

function parseStep(step) {
  const combo = parseCombo(step);
  const known = KNOWN_KEY_IDS.has(combo.key) && (combo.key !== UNBOUND || combo.modifiers.length > 0);
  if (!known) throw new Error(`Unknown key in step ${JSON.stringify(step)}. Call list_options for key names.`);
  return formatCombo(combo);
}

function toBinding({ steps, text, action }) {
  if ([steps, text, action].filter((v) => v !== undefined).length !== 1) {
    throw new Error('Provide exactly one of: steps, text, action');
  }
  if (action !== undefined) return oneOf(action, ACTION_IDS, 'action');
  if (text !== undefined) {
    const result = textToSteps(String(text));
    if (result.skipped.length > 0) throw new Error(`Cannot type these characters: ${result.skipped.join(' ')}`);
    if (result.truncated) throw new Error(`Text is longer than ${MAX_MACRO_STEPS} characters`);
    if (result.steps.length === 0) throw new Error('Text is empty');
    return stepsToBinding(result.steps);
  }
  if (!Array.isArray(steps) || steps.length === 0 || steps.length > MAX_MACRO_STEPS) {
    throw new Error(`steps must be a list of 1 to ${MAX_MACRO_STEPS} keystrokes`);
  }
  return stepsToBinding(steps.map(parseStep));
}

/**
 * @param {{ actions: object, getState: () => object, onChange?: (message: string) => void }} studio
 */
export function createAgentTools({ actions, getState, onChange = () => {} }) {
  const changed = (layer, message) => {
    onChange(message);
    return { layer, settings: getLayer(getState().config, layer), note: NOT_FLASHED };
  };

  return [
    {
      name: 'get_layout',
      title: 'Get layout',
      description: 'Read the macro pad layout currently on screen: key and knob bindings, LED lighting and macro delay for all 3 layers.',
      readOnly: true,
      inputSchema: { type: 'object', properties: {} },
      run: () => ({ config: getState().config, deviceConnected: getState().device.connected }),
    },
    {
      name: 'list_options',
      title: 'List options',
      description: 'List every valid control, key, modifier, media or mouse action, LED color and LED effect.',
      readOnly: true,
      inputSchema: { type: 'object', properties: {} },
      run: () => ({
        controls: [...CONTROL_NAMES],
        keys: [...KNOWN_KEY_IDS].filter((k) => k !== UNBOUND),
        modifiers: EDITOR_MODIFIERS.map((m) => m.id),
        actions: ACTION_IDS,
        ledColors: [...LED_COLOR_NAMES],
        ledEffects: EFFECT_NAMES,
        maxMacroSteps: MAX_MACRO_STEPS,
      }),
    },
    {
      name: 'set_binding',
      title: 'Set key or knob',
      description: 'Set what one key or knob gesture does in the on-screen layout. Give exactly one of steps, text or action. Does not write to the physical pad.',
      inputSchema: {
        type: 'object',
        properties: {
          layer: layerSchema,
          control: { type: 'string', enum: [...CONTROL_NAMES], description: 'Key (key1-key12) or knob gesture' },
          steps: {
            type: 'array',
            items: { type: 'string' },
            minItems: 1,
            maxItems: MAX_MACRO_STEPS,
            description: 'Keystrokes pressed in order, e.g. ["ctrl+a", "backspace"]',
          },
          text: { type: 'string', maxLength: MAX_MACRO_STEPS, description: 'Text to type, US keyboard characters only' },
          action: { type: 'string', enum: ACTION_IDS, description: 'Media or mouse action, or "none" to disable' },
        },
        required: ['layer', 'control'],
      },
      run: (input) => {
        const layer = oneOf(input.layer, LAYERS, 'layer');
        const control = oneOf(input.control, CONTROL_NAMES, 'control');
        const binding = toBinding(input);
        actions.selectLayer(layer);
        actions.selectControl(control);
        actions.setBinding(binding);
        actions.selectControl(control); // refresh the inspector tab for the new binding
        return changed(layer, `AI agent changed ${control} on layer ${layer}`);
      },
    },
    {
      name: 'set_lighting',
      title: 'Set LED lighting',
      description: 'Set the LED color and/or effect of one layer in the on-screen layout. Does not write to the physical pad.',
      inputSchema: {
        type: 'object',
        properties: {
          layer: layerSchema,
          color: { type: 'string', enum: [...LED_COLOR_NAMES] },
          effect: { type: 'string', enum: EFFECT_NAMES },
        },
        required: ['layer'],
      },
      run: (input) => {
        const layer = oneOf(input.layer, LAYERS, 'layer');
        if (input.color === undefined && input.effect === undefined) throw new Error('Provide color, effect or both');
        if (input.color !== undefined) oneOf(input.color, LED_COLOR_NAMES, 'color');
        if (input.effect !== undefined) oneOf(input.effect, EFFECT_NAMES, 'effect');
        actions.selectLayer(layer);
        if (input.color !== undefined) actions.setLedColor(input.color);
        if (input.effect !== undefined) actions.setLedEffect(EFFECT_NAMES.indexOf(input.effect));
        return changed(layer, `AI agent changed layer ${layer} lighting`);
      },
    },
    {
      name: 'set_macro_delay',
      title: 'Set macro delay',
      description: 'Set the delay between macro keystrokes for one layer in the on-screen layout. Does not write to the physical pad.',
      inputSchema: {
        type: 'object',
        properties: {
          layer: layerSchema,
          milliseconds: { type: 'integer', minimum: 0, maximum: MAX_DELAY_MS },
        },
        required: ['layer', 'milliseconds'],
      },
      run: (input) => {
        const layer = oneOf(input.layer, LAYERS, 'layer');
        const ms = input.milliseconds;
        if (!Number.isInteger(ms) || ms < 0 || ms > MAX_DELAY_MS) {
          throw new Error(`milliseconds must be a whole number from 0 to ${MAX_DELAY_MS}`);
        }
        actions.selectLayer(layer);
        actions.setDelay(ms);
        return changed(layer, `AI agent changed layer ${layer} macro delay`);
      },
    },
  ];
}

/** Current WebMCP draft: `window.toolManager`. */
const forToolManager = (tool) => ({
  name: tool.name,
  naturalLanguageProperties: {
    title: tool.title,
    description: tool.description,
    inputSchema: tool.inputSchema,
    outputSchema: { type: 'object' },
    annotations: { effectHint: tool.readOnly ? 'none' : 'modifies' },
  },
  execute: async (input) => tool.run(input ?? {}),
});

/** Earlier WebMCP draft: `navigator.modelContext`, with MCP-style results. */
const forModelContext = (tool) => ({
  name: tool.name,
  description: tool.description,
  inputSchema: tool.inputSchema,
  annotations: { readOnlyHint: Boolean(tool.readOnly) },
  execute: async (input) => ({
    content: [{ type: 'text', text: JSON.stringify(tool.run(input ?? {})) }],
  }),
});

/** Register the tools with whichever WebMCP API the browser has. A no-op elsewhere. */
export function registerAgentTools(studio, scope = globalThis) {
  const tools = createAgentTools(studio);
  const targets = [
    [scope.toolManager, forToolManager],
    [scope.navigator?.modelContext, forModelContext],
  ];
  for (const [api, adapt] of targets) {
    if (typeof api?.registerTool !== 'function') continue;
    for (const tool of tools) {
      // Never let an experimental API break the editor.
      try {
        Promise.resolve(api.registerTool(adapt(tool))).catch((err) => console.warn('WebMCP:', err));
      } catch (err) {
        console.warn('WebMCP:', err);
      }
    }
  }
}
