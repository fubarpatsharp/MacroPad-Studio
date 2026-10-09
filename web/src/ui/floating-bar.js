/**
 * Bottom floating macOS action island: layer switcher, Read from Device, Flash to Pad.
 */

import { LAYER_COUNT } from '../config/constants.js';
import { MacroPadHid } from '../protocol/hid-device.js';

export class FloatingBarView {
  #actions;
  #onRead;
  #onFlash;
  #onShare;
  #layerButtons = [];
  #btnRead;
  #btnFlash;

  constructor({ actions, onRead = () => {}, onFlash = () => {}, onShare = () => {} }) {
    this.#actions = actions;
    this.#onRead = onRead;
    this.#onFlash = onFlash;
    this.#onShare = onShare;

    for (let l = 1; l <= LAYER_COUNT; l += 1) {
      const btn = document.getElementById(`layer-btn-${l}`);
      if (btn) {
        btn.onclick = () => this.#actions.selectLayer(l);
        this.#layerButtons[l] = btn;
      }
    }

    this.#btnRead = document.getElementById('btn-read');
    if (this.#btnRead) {
      this.#btnRead.onclick = () => this.#onRead();
    }

    this.#btnFlash = document.getElementById('btn-flash');
    if (this.#btnFlash) {
      this.#btnFlash.onclick = () => {
        if (!MacroPadHid.isSupported) {
          this.#onShare();
        } else {
          this.#onFlash();
        }
      };
    }
  }

  setReadBusy(busy) {
    if (this.#btnRead) {
      this.#btnRead.disabled = busy;
    }
  }

  setFlashBusy(busy) {
    if (this.#btnFlash) {
      this.#btnFlash.disabled = busy;
    }
  }

  render(state) {
    // Update layer buttons active appearance
    for (let l = 1; l <= LAYER_COUNT; l += 1) {
      const btn = this.#layerButtons[l];
      if (btn) {
        btn.className = l === state.layer
          ? 'px-4 py-1.5 text-xs font-bold rounded-full transition bg-white text-[#0071e3] shadow-sm'
          : 'px-4 py-1.5 text-xs font-bold rounded-full transition text-[#515154] hover:text-[#1d1d1f]';
      }
    }

    // Flash button state based on connection or mobile fallback
    if (this.#btnFlash) {
      if (!MacroPadHid.isSupported) {
        this.#btnFlash.disabled = false;
        this.#btnFlash.className = 'flex items-center space-x-2 px-5 py-2 rounded-full bg-[#0071e3] hover:bg-[#0077ed] text-white text-xs font-bold shadow-sm transition active:scale-95 cursor-pointer';
        this.#btnFlash.title = 'Share or export configuration JSON';
        this.#btnFlash.innerHTML = `
          <svg class="w-4 h-4 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z"/></svg>
          <span>Share Layout</span>
        `;
        if (this.#btnRead) {
          this.#btnRead.classList.add('hidden');
        }
      } else {
        const connected = state.device.connected;
        if (connected) {
          this.#btnFlash.disabled = false;
          this.#btnFlash.className = 'flex items-center space-x-2 px-6 py-2 rounded-full bg-[#0071e3] hover:bg-[#0077ed] text-white text-xs font-bold shadow-sm hover:shadow transition active:scale-95 cursor-pointer';
          this.#btnFlash.title = 'Write memory permanently to pad flash';
          this.#btnFlash.innerHTML = `
            <svg class="w-4 h-4 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.2" d="M13 10V3L4 14h7v7l9-11h-7z"/>
            </svg>
            <span>Flash to Pad</span>
          `;
        } else {
          this.#btnFlash.disabled = true;
          this.#btnFlash.className = 'flex items-center space-x-2 px-6 py-2 rounded-full bg-black/[0.08] text-[#86868b] opacity-60 cursor-not-allowed text-xs font-bold shadow-none transition';
          this.#btnFlash.title = 'Connect USB device to flash';
          this.#btnFlash.innerHTML = `
            <svg class="w-4 h-4 text-[#86868b]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.2" d="M13 10V3L4 14h7v7l9-11h-7z"/>
            </svg>
            <span>Flash to Pad</span>
          `;
        }
      }
    }
  }
}
