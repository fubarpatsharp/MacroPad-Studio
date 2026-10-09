/**
 * Mobile Bottom Sheet component:
 * Adapts the inspector into a fluid 3-state bottom sheet on mobile screens (< 640px).
 * States:
 *   'closed': hidden / minimized at bottom
 *   'peek': ~190px peek displaying selected control title, sub-label, and tab bar
 *   'expanded': ~88dvh full sheet allowing complete editing
 */
export class BottomSheet {
  #sheetEl;
  #headerBar;
  #toggleBtn;
  #chevronIcon;
  #state = 'peek'; // Default to peek on mobile
  #startY = 0;
  #startTranslateY = 0;
  #isDragging = false;
  #isMobile = false;

  constructor({ sheetEl }) {
    this.#sheetEl = sheetEl;
    if (typeof document !== 'undefined') {
      this.#headerBar = document.getElementById('sheet-header-bar');
      this.#toggleBtn = document.getElementById('sheet-toggle-btn');
      this.#chevronIcon = document.getElementById('sheet-chevron-icon');
    }

    if (typeof window !== 'undefined') {
      this.#checkViewport();
      window.addEventListener('resize', () => this.#checkViewport());
    }

    this.#bindGestures();
    if (this.#isMobile) {
      this.#applyState(this.#state, false);
    }
  }

  #checkViewport() {
    if (typeof window === 'undefined') return;
    const wasMobile = this.#isMobile;
    this.#isMobile = window.innerWidth < 640;
    if (this.#isMobile !== wasMobile) {
      if (this.#isMobile) {
        this.#applyState(this.#state, false);
      } else {
        // Reset transform on desktop so normal grid layout resumes
        if (this.#sheetEl) {
          this.#sheetEl.style.transform = '';
          this.#sheetEl.style.transition = '';
        }
      }
    }
  }

  #bindGestures() {
    if (!this.#headerBar) return;

    // Pointer dragging on header bar / drag handle
    this.#headerBar.addEventListener('pointerdown', (e) => {
      if (!this.#isMobile || !this.#sheetEl) return;
      this.#isDragging = true;
      this.#startY = e.clientY;
      this.#startTranslateY = this.#getTranslateYForState(this.#state);
      this.#sheetEl.style.transition = 'none';
      try {
        this.#headerBar.setPointerCapture(e.pointerId);
      } catch {
        // Pointer capture unsupported in older engines
      }
    });

    this.#headerBar.addEventListener('pointermove', (e) => {
      if (!this.#isDragging || !this.#isMobile || !this.#sheetEl) return;
      const deltaY = e.clientY - this.#startY;
      const targetY = Math.max(0, this.#startTranslateY + deltaY);
      this.#sheetEl.style.transform = `translateY(${targetY}px)`;
    });

    const endDrag = (e) => {
      if (!this.#isDragging || !this.#isMobile || !this.#sheetEl) return;
      this.#isDragging = false;
      this.#sheetEl.style.transition = '';

      const deltaY = e.clientY - this.#startY;
      if (this.#state === 'peek') {
        if (deltaY < -40) {
          this.expand();
        } else if (deltaY > 60) {
          this.close();
        } else {
          this.peek();
        }
      } else if (this.#state === 'expanded') {
        if (deltaY > 60) {
          this.peek();
        } else {
          this.expand();
        }
      } else if (this.#state === 'closed') {
        if (deltaY < -40) {
          this.peek();
        } else {
          this.close();
        }
      }
    };

    this.#headerBar.addEventListener('pointerup', endDrag);
    this.#headerBar.addEventListener('pointercancel', endDrag);

    // Toggle button click
    if (this.#toggleBtn) {
      this.#toggleBtn.onclick = (e) => {
        e.stopPropagation();
        if (this.#state === 'expanded') {
          this.peek();
        } else {
          this.expand();
        }
      };
    }

    // Expand when clicking tab buttons in peek mode
    if (typeof document !== 'undefined') {
      ['macro', 'media', 'mouse', 'disabled'].forEach((tab) => {
        const btn = document.getElementById(`tab-${tab}`);
        btn?.addEventListener('click', () => {
          if (this.#isMobile && this.#state === 'peek') {
            this.expand();
          }
        });
      });
    }

    // Escape key collapses sheet
    if (typeof window !== 'undefined') {
      window.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && this.#isMobile && this.#state === 'expanded') {
          this.peek();
        }
      });
    }
  }

  #getTranslateYForState(state) {
    if (!this.#isMobile || !this.#sheetEl) return 0;
    const sheetHeight = this.#sheetEl.offsetHeight || Math.round(window.innerHeight * 0.88);
    if (state === 'expanded') return 0;
    if (state === 'closed') return sheetHeight;
    // Peek state: keep ~190px visible (control name + subtitle + tabs)
    const peekVisibleHeight = 190;
    return Math.max(0, sheetHeight - peekVisibleHeight);
  }

  #applyState(state, animate = true) {
    this.#state = state;
    if (!this.#isMobile || !this.#sheetEl) return;

    if (!animate) {
      this.#sheetEl.style.transition = 'none';
    } else {
      this.#sheetEl.style.transition = 'transform 0.3s cubic-bezier(0.16, 1, 0.3, 1)';
    }

    const translateY = this.#getTranslateYForState(state);
    this.#sheetEl.style.transform = `translateY(${translateY}px)`;

    if (this.#chevronIcon) {
      this.#chevronIcon.style.transform = state === 'expanded' ? 'rotate(180deg)' : 'rotate(0deg)';
    }

    if (!animate) {
      requestAnimationFrame(() => {
        if (this.#sheetEl) this.#sheetEl.style.transition = '';
      });
    }
  }

  onControlSelected() {
    if (this.#isMobile && this.#state === 'closed') {
      this.peek();
    }
  }

  peek() {
    this.#applyState('peek', true);
  }

  expand() {
    this.#applyState('expanded', true);
  }

  close() {
    this.#applyState('closed', true);
  }

  get state() {
    return this.#state;
  }
}
