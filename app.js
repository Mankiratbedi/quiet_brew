    /**
     * Quiet Brew — Minimal Coffee Focus Timer
     * Architecture:
     * 1. Coffee Catalog (7 distinct drinks with custom layers, glass shapes, ice/steam)
     * 2. Reactive State & Precision Timer Engine (drift-free using Date.now())
     * 3. Shared SVG Renderer (used by main brew stage, Document PiP, and Pinned fallback)
     * 4. High-DPI Canvas Renderer (for Tier 2 Video Picture-in-Picture fallback)
     * 5. Multi-Tier Always-On-Top Floating Square Widget Manager
     * 6. Web Audio API Gentle Chime Synthesizer
     */

    // ---------------------------------------------------------
    // 1. COFFEE CATALOG & ADD-INS
    // ---------------------------------------------------------
    const COFFEES = [
      {
        id: 'vietnamese',
        name: 'Vietnamese Iced Latte',
        note: 'Condensed milk, dark robusta, ice',
        glassType: 'tall',
        iced: true,
        swatch: ['#F3E6CE', '#3B2115'],
        layers: [
          { color: '#F3E6CE', ratio: 0.24 }, // Sweetened condensed milk base
          { color: '#4A2B1A', ratio: 0.48 }, // Rich robusta middle
          { color: '#2F190F', ratio: 0.28 }  // Deep espresso top
        ],
        ringColor: '#6B4226'
      },
      {
        id: 'hazelnut',
        name: 'Hazelnut Latte',
        note: 'Roasted hazelnut amber, microfoam',
        glassType: 'medium',
        iced: false,
        swatch: ['#A66E43', '#F4EBDD'],
        layers: [
          { color: '#9C6339', ratio: 0.78 }, // Warm hazelnut latte
          { color: '#F5EDE0', ratio: 0.22 }  // Velvety microfoam
        ],
        ringColor: '#9C6339'
      },
      {
        id: 'vanilla',
        name: 'French Vanilla',
        note: 'Silky golden-cream espresso',
        glassType: 'medium',
        iced: false,
        swatch: ['#C89868', '#FAF3E6'],
        layers: [
          { color: '#C59565', ratio: 0.76 }, // Golden vanilla espresso
          { color: '#FAF3E6', ratio: 0.24 }  // Soft cream cap
        ],
        ringColor: '#B07D4B'
      },
      {
        id: 'matcha',
        name: 'Matcha',
        note: 'Ceremonial green over creamy milk',
        glassType: 'tall',
        iced: true,
        swatch: ['#EFE7D6', '#6F8E5B'],
        layers: [
          { color: '#EFE7D6', ratio: 0.45 }, // Creamy milk base
          { color: '#83A16E', ratio: 0.20 }, // Soft blend
          { color: '#617F4E', ratio: 0.35 }  // Ceremonial matcha top
        ],
        ringColor: '#617F4E'
      },
      {
        id: 'coldbrew',
        name: 'Cold Brew',
        note: 'Deep translucent roast over ice',
        glassType: 'tall',
        iced: true,
        swatch: ['#2E1A12', '#523020'],
        layers: [
          { color: '#2C1810', ratio: 0.65 },
          { color: '#47281A', ratio: 0.35 }
        ],
        ringColor: '#4A2B1D'
      },
      {
        id: 'pourover',
        name: 'Pour-Over',
        note: 'Clear warm chestnut filter brew',
        glassType: 'medium',
        iced: false,
        swatch: ['#7A3B1E', '#9B512B'],
        layers: [
          { color: '#6E341A', ratio: 0.60 },
          { color: '#8B4625', ratio: 0.40 }
        ],
        ringColor: '#7A3B1E'
      },
      {
        id: 'espresso',
        name: 'Classic Espresso',
        note: 'Short dark roast, golden crema',
        glassType: 'short',
        iced: false,
        swatch: ['#23140E', '#C68642'],
        layers: [
          { color: '#24140E', ratio: 0.78 }, // Rich espresso body
          { color: '#C68642', ratio: 0.22 }  // Golden crema
        ],
        ringColor: '#5C3A21'
      }
    ];

    const ADDONS = [
      'Extra Shot',
      'Oat Milk',
      'Light Ice',
      'Cinnamon Dust',
      'Less Sweet'
    ];

    const QUICK_DURATIONS = [15, 25, 45, 60, 90];
    const QUICK_BREAKS = [0, 5, 10, 15];
    const BREAK_RING_COLOR = '#7D8E74';

    // ---------------------------------------------------------
    // 2. APPLICATION STATE & DOM REFERENCES
    // ---------------------------------------------------------
    const state = {
      selectedCoffeeId: 'vietnamese',
      selectedAddons: new Set(),
      durationMinutes: 25,
      breakMinutes: 5,
      chimeEnabled: true,
      orderCounter: 1,

      // Active brew session state
      isBrewingView: false,
      mode: 'focus', // 'focus' | 'break'
      totalSeconds: 25 * 60,
      remainingSeconds: 25 * 60,
      isRunning: false,
      isCompleted: false,
      lastTickTime: null,
      intervalId: null,

      // Break state
      breakFill: 0,
      savedFocus: null,

      // Floating widget state
      docPipWindow: null,
      videoPipActive: false,
      pinnedMiniActive: false
    };

    const el = {
      // Header
      chimeToggleBtn: document.getElementById('chimeToggleBtn'),
      chimeDot: document.getElementById('chimeDot'),
      chimeLabel: document.getElementById('chimeLabel'),

      // Order View
      orderView: document.getElementById('orderView'),
      coffeeGrid: document.getElementById('coffeeGrid'),
      addonsContainer: document.getElementById('addonsContainer'),
      durationChips: document.getElementById('durationChips'),
      customMinutesInput: document.getElementById('customMinutesInput'),
      breakChips: document.getElementById('breakChips'),
      customBreakInput: document.getElementById('customBreakInput'),
      startBrewBtn: document.getElementById('startBrewBtn'),

      // Brew View & Receipt
      brewView: document.getElementById('brewView'),
      receiptCard: document.getElementById('receiptCard'),
      receiptOrderNum: document.getElementById('receiptOrderNum'),
      receiptDate: document.getElementById('receiptDate'),
      receiptStartTime: document.getElementById('receiptStartTime'),
      receiptDrinkName: document.getElementById('receiptDrinkName'),
      receiptAddons: document.getElementById('receiptAddons'),
      receiptDuration: document.getElementById('receiptDuration'),
      receiptBreak: document.getElementById('receiptBreak'),
      receiptFinishTime: document.getElementById('receiptFinishTime'),
      receiptReadyStamp: document.getElementById('receiptReadyStamp'),

      // Brew Area
      mainGlassStage: document.getElementById('mainGlassStage'),
      timerDisplay: document.getElementById('timerDisplay'),
      brewStatusText: document.getElementById('brewStatusText'),
      pauseResumeBtn: document.getElementById('pauseResumeBtn'),
      addFiveBtn: document.getElementById('addFiveBtn'),
      takeBreakBtn: document.getElementById('takeBreakBtn'),
      resumeFocusBtn: document.getElementById('resumeFocusBtn'),
      newOrderBtn: document.getElementById('newOrderBtn'),
      breakPromptBar: document.getElementById('breakPromptBar'),
      startBreakPromptBtn: document.getElementById('startBreakPromptBtn'),
      skipBreakPromptBtn: document.getElementById('skipBreakPromptBtn'),
      popOutBtn: document.getElementById('popOutBtn'),
      popOutBtnText: document.getElementById('popOutBtnText'),
      widgetHint: document.getElementById('widgetHint'),

      // Tier 3 Pinned Mini Widget
      pinnedMiniWidget: document.getElementById('pinnedMiniWidget'),
      pinnedMiniSvgHost: document.getElementById('pinnedMiniSvgHost'),
      pinnedMiniTime: document.getElementById('pinnedMiniTime'),
      pinnedPauseBtn: document.getElementById('pinnedPauseBtn'),
      pinnedExpandBtn: document.getElementById('pinnedExpandBtn'),

      // Tier 2 Video PiP Elements
      pipCanvas: document.getElementById('pipCanvas'),
      pipVideo: document.getElementById('pipVideo')
    };

    // ---------------------------------------------------------
    // 3. HELPER UTILITIES & ORDER UI RENDERER
    // ---------------------------------------------------------
    function getSelectedCoffee() {
      return COFFEES.find(c => c.id === state.selectedCoffeeId) || COFFEES[0];
    }

    function getProgress() {
      if (state.totalSeconds <= 0) return 1;
      const elapsed = state.totalSeconds - state.remainingSeconds;
      return Math.min(1, Math.max(0, elapsed / state.totalSeconds));
    }

    function formatTime(totalSeconds) {
      const secs = Math.max(0, Math.ceil(totalSeconds));
      const h = Math.floor(secs / 3600);
      const m = Math.floor((secs % 3600) / 60);
      const s = secs % 60;
      if (h > 0) {
        return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
      }
      return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
    }

    function formatClock(dateObj) {
      return dateObj.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    }

    function renderOrderUI() {
      // Coffee cards
      el.coffeeGrid.innerHTML = COFFEES.map(coffee => {
        const selected = coffee.id === state.selectedCoffeeId;
        return `
          <button
            type="button"
            data-coffee-id="${coffee.id}"
            class="coffee-card group text-left p-3.5 rounded-xl border transition-all flex items-center gap-3.5 ${
              selected
                ? 'border-[#2B211C] bg-[#F6F1E7] shadow-[0_2px_10px_-4px_rgba(43,33,28,0.16)]'
                : 'border-[#E6DDD0] bg-[#FCF9F2]/70 hover:border-[#CBBFAD] hover:bg-[#F6F1E7]/50'
            }"
          >
            <span
              class="w-7 h-7 rounded-full shrink-0 border border-[#2B211C]/15 shadow-inner"
              style="background: linear-gradient(135deg, ${coffee.swatch[0]} 0%, ${coffee.swatch[1]} 100%);"
            ></span>
            <div class="min-w-0 flex-1">
              <div class="text-sm font-medium text-[#2B211C] truncate">${coffee.name}</div>
              <div class="text-[11px] text-[#8B7B6E] truncate mt-0.5">${coffee.note}</div>
            </div>
            <span class="w-2 h-2 rounded-full shrink-0 transition-opacity ${
              selected ? 'bg-[#8C5A3C] opacity-100' : 'opacity-0'
            }"></span>
          </button>
        `;
      }).join('');

      // Add-on pills
      el.addonsContainer.innerHTML = ADDONS.map(addon => {
        const active = state.selectedAddons.has(addon);
        return `
          <button
            type="button"
            data-addon="${addon}"
            class="addon-pill px-3.5 py-1.5 rounded-full text-xs font-mono-receipt border transition-colors ${
              active
                ? 'border-[#8C5A3C] bg-[#8C5A3C]/12 text-[#2B211C]'
                : 'border-[#DDD3C3] bg-[#FBF8F1] text-[#5C4B42] hover:border-[#B8A996]'
            }"
          >
            ${active ? '✓ ' : '+ '}${addon}
          </button>
        `;
      }).join('');

      // Duration chips
      el.durationChips.innerHTML = QUICK_DURATIONS.map(min => {
        const active = state.durationMinutes === min && el.customMinutesInput.value === '';
        return `
          <button
            type="button"
            data-duration="${min}"
            class="duration-chip px-3.5 py-1.5 rounded-full text-xs font-mono-receipt border transition-colors ${
              active
                ? 'border-[#2B211C] bg-[#2B211C] text-[#F6F1E7]'
                : 'border-[#DDD3C3] bg-[#FBF8F1] text-[#5C4B42] hover:border-[#B8A996]'
            }"
          >
            ${min}m
          </button>
        `;
      }).join('');

      // Break chips
      el.breakChips.innerHTML = QUICK_BREAKS.map(min => {
        const active = state.breakMinutes === min && el.customBreakInput.value === '';
        return `
          <button
            type="button"
            data-break="${min}"
            class="break-chip px-3.5 py-1.5 rounded-full text-xs font-mono-receipt border transition-colors ${
              active
                ? 'border-[#617558] bg-[#617558] text-[#F6F1E7]'
                : 'border-[#DDD3C3] bg-[#FBF8F1] text-[#5C4B42] hover:border-[#B8A996]'
            }"
          >
            ${min === 0 ? 'Off' : `${min}m`}
          </button>
        `;
      }).join('');
    }

    // ---------------------------------------------------------
    // 4. SHARED SVG GLASS & PROGRESS RING RENDERER
    // ---------------------------------------------------------
    function buildGlassSVG(coffee, progress, isRunning, isCompleted, uniquePrefix = 'main', mode = 'focus', cupScale = 1) {
      const size = 240;
      const cx = 120;
      const cy = 120;
      const radius = 106;
      const circumference = 2 * Math.PI * radius;

      const isBreak = mode === 'break';
      // In focus mode, glass fills 0 -> 1. In break mode, glass is sipped down 1 -> 0.
      const fillLevel = isBreak ? state.breakFill : progress; // cup is frozen during breaks
      const ringProgress = isBreak ? Math.max(0, 1 - progress) : progress;
      const dashOffset = circumference * (1 - ringProgress);
      const activeRingColor = isBreak ? BREAK_RING_COLOR : coffee.ringColor;

      // Glass geometry based on drink style
      let glassTopY = 64;
      let glassBotY = 176;
      let topHalfW = 36;
      let botHalfW = 28;

      if (coffee.glassType === 'tall') {
        glassTopY = 58;
        glassBotY = 180;
        topHalfW = 34;
        botHalfW = 27;
      } else if (coffee.glassType === 'short') {
        glassTopY = 92;
        glassBotY = 166;
        topHalfW = 34;
        botHalfW = 26;
      }

      const innerTopY = glassTopY + 8;
      const innerBotY = glassBotY - 5;
      const maxFillHeight = innerBotY - innerTopY;
      const currentFillHeight = Math.max(0, maxFillHeight * fillLevel);
      const liquidSurfaceY = innerBotY - currentFillHeight;

      // Glass interior trapezoid path for clipping
      const glassPath = `
        M ${cx - topHalfW} ${glassTopY}
        L ${cx + topHalfW} ${glassTopY}
        L ${cx + botHalfW} ${glassBotY - 8}
        Q ${cx + botHalfW} ${glassBotY} ${cx + botHalfW - 8} ${glassBotY}
        L ${cx - botHalfW + 8} ${glassBotY}
        Q ${cx - botHalfW} ${glassBotY} ${cx - botHalfW} ${glassBotY - 8}
        Z
      `;

      // Build layered liquid rectangles from bottom up
      let layersMarkup = '';
      if (currentFillHeight > 0.5) {
        let cursorY = innerBotY;
        coffee.layers.forEach((layer) => {
          const h = currentFillHeight * layer.ratio;
          const y = cursorY - h;
          layersMarkup += `<rect x="${cx - topHalfW - 4}" y="${y.toFixed(1)}" width="${(topHalfW + 4) * 2}" height="${(h + 1).toFixed(1)}" fill="${layer.color}" />`;
          cursorY = y;
        });

        // Subtle liquid surface highlight
        layersMarkup += `
          <ellipse cx="${cx}" cy="${liquidSurfaceY.toFixed(1)}" rx="${topHalfW - 2}" ry="3.2" fill="#FFFFFF" opacity="0.22" />
        `;
      }

      // Ice cubes for iced drinks (visible as liquid rises or lowers)
      let iceMarkup = '';
      if (coffee.iced) {
        const floatOffset = Math.min(currentFillHeight * 0.55, maxFillHeight * 0.52);
        const iceBaseY = innerBotY - 22 - floatOffset * 0.65;
        iceMarkup = `
          <g opacity="${fillLevel > 0.05 ? 0.55 : 0.32}">
            <rect x="${cx - 19}" y="${(iceBaseY - 12).toFixed(1)}" width="16" height="16" rx="3" fill="#FFFFFF" stroke="#E8DFD1" stroke-width="0.8" transform="rotate(-12 ${cx - 11} ${(iceBaseY - 4).toFixed(1)})" />
            <rect x="${cx + 3}" y="${(iceBaseY - 4).toFixed(1)}" width="15" height="15" rx="3" fill="#FFFFFF" stroke="#E8DFD1" stroke-width="0.8" transform="rotate(14 ${cx + 10} ${(iceBaseY + 3).toFixed(1)})" />
          </g>
        `;
      }

      // Coffee drip only when actively brewing in focus mode
      let dripMarkup = '';
      if (!isBreak && isRunning && !isCompleted && progress < 0.99) {
        const dripColor = coffee.layers[coffee.layers.length - 1].color;
        dripMarkup = `
          <g>
            <line x1="${cx}" y1="${glassTopY - 18}" x2="${cx}" y2="${glassTopY - 6}" stroke="${dripColor}" stroke-width="1.5" stroke-linecap="round" opacity="0.45" />
            <circle class="drip-drop" cx="${cx}" cy="${glassTopY - 4}" r="2.3" fill="${dripColor}" />
          </g>
        `;
      }

      // Gentle steam wisps for hot drinks while liquid remains
      let steamMarkup = '';
      if (!coffee.iced && (isRunning || isCompleted || isBreak) && fillLevel > 0.12) {
        steamMarkup = `
          <g fill="none" stroke="#8B7B6E" stroke-width="1.3" stroke-linecap="round">
            <path class="${isBreak ? '' : 'steam-wisp-1'}" d="M ${cx - 10} ${glassTopY - 8} Q ${cx - 14} ${glassTopY - 18} ${cx - 8} ${glassTopY - 26}" />
            <path class="${isBreak ? '' : 'steam-wisp-2'}" d="M ${cx + 8} ${glassTopY - 6} Q ${cx + 13} ${glassTopY - 16} ${cx + 6} ${glassTopY - 24}" />
          </g>
        `;
      }

      return `
        <svg viewBox="0 0 ${size} ${size}" class="w-full h-full overflow-visible" aria-label="${coffee.name} ${isBreak ? 'sipping break' : 'brewing progress'}">
          <defs>
            <clipPath id="${uniquePrefix}-glass-clip">
              <path d="${glassPath}" />
            </clipPath>
          </defs>

          <!-- Circular Progress Track -->
          <circle
            cx="${cx}"
            cy="${cy}"
            r="${radius}"
            fill="none"
            stroke="#E3D9C9"
            stroke-width="2.2"
          />

          <!-- Circular Progress Arc -->
          <circle
            cx="${cx}"
            cy="${cy}"
            r="${radius}"
            fill="none"
            stroke="${activeRingColor}"
            stroke-width="2.8"
            stroke-linecap="round"
            stroke-dasharray="${circumference.toFixed(2)}"
            stroke-dashoffset="${dashOffset.toFixed(2)}"
            transform="rotate(-90 ${cx} ${cy})"
            style="transition: stroke-dashoffset 0.6s linear, stroke 0.4s ease;"
          />

          <g transform="translate(${cx} ${cy}) scale(${cupScale}) translate(${-cx} ${-cy})">
            <!-- Drip or Steam -->
            ${dripMarkup}
            ${steamMarkup}

            <!-- Glass Subtle Interior Fill -->
            <path d="${glassPath}" fill="#FBF8F1" fill-opacity="0.55" />

            <!-- Liquid + Ice clipped inside Glass -->
            <g clip-path="url(#${uniquePrefix}-glass-clip)">
              ${layersMarkup}
              ${iceMarkup}
              <!-- Subtle vertical glass reflection -->
              <line x1="${cx - topHalfW + 8}" y1="${glassTopY + 10}" x2="${cx - botHalfW + 8}" y2="${glassBotY - 12}" stroke="#FFFFFF" stroke-width="2.2" stroke-linecap="round" opacity="0.38" />
            </g>

            <!-- Glass Outline -->
            <path d="${glassPath}" fill="none" stroke="#5C4B42" stroke-width="1.8" stroke-linejoin="round" opacity="0.72" />

            <!-- Subtle Glass Rim -->
            <ellipse cx="${cx}" cy="${glassTopY}" rx="${topHalfW}" ry="3" fill="none" stroke="#5C4B42" stroke-width="1.2" opacity="0.35" />
          </g>
        </svg>
      `;
    }

    // ---------------------------------------------------------
    // 5. HIGH-DPI CANVAS RENDERER (FOR TIER 2 VIDEO PiP)
    // ---------------------------------------------------------
    function drawPipCanvas() {
      const canvas = el.pipCanvas;
      const ctx = canvas.getContext('2d');
      const w = canvas.width;
      const h = canvas.height;
      const cx = w / 2;
      const cy = h / 2;
      const coffee = getSelectedCoffee();
      const progress = getProgress();
      const isBreak = state.mode === 'break';
      const fillLevel = isBreak ? state.breakFill : progress; // cup is frozen during breaks
      const ringProgress = isBreak ? Math.max(0, 1 - progress) : progress;

      // Warm cream paper background
      ctx.fillStyle = '#F6F1E7';
      ctx.fillRect(0, 0, w, h);

      // Circular progress track (tight margins for 250x250)
      const radius = 108;
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.strokeStyle = '#E3D9C9';
      ctx.lineWidth = 3.2;
      ctx.stroke();

      // Circular progress arc
      ctx.beginPath();
      ctx.arc(cx, cy, radius, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * ringProgress);
      ctx.strokeStyle = isBreak ? BREAK_RING_COLOR : coffee.ringColor;
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.stroke();

      // Smaller glass dimensions scaled cleanly for 250x250
      let glassTopY = 76;
      let glassBotY = 160;
      let topHalfW = 26;
      let botHalfW = 20;

      if (coffee.glassType === 'tall') {
        glassTopY = 72;
        glassBotY = 164;
        topHalfW = 24;
        botHalfW = 19;
      } else if (coffee.glassType === 'short') {
        glassTopY = 98;
        glassBotY = 154;
        topHalfW = 25;
        botHalfW = 20;
      }

      const traceGlass = () => {
        ctx.beginPath();
        ctx.moveTo(cx - topHalfW, glassTopY);
        ctx.lineTo(cx + topHalfW, glassTopY);
        ctx.lineTo(cx + botHalfW, glassBotY - 6);
        ctx.quadraticCurveTo(cx + botHalfW, glassBotY, cx + botHalfW - 6, glassBotY);
        ctx.lineTo(cx - botHalfW + 6, glassBotY);
        ctx.quadraticCurveTo(cx - botHalfW, glassBotY, cx - botHalfW, glassBotY - 6);
        ctx.closePath();
      };

      // Glass interior
      traceGlass();
      ctx.fillStyle = 'rgba(251, 248, 241, 0.7)';
      ctx.fill();

      // Clipped liquid
      ctx.save();
      traceGlass();
      ctx.clip();

      const innerTopY = glassTopY + 6;
      const innerBotY = glassBotY - 4;
      const maxFill = innerBotY - innerTopY;
      const curFill = maxFill * fillLevel;

      if (curFill > 1) {
        let cursorY = innerBotY;
        coffee.layers.forEach(layer => {
          const lh = curFill * layer.ratio;
          const ly = cursorY - lh;
          ctx.fillStyle = layer.color;
          ctx.fillRect(cx - topHalfW - 6, ly, (topHalfW + 6) * 2, lh + 2);
          cursorY = ly;
        });
      }

      // Ice cubes
      if (coffee.iced) {
        const floatOff = Math.min(curFill * 0.55, maxFill * 0.52);
        const iceY = innerBotY - 16 - floatOff * 0.65;
        ctx.fillStyle = 'rgba(255, 255, 255, 0.52)';
        ctx.fillRect(cx - 14, iceY - 8, 11, 11);
        ctx.fillRect(cx + 3, iceY - 2, 10, 10);
      }

      ctx.restore();

      // Glass outline
      traceGlass();
      ctx.strokeStyle = 'rgba(92, 75, 66, 0.72)';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Crisp minimal time readout at bottom inside ring
      ctx.fillStyle = isBreak ? '#4E5E47' : '#5C4B42';
      ctx.font = '500 18px "IBM Plex Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(formatTime(state.remainingSeconds), cx, 202);
    }

    // ---------------------------------------------------------
    // 6. SYNC ALL VIEWS (MAIN + DOC PiP + VIDEO PiP + PINNED)
    // ---------------------------------------------------------
    function syncAllViews() {
      const coffee = getSelectedCoffee();
      const progress = getProgress();
      const timeStr = formatTime(state.remainingSeconds);
      const isBreak = state.mode === 'break';

      // Update main brew view
      el.resumeFocusBtn.classList.toggle('hidden', !(isBreak && state.savedFocus));
      el.timerDisplay.textContent = timeStr;
      el.mainGlassStage.innerHTML = buildGlassSVG(coffee, progress, state.isRunning, state.isCompleted, 'main', state.mode);

      if (isBreak) {
        el.takeBreakBtn.classList.add('hidden');
        el.breakPromptBar.classList.add('hidden');
        el.receiptReadyStamp.classList.add('hidden');
        if (state.isCompleted) {
          el.brewStatusText.textContent = 'Break complete';
          el.pauseResumeBtn.textContent = 'Done';
        } else {
          el.brewStatusText.textContent = state.isRunning ? 'Sip & Rest' : 'Break paused';
          el.pauseResumeBtn.textContent = state.isRunning ? 'Pause' : 'Resume';
        }
      } else {
        el.takeBreakBtn.classList.remove('hidden');
        if (state.isCompleted) {
          el.brewStatusText.textContent = 'Ready to enjoy';
          el.pauseResumeBtn.textContent = 'Done';
          el.receiptReadyStamp.classList.remove('hidden');
          el.receiptReadyStamp.classList.add('stamp-ready');

          if (state.breakMinutes > 0) {
            el.startBreakPromptBtn.textContent = `Start ${state.breakMinutes}m Break`;
            el.breakPromptBar.classList.remove('hidden');
          } else {
            el.breakPromptBar.classList.add('hidden');
          }
        } else {
          el.brewStatusText.textContent = state.isRunning ? 'Brewing' : 'Paused';
          el.pauseResumeBtn.textContent = state.isRunning ? 'Pause' : 'Resume';
          el.receiptReadyStamp.classList.add('hidden');
          el.breakPromptBar.classList.add('hidden');
        }
      }

      // Sync Tier 1: Document Picture-in-Picture
      if (state.docPipWindow && !state.docPipWindow.closed) {
        const doc = state.docPipWindow.document;
        const host = doc.getElementById('pipSvgHost');
        const tEl = doc.getElementById('pipTime');
        const pBtn = doc.getElementById('pipPauseBtn');
        if (host) host.innerHTML = buildGlassSVG(coffee, progress, state.isRunning, state.isCompleted, 'docpip', state.mode, 0.72);
        if (tEl) tEl.textContent = timeStr;
        if (pBtn) pBtn.textContent = state.isCompleted ? 'Done' : (state.isRunning ? 'Pause' : 'Resume');
      }

      // Sync Tier 2: Video PiP Canvas
      if (state.videoPipActive) {
        drawPipCanvas();
      }

      // Sync Tier 3: Pinned Top-Right Fallback
      if (state.pinnedMiniActive) {
        el.pinnedMiniSvgHost.innerHTML = buildGlassSVG(coffee, progress, state.isRunning, state.isCompleted, 'pinned', state.mode, 0.72);
        el.pinnedMiniTime.textContent = timeStr;
        el.pinnedPauseBtn.textContent = state.isCompleted ? 'Done' : (state.isRunning ? 'Pause' : 'Resume');
      }
    }

    // ---------------------------------------------------------
    // 7. GENTLE COMPLETION CHIME (WEB AUDIO API)
    // ---------------------------------------------------------
    function playGentleChime() {
      if (!state.chimeEnabled) return;
      try {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;
        const ctx = new AudioCtx();
        const now = ctx.currentTime;

        // Soft two-note ceramic bell chord
        const freqs = state.mode === 'break' ? [523.25, 659.25] : [440, 554.37, 659.25];
        freqs.forEach((freq, i) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(freq, now + i * 0.14);

          gain.gain.setValueAtTime(0.0001, now + i * 0.14);
          gain.gain.exponentialRampToValueAtTime(0.08, now + i * 0.14 + 0.04);
          gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.14 + 1.8);

          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(now + i * 0.14);
          osc.stop(now + i * 0.14 + 1.9);
        });
      } catch (_) {
        // Ignore audio context restrictions if blocked
      }
    }

    // ---------------------------------------------------------
    // 8. PRECISION TIMER ENGINE
    // ---------------------------------------------------------
    function stopTimerLoop() {
      if (state.intervalId !== null) {
        clearInterval(state.intervalId);
        state.intervalId = null;
      }
      state.isRunning = false;
      state.lastTickTime = null;
    }

    function startTimerLoop() {
      stopTimerLoop();
      state.isRunning = true;
      state.lastTickTime = Date.now();
      syncAllViews();

      state.intervalId = setInterval(() => {
        if (!state.isRunning) return;
        const now = Date.now();
        const deltaSec = (now - state.lastTickTime) / 1000;
        state.lastTickTime = now;

        state.remainingSeconds = Math.max(0, state.remainingSeconds - deltaSec);

        if (state.remainingSeconds <= 0) {
          state.remainingSeconds = 0;
          state.isCompleted = true;
          stopTimerLoop();
          playGentleChime();
        }

        syncAllViews();
      }, 250);
    }

    function togglePauseResume() {
      if (state.isCompleted) return;
      if (state.isRunning) {
        stopTimerLoop();
        syncAllViews();
      } else {
        startTimerLoop();
      }
    }

    function addFiveMinutes() {
      const extra = 5 * 60;
      state.totalSeconds += extra;
      state.remainingSeconds += extra;
      if (state.isCompleted) {
        state.isCompleted = false;
        startTimerLoop();
      } else {
        syncAllViews();
      }
    }

    // ---------------------------------------------------------
    // 9. START BREW, BREAK MODE & PRINT RECEIPT
    // ---------------------------------------------------------
    function startBrewSession() {
      const coffee = getSelectedCoffee();
      const now = new Date();
      const finish = new Date(now.getTime() + state.durationMinutes * 60 * 1000);

      state.mode = 'focus';
      state.totalSeconds = state.durationMinutes * 60;
      state.remainingSeconds = state.totalSeconds;
      state.isCompleted = false;
      state.isBrewingView = true;

      // Populate thermal receipt
      el.receiptOrderNum.textContent = `ORDER #${String(state.orderCounter).padStart(3, '0')}`;
      state.orderCounter += 1;
      el.receiptDate.textContent = now.toLocaleDateString([], { month: 'short', day: '2-digit', year: 'numeric' }).toUpperCase();
      el.receiptStartTime.textContent = formatClock(now);
      el.receiptDrinkName.textContent = coffee.name;
      el.receiptDuration.textContent = `${state.durationMinutes} MIN`;
      el.receiptBreak.textContent = state.breakMinutes > 0 ? `${state.breakMinutes} MIN` : 'OFF';
      el.receiptFinishTime.textContent = formatClock(finish);

      if (state.selectedAddons.size > 0) {
        el.receiptAddons.innerHTML = Array.from(state.selectedAddons)
          .map(a => `<li>+ ${a}</li>`)
          .join('');
      } else {
        el.receiptAddons.innerHTML = `<li class="italic opacity-65">No add-ins</li>`;
      }

      // Transition views
      el.orderView.classList.add('hidden');
      el.brewView.classList.remove('hidden');

      // Retrigger receipt printing animation
      el.receiptCard.classList.remove('animate-print');
      void el.receiptCard.offsetWidth;
      el.receiptCard.classList.add('animate-print');

      el.widgetHint.textContent = '';
      startTimerLoop();
    }

    function startBreakSession() {
      // Remember the cup level and the unfinished focus time
      state.breakFill = getProgress();
      state.savedFocus = state.remainingSeconds > 0
        ? { totalSeconds: state.totalSeconds, remainingSeconds: state.remainingSeconds }
        : null;
      const mins = state.breakMinutes > 0 ? state.breakMinutes : 5;
      state.mode = 'break';
      state.totalSeconds = mins * 60;
      state.remainingSeconds = state.totalSeconds;
      state.isCompleted = false;
      el.breakPromptBar.classList.add('hidden');
      startTimerLoop();
    }

    function resumeFocusSession() {
      if (state.mode !== 'break' || !state.savedFocus) return;
      stopTimerLoop();
      state.mode = 'focus';
      state.totalSeconds = state.savedFocus.totalSeconds;
      state.remainingSeconds = state.savedFocus.remainingSeconds;
      state.isCompleted = false;
      state.savedFocus = null;
      el.receiptFinishTime.textContent = formatClock(new Date(Date.now() + state.remainingSeconds * 1000));
      startTimerLoop();
    }

    function returnToOrderScreen() {
      stopTimerLoop();
      closeAnyFloatingWidget();
      state.isBrewingView = false;
      el.brewView.classList.add('hidden');
      el.orderView.classList.remove('hidden');
    }

    // ---------------------------------------------------------
    // 10. MULTI-TIER FLOATING SQUARE WIDGET
    // ---------------------------------------------------------
    async function closeAnyFloatingWidget() {
      if (state.docPipWindow && !state.docPipWindow.closed) {
        state.docPipWindow.close();
        state.docPipWindow = null;
      }
      if (document.pictureInPictureElement) {
        try { await document.exitPictureInPicture(); } catch (_) {}
      }
      state.videoPipActive = false;
      state.pinnedMiniActive = false;
      el.pinnedMiniWidget.classList.add('hidden');
      el.popOutBtnText.textContent = 'Pop Out Mini Widget';
    }

    async function launchMiniWidget() {
      el.widgetHint.textContent = '';

      // If already open, close it
      if ((state.docPipWindow && !state.docPipWindow.closed) || state.videoPipActive || state.pinnedMiniActive) {
        await closeAnyFloatingWidget();
        return;
      }

      // TIER 1: Document Picture-in-Picture API (Best: compact 240x125 always-on-top strip)
      if ('documentPictureInPicture' in window) {
        try {
          const pipWin = await window.documentPictureInPicture.requestWindow({
            width: 240, // Chrome's desktop minimum width
            height: 125,
            preferInitialWindowPlacement: true // don't reuse an older, larger size
          });
          state.docPipWindow = pipWin;

          // Inject ultra-tight warm cream styles into the PiP window
          const style = pipWin.document.createElement('style');
          style.textContent = `
            * { box-sizing: border-box; margin: 0; padding: 0; }
            body {
              background: #F6F1E7;
              width: 100vw;
              height: 100vh;
              display: flex;
              align-items: center;
              justify-content: flex-start;
              overflow: hidden;
              font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
              user-select: none;
              position: relative;
            }
            #pipSvgHost {
              width: min(100vh, 55vw);
              height: 100vh;
              flex-shrink: 0;
              display: flex;
              align-items: center;
              justify-content: center;
            }
            @keyframes coffeeDrip {
              0% { transform: translateY(0); opacity: 0; }
              15% { opacity: 0.85; }
              85% { opacity: 0.85; }
              100% { transform: translateY(72px); opacity: 0; }
            }
            .drip-drop { animation: coffeeDrip 1.7s cubic-bezier(0.4, 0, 0.8, 1) infinite; }
            @keyframes steamRise {
              0% { transform: translateY(6px); opacity: 0; }
              40% { opacity: 0.35; }
              100% { transform: translateY(-16px); opacity: 0; }
            }
            .steam-wisp-1 { animation: steamRise 3.2s ease-in-out infinite; }
            .steam-wisp-2 { animation: steamRise 3.8s ease-in-out 1.1s infinite; }
            #pipOverlay {
              flex: 1;
              display: flex;
              flex-direction: column;
              align-items: center;
              justify-content: center;
              gap: 8px;
            }
            #pipTime {
              font-size: 20px;
              color: #2B211C;
              letter-spacing: 0.05em;
            }
            #pipPauseBtn {
              border: none;
              background: #2B211C;
              color: #F6F1E7;
              font-family: inherit;
              font-size: 9px;
              padding: 5px 12px;
              border-radius: 999px;
              cursor: pointer;
              letter-spacing: 0.08em;
              text-transform: uppercase;
            }
          `;
          pipWin.document.head.appendChild(style);

          pipWin.document.body.innerHTML = `
            <div id="pipSvgHost"></div>
            <div id="pipOverlay">
              <div id="pipTime">${formatTime(state.remainingSeconds)}</div>
              <button id="pipPauseBtn" type="button">${state.isRunning ? 'Pause' : 'Resume'}</button>
            </div>
          `;

          pipWin.document.getElementById('pipPauseBtn').addEventListener('click', () => {
            togglePauseResume();
          });

          pipWin.addEventListener('pagehide', () => {
            state.docPipWindow = null;
            el.popOutBtnText.textContent = 'Pop Out Mini Widget';
          });

          el.popOutBtnText.textContent = 'Close Mini Widget';
          syncAllViews();
          return;
        } catch (err) {
          // Proceed to Tier 2 fallback
        }
      }

      // TIER 2: Offscreen Canvas -> Video Picture-in-Picture (OS-level floating square)
      try {
        if (document.pictureInPictureEnabled && el.pipCanvas.captureStream) {
          drawPipCanvas();
          const stream = el.pipCanvas.captureStream(15);
          el.pipVideo.srcObject = stream;
          await el.pipVideo.play();
          await el.pipVideo.requestPictureInPicture();

          state.videoPipActive = true;
          el.popOutBtnText.textContent = 'Close Mini Widget';
          el.widgetHint.textContent = 'Drag the floating square to your top-right corner.';

          el.pipVideo.addEventListener('leavepictureinpicture', () => {
            state.videoPipActive = false;
            el.popOutBtnText.textContent = 'Pop Out Mini Widget';
          }, { once: true });

          syncAllViews();
          return;
        }
      } catch (err) {
        // Proceed to Tier 3 fallback
      }

      // TIER 3: Pinned Top-Right Mini Square inside viewport
      state.pinnedMiniActive = true;
      el.pinnedMiniWidget.classList.remove('hidden');
      el.popOutBtnText.textContent = 'Hide Mini Widget';
      el.widgetHint.textContent = 'Pinned to top-right (open in Chrome standalone tab for OS-level float).';
      syncAllViews();
    }

    // ---------------------------------------------------------
    // 11. EVENT LISTENERS
    // ---------------------------------------------------------
    // Coffee selection
    el.coffeeGrid.addEventListener('click', (e) => {
      const btn = e.target.closest('.coffee-card');
      if (!btn) return;
      state.selectedCoffeeId = btn.dataset.coffeeId;
      renderOrderUI();
    });

    // Add-on pills
    el.addonsContainer.addEventListener('click', (e) => {
      const btn = e.target.closest('.addon-pill');
      if (!btn) return;
      const addon = btn.dataset.addon;
      if (state.selectedAddons.has(addon)) {
        state.selectedAddons.delete(addon);
      } else {
        state.selectedAddons.add(addon);
      }
      renderOrderUI();
    });

    // Quick duration chips
    el.durationChips.addEventListener('click', (e) => {
      const btn = e.target.closest('.duration-chip');
      if (!btn) return;
      state.durationMinutes = Number(btn.dataset.duration);
      el.customMinutesInput.value = '';
      renderOrderUI();
    });

    // Custom minutes input
    el.customMinutesInput.addEventListener('input', (e) => {
      const val = parseInt(e.target.value, 10);
      if (!isNaN(val) && val >= 1 && val <= 180) {
        state.durationMinutes = val;
        renderOrderUI();
      }
    });

    // Quick break chips
    el.breakChips.addEventListener('click', (e) => {
      const btn = e.target.closest('.break-chip');
      if (!btn) return;
      state.breakMinutes = Number(btn.dataset.break);
      el.customBreakInput.value = '';
      renderOrderUI();
    });

    // Custom break input
    el.customBreakInput.addEventListener('input', (e) => {
      const val = parseInt(e.target.value, 10);
      if (!isNaN(val) && val >= 1 && val <= 60) {
        state.breakMinutes = val;
        renderOrderUI();
      }
    });

    // Chime toggle
    el.chimeToggleBtn.addEventListener('click', () => {
      state.chimeEnabled = !state.chimeEnabled;
      el.chimeLabel.textContent = state.chimeEnabled ? 'Chime On' : 'Chime Off';
      el.chimeDot.className = state.chimeEnabled
        ? 'w-1.5 h-1.5 rounded-full bg-[#8C5A3C] transition-colors'
        : 'w-1.5 h-1.5 rounded-full bg-[#CBBFAD] transition-colors';
    });

    // Brew controls
    el.startBrewBtn.addEventListener('click', startBrewSession);
    el.pauseResumeBtn.addEventListener('click', togglePauseResume);
    el.addFiveBtn.addEventListener('click', addFiveMinutes);
    el.takeBreakBtn.addEventListener('click', startBreakSession);
    el.resumeFocusBtn.addEventListener('click', resumeFocusSession);
    el.startBreakPromptBtn.addEventListener('click', startBreakSession);
    el.skipBreakPromptBtn.addEventListener('click', () => {
      el.breakPromptBar.classList.add('hidden');
    });
    el.newOrderBtn.addEventListener('click', returnToOrderScreen);
    el.popOutBtn.addEventListener('click', launchMiniWidget);

    // Pinned mini widget controls
    el.pinnedPauseBtn.addEventListener('click', togglePauseResume);
    el.pinnedExpandBtn.addEventListener('click', closeAnyFloatingWidget);

    // Initialize UI
    renderOrderUI();
