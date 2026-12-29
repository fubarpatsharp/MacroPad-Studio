/**
 * Top titlebar header view: brand, WebHID connect button with connection status,
 * and JSON import/export actions.
 */

import { DEVICE } from '../config/constants.js';
import { parseConfigDocument } from '../core/config-model.js';

export class HeaderView {
  #actions;
  #hud;
  #onConnect;

  #btnConnect;
  #statusDot;
  #pillName;
  #pillId;
  #btnImport;
  #btnExport;
  #fileInput;

  constructor({ actions, hud, onConnect = () => {} }) {
    this.#actions = actions;
    this.#hud = hud;
    this.#onConnect = onConnect;

    this.#btnConnect = document.getElementById('btn-connect');
    this.#statusDot = document.getElementById('device-status-dot');
    this.#pillName = document.getElementById('device-pill-name');
    this.#pillId = document.getElementById('device-pill-id');
    this.#btnImport = document.getElementById('btn-import-json');
    this.#btnExport = document.getElementById('btn-export-json');
    this.#fileInput = document.getElementById('file-import');

    this.#bindEvents();
  }

  #bindEvents() {
    if (this.#btnConnect) {
      this.#btnConnect.onclick = () => this.#onConnect();
    }

    if (this.#btnImport && this.#fileInput) {
      this.#btnImport.onclick = () => this.#fileInput.click();
      this.#fileInput.onchange = (e) => this.#handleImportFile(e);
    }

    if (this.#btnExport) {
      this.#btnExport.onclick = () => this.#handleExportFile();
    }
  }

  setConnectBusy(busy) {
    if (this.#btnConnect) this.#btnConnect.disabled = busy;
  }

  #handleExportFile() {
    this.exportConfig(true);
  }

  exportConfig(preferShare = false) {
    const config = this.#actions.getConfig ? this.#actions.getConfig() : null;
    if (!config) return;

    if (preferShare && typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        const jsonStr = JSON.stringify(config, null, 2);
        const file = new File([jsonStr], 'macropad_config.json', { type: 'application/json' });
        if (navigator.canShare && navigator.canShare({ files: [file] })) {
          navigator.share({
            title: 'MacroPad Configuration',
            text: 'MacroPad Studio layout configuration',
            files: [file],
          }).then(() => {
            this.#hud.showToast('Configuration shared successfully');
          }).catch((err) => {
            if (err.name !== 'AbortError') {
              this.#downloadJson(config);
            }
          });
          return;
        }
      } catch {
        // Fallback to normal download
      }
    }

    this.#downloadJson(config);
  }

  #downloadJson(config) {
    const blob = new Blob([JSON.stringify(config, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'macropad_config.json';
    a.click();
    URL.revokeObjectURL(url);
    this.#hud.showToast('Configuration exported as JSON');
  }

  #handleImportFile(event) {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const raw = JSON.parse(e.target.result);
        const parsed = parseConfigDocument(raw);
        this.#actions.replaceConfig(parsed);
        this.#hud.showToast('Configuration imported successfully!');
      } catch (err) {
        this.#hud.showToast(`Import error: ${err.message}`, true);
      } finally {
        if (this.#fileInput) this.#fileInput.value = '';
      }
    };
    reader.readAsText(file);
  }

  render(state) {
    const connected = state.device.connected;
    const idSuffix = ` (${DEVICE.id})`;
    const label = connected ? state.device.label || `Connected${idSuffix}` : `Connect USB${idSuffix}`;

    if (this.#statusDot) {
      this.#statusDot.className = connected
        ? 'w-2 h-2 rounded-full flex-shrink-0 bg-emerald-500 status-pulse-live'
        : 'w-2 h-2 rounded-full flex-shrink-0 bg-zinc-400';
    }

    if (this.#pillName) {
      this.#pillName.textContent = label.replace(idSuffix, '');
    }

    // The device id sits in its own element so narrow screens can drop it.
    if (this.#pillId) {
      this.#pillId.textContent = label.endsWith(idSuffix) ? idSuffix.trim() : '';
    }
  }
}
