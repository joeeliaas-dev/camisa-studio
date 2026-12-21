(() => {
  'use strict';

  /* ======================== Configuración ======================== */

  const COLORS = [
    { name: 'Blanco',          hex: '#ffffff' },
    { name: 'Negro',           hex: '#14161a' },
    { name: 'Beige',           hex: '#e6d9c0' },
    { name: 'Gris',            hex: '#8a8f98' },
    { name: 'Azul marino',     hex: '#1f2f55' },
    { name: 'Azul rey',        hex: '#1e4fd8' },
    { name: 'Azul cielo',      hex: '#8fc3ea' },
    { name: 'Verde quirófano', hex: '#3aa88f' },
    { name: 'Verde bosque',    hex: '#1f5a3b' },
    { name: 'Rojo',            hex: '#c8283b' },
    { name: 'Vino',            hex: '#6b1d2f' },
    { name: 'Rosa',            hex: '#e88fb0' },
    { name: 'Amarillo',        hex: '#f2c230' },
    { name: 'Morado',          hex: '#5a3d8a' },
  ];

  const TYPES = {
    medico: 'Médico',
    corporativo: 'Corporativo',
    regular: 'Regular',
  };

  // Posiciones predefinidas del logo (coordenadas del viewBox 400x440).
  const POSITIONS = {
    chest:  { x: 255, y: 135, size: 80 },
    center: { x: 200, y: 190, size: 140 },
  };

  const VIEWBOX = { width: 400, height: 440 };
  const LOGO_LIMITS = {
    minSize: 30,
    maxFrontSize: 260,
    maxBackSize: 380,
    minX: 60,
    maxX: 340,
    minY: 70,
    maxY: 390,
  };
  const MAX_BYTES = 5 * 1024 * 1024;
  const HEX_COLOR = /^#[0-9a-f]{6}$/;

  const ALLOWED_MIME = new Map([
    ['image/png', 'image/png'],
    ['image/jpeg', 'image/jpeg'],
    ['image/jpg', 'image/jpeg'],
    ['image/webp', 'image/webp'],
    ['image/svg+xml', 'image/svg+xml'],
  ]);

  const EXTENSION_MIME = {
    png: 'image/png',
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    webp: 'image/webp',
    svg: 'image/svg+xml',
  };

  // Cada vista (frente y espalda) tiene su propio logo, posición y tamaño.
  const createViewState = () => ({
    logo: null, // { src, name }
    pos: 'chest',
    x: POSITIONS.chest.x,
    y: POSITIONS.chest.y,
    size: POSITIONS.chest.size,
  });

  const state = {
    type: 'regular',
    color: '#e6d9c0',
    view: 'front',
    views: {
      front: createViewState(),
      back: createViewState(),
    },
  };

  const logoLoadTokens = { front: 0, back: 0 };

  /* ======================== Utilidades DOM ======================== */

  const $ = (id) => document.getElementById(id);

  const el = {
    shirt: $('shirt'),
    stageHint: $('stageHint'),
    viewToggle: $('viewToggle'),
    typeGrid: $('typeGrid'),
    swatches: $('swatches'),
    customColor: $('customColor'),
    colorCode: $('colorCode'),
    currentColorName: $('currentColorName'),
    dropzone: $('dropzone'),
    logoInput: $('logoInput'),
    dropEmpty: $('dropEmpty'),
    dropFile: $('dropFile'),
    dropTitle: $('dropTitle'),
    logoThumb: $('logoThumb'),
    logoName: $('logoName'),
    logoStatus: $('logoStatus'),
    logoChange: $('logoChange'),
    logoRemove: $('logoRemove'),
    logoError: $('logoError'),
    logoScope: $('logoScope'),
    logoCardSub: $('logoCardSub'),
    logoOptions: $('logoOptions'),
    posToggle: $('posToggle'),
    posChest: $('posChest'),
    sizeRange: $('sizeRange'),
    sizeOut: $('sizeOut'),
    sumType: $('sumType'),
    sumColor: $('sumColor'),
    sumLogoFront: $('sumLogoFront'),
    sumLogoBack: $('sumLogoBack'),
    downloadBoth: $('downloadBoth'),
    downloadCurrent: $('downloadCurrent'),
    toast: $('toast'),
    year: $('year'),
  };

  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

  const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (char) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  }[char]));

  const currentViewState = () => state.views[state.view];
  const viewPlace = (view) => (view === 'back' ? 'la espalda' : 'el frente');
  const viewLabel = (view) => (view === 'back' ? 'Espalda' : 'Frente');
  const otherView = (view) => (view === 'back' ? 'front' : 'back');
  const maxLogoSize = (view) => (view === 'back' ? LOGO_LIMITS.maxBackSize : LOGO_LIMITS.maxFrontSize);

  const showError = (message = '') => {
    el.logoError.textContent = message;
    el.logoError.hidden = !message;
  };

  const setPressed = (buttons, isActive) => {
    buttons.forEach((button) => {
      const active = isActive(button);
      button.classList.toggle('active', active);
      button.setAttribute('aria-pressed', String(active));
    });
  };

  /* ======================== Dibujo de la prenda ======================== */

  function neckPath(type, view) {
    if (view === 'back') return 'Q200 58 135 40';
    if (type === 'medico') return 'L200 112 L135 40';
    if (type === 'corporativo') return 'L200 64 L135 40';
    return 'Q200 88 135 40';
  }

  function bodyPath(type, view) {
    return (
      'M135 40 L95 55 L20 105 L55 165 L100 140 L100 400 Q200 418 300 400 ' +
      'L300 140 L345 165 L380 105 L305 55 L265 40 ' +
      neckPath(type, view) + ' Z'
    );
  }

  function details(type, view, color) {
    const line = 'fill="none" stroke="rgba(0,0,0,.22)" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"';
    const trim = 'fill="none" stroke="rgba(0,0,0,.20)" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"';
    let markup = '';

    // Costuras comunes: sisa, puños y dobladillo.
    markup += `<path d="M135 40 Q108 80 100 140" ${line}/>`;
    markup += `<path d="M265 40 Q292 80 300 140" ${line}/>`;
    markup += `<path d="M29 98 L64 158" ${line}/>`;
    markup += `<path d="M371 98 L336 158" ${line}/>`;
    markup += `<path d="M100 392 Q200 410 300 392" ${line}/>`;

    if (view === 'back') {
      markup += `<path d="M135 40 Q200 58 265 40" ${trim}/>`;
      if (type === 'corporativo') {
        markup += `<path d="M100 112 Q200 132 300 112" ${line}/>`;
      }
      return markup;
    }

    if (type === 'regular') {
      markup += `<path d="M135 40 Q200 88 265 40" ${trim}/>`;
    }

    if (type === 'medico') {
      markup += `<path d="M135 40 L200 112 L265 40" ${trim}/>`;
      markup += `<path d="M118 288 L172 288 L174 348 L116 348 Z" ${line}/>`;
      markup += `<path d="M282 288 L228 288 L226 348 L284 348 Z" ${line}/>`;
      markup += '<path d="M118 288 L172 288" fill="none" stroke="rgba(0,0,0,.3)" stroke-width="3"/>';
      markup += '<path d="M282 288 L228 288" fill="none" stroke="rgba(0,0,0,.3)" stroke-width="3"/>';
    }

    if (type === 'corporativo') {
      const collars = [
        'M133 33 L200 63 L172 102 L120 58 Z',
        'M267 33 L200 63 L228 102 L280 58 Z',
      ];
      collars.forEach((path) => {
        markup += `<path d="${path}" fill="${escapeHtml(color)}" stroke="rgba(0,0,0,.35)" stroke-width="1.6" stroke-linejoin="round"/>`;
        markup += `<path d="${path}" fill="rgba(0,0,0,.07)"/>`;
      });

      markup += '<rect x="194" y="86" width="12" height="314" fill="rgba(0,0,0,.06)" stroke="rgba(0,0,0,.25)" stroke-width="1.4"/>';
      for (let y = 124; y <= 372; y += 50) {
        markup += `<circle cx="200" cy="${y}" r="4.2" fill="#f6f4ee" stroke="rgba(0,0,0,.45)" stroke-width="1.2"/>`;
        markup += `<circle cx="198.8" cy="${y - 1}" r=".8" fill="rgba(0,0,0,.5)"/><circle cx="201.2" cy="${y + 1}" r=".8" fill="rgba(0,0,0,.5)"/>`;
      }
    }

    return markup;
  }

  function logoMarkup(viewState) {
    const logo = viewState.logo;
    if (!logo) return '';
    const size = viewState.size;
    return `<image id="logoImg" class="logo" href="${escapeHtml(logo.src)}"
      x="${viewState.x - size / 2}" y="${viewState.y - size / 2}" width="${size}" height="${size}"
      preserveAspectRatio="xMidYMid meet"/>`;
  }

  function shirtMarkup(view, design = state) {
    const viewDesign = design.views[view];
    const { type, color } = design;
    const body = bodyPath(type, view);

    return `
      <defs>
        <linearGradient id="shade" x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" stop-color="#000" stop-opacity=".16"/>
          <stop offset=".25" stop-color="#000" stop-opacity="0"/>
          <stop offset=".75" stop-color="#000" stop-opacity="0"/>
          <stop offset="1" stop-color="#000" stop-opacity=".16"/>
        </linearGradient>
        <linearGradient id="shadeV" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stop-color="#fff" stop-opacity=".10"/>
          <stop offset="1" stop-color="#000" stop-opacity=".10"/>
        </linearGradient>
        <filter id="drop" x="-10%" y="-10%" width="120%" height="125%">
          <feDropShadow dx="0" dy="6" stdDeviation="6" flood-color="#000" flood-opacity=".18"/>
        </filter>
      </defs>
      <path d="${body}" fill="${escapeHtml(color)}" stroke="rgba(0,0,0,.32)" stroke-width="2" stroke-linejoin="round" filter="url(#drop)"/>
      <path d="${body}" fill="url(#shade)"/>
      <path d="${body}" fill="url(#shadeV)"/>
      ${details(type, view, color)}
      ${logoMarkup(viewDesign)}
    `;
  }

  let renderFrame = 0;

  function render() {
    el.shirt.innerHTML = shirtMarkup(state.view);
    el.shirt.setAttribute(
      'aria-label',
      `Vista previa de la prenda, ${state.view === 'back' ? 'espalda' : 'frente'}`
    );
    bindLogoDrag();
    updateHint();
  }

  function scheduleRender() {
    if (renderFrame) return;
    renderFrame = requestAnimationFrame(() => {
      renderFrame = 0;
      render();
    });
  }

  function flushRender() {
    if (renderFrame) {
      cancelAnimationFrame(renderFrame);
      renderFrame = 0;
    }
    render();
  }

  /* ======================== Posición y arrastre del logo ======================== */

  function logoBounds(size) {
    const half = size / 2;
    const padding = 4;
    return {
      minX: Math.max(LOGO_LIMITS.minX, half + padding),
      maxX: Math.min(LOGO_LIMITS.maxX, VIEWBOX.width - half - padding),
      minY: Math.max(LOGO_LIMITS.minY, half + padding),
      maxY: Math.min(LOGO_LIMITS.maxY, VIEWBOX.height - half - padding),
    };
  }

  function clampLogoPosition(viewState) {
    const bounds = logoBounds(viewState.size);
    viewState.x = clamp(viewState.x, bounds.minX, bounds.maxX);
    viewState.y = clamp(viewState.y, bounds.minY, bounds.maxY);
  }

  function applyLogoGeometry(img, viewState) {
    img.setAttribute('x', String(viewState.x - viewState.size / 2));
    img.setAttribute('y', String(viewState.y - viewState.size / 2));
    img.setAttribute('width', String(viewState.size));
    img.setAttribute('height', String(viewState.size));
  }

  function bindLogoDrag() {
    const img = $('logoImg');
    if (!img) return;

    const viewState = currentViewState();
    let dragging = false;
    let offsetX = 0;
    let offsetY = 0;

    const toSvgPoint = (event) => {
      const point = el.shirt.createSVGPoint();
      point.x = event.clientX;
      point.y = event.clientY;
      return point.matrixTransform(el.shirt.getScreenCTM().inverse());
    };

    const stopDragging = () => {
      if (!dragging) return;
      dragging = false;
      img.classList.remove('dragging');
    };

    img.addEventListener('pointerdown', (event) => {
      if (event.pointerType === 'mouse' && event.button !== 0) return;
      const point = toSvgPoint(event);
      dragging = true;
      offsetX = point.x - viewState.x;
      offsetY = point.y - viewState.y;
      img.classList.add('dragging');
      try {
        img.setPointerCapture(event.pointerId);
      } catch {
        // El puntero puede no admitir captura; el arrastre sigue funcionando.
      }
      event.preventDefault();
    });

    img.addEventListener('pointermove', (event) => {
      if (!dragging) return;
      const point = toSvgPoint(event);
      viewState.x = point.x - offsetX;
      viewState.y = point.y - offsetY;
      clampLogoPosition(viewState);
      applyLogoGeometry(img, viewState);
    });

    img.addEventListener('pointerup', stopDragging);
    img.addEventListener('pointercancel', stopDragging);
    img.addEventListener('lostpointercapture', stopDragging);
  }

  function updateHint() {
    const viewState = currentViewState();
    const other = state.views[otherView(state.view)];
    let message;

    if (viewState.logo) {
      message = `Arrastra el logo sobre ${viewPlace(state.view)} para ajustar su posición.`;
    } else if (other.logo) {
      message = `Esta vista aún no tiene logo. Adjunta uno para ${viewPlace(state.view)}.`;
    } else {
      message = 'Adjunta tu logo para el frente o la espalda; cada vista tiene el suyo.';
    }

    el.stageHint.textContent = message;
  }

  /* ======================== Controles del diseño ======================== */

  function normalizeHex(value) {
    const hex = String(value || '').trim().toLowerCase();
    return HEX_COLOR.test(hex) ? hex : null;
  }

  function colorName(hex) {
    const color = COLORS.find((item) => item.hex.toLowerCase() === hex.toLowerCase());
    return color ? color.name : `Personalizado ${hex.toUpperCase()}`;
  }

  function setColor(value) {
    const hex = normalizeHex(value);
    if (!hex) return;

    state.color = hex;
    setPressed(
      el.swatches.querySelectorAll('.swatch'),
      (button) => button.dataset.color.toLowerCase() === hex
    );
    el.customColor.value = hex;
    el.colorCode.textContent = hex.toUpperCase();
    el.currentColorName.textContent = colorName(hex);
    scheduleRender();
    updateSummary();
  }

  function buildSwatches() {
    el.swatches.innerHTML = COLORS.map((color) =>
      `<button type="button" class="swatch" data-color="${color.hex}" title="${escapeHtml(color.name)}" aria-pressed="false">
         <span class="chip" style="background:${color.hex}"></span>
         <span class="swatch-name">${escapeHtml(color.name)}</span>
       </button>`
    ).join('');
  }

  function setType(type) {
    state.type = TYPES[type] ? type : 'regular';
    setPressed(
      el.typeGrid.querySelectorAll('.type-btn'),
      (button) => button.dataset.type === state.type
    );
    scheduleRender();
    updateSummary();
  }

  function syncLogoPanel() {
    const viewState = currentViewState();
    const label = viewLabel(state.view);
    const place = viewPlace(state.view);
    const other = state.view === 'back' ? 'El frente' : 'La espalda';

    el.logoScope.textContent = label;
    el.logoCardSub.textContent = `Logo para ${place}. ${other} tiene su propio espacio.`;
    el.dropTitle.textContent = `Adjuntar logo para ${place}`;
    el.dropzone.setAttribute('aria-label', `Subir logo para ${place}`);
    el.posToggle.setAttribute('aria-label', `Posición del logo en ${place}`);

    if (viewState.logo) {
      el.logoThumb.src = viewState.logo.src;
      el.logoThumb.alt = `Vista previa de ${viewState.logo.name}`;
      el.logoName.textContent = viewState.logo.name;
      el.logoStatus.textContent = `Logo cargado en ${place}`;
      el.dropEmpty.hidden = true;
      el.dropFile.hidden = false;
    } else {
      el.logoThumb.removeAttribute('src');
      el.logoName.textContent = '';
      el.dropEmpty.hidden = false;
      el.dropFile.hidden = true;
    }

    showError('');
    setPressed(
      el.posToggle.querySelectorAll('button'),
      (button) => button.dataset.pos === viewState.pos
    );
    syncSizeControl(viewState);
    syncLogoOptions(viewState);
  }

  function setView(view) {
    state.view = view === 'back' ? 'back' : 'front';
    setPressed(
      el.viewToggle.querySelectorAll('button'),
      (button) => button.dataset.view === state.view
    );
    if (el.posChest) {
      el.posChest.textContent = state.view === 'back' ? 'Espalda alta' : 'Pecho izquierdo';
    }
    syncLogoPanel();
    scheduleRender();
  }

  function syncSizeControl(viewState) {
    el.sizeRange.max = String(maxLogoSize(state.view));
    el.sizeRange.value = String(viewState.size);
    el.sizeOut.textContent = String(viewState.size);
  }

  function setSize(value) {
    const viewState = currentViewState();
    if (!viewState.logo) return;
    const next = Number(value);
    if (!Number.isFinite(next)) return;

    viewState.size = clamp(Math.round(next), LOGO_LIMITS.minSize, maxLogoSize(state.view));
    syncSizeControl(viewState);
    clampLogoPosition(viewState);
    scheduleRender();
  }

  function resetPositionToPreset(viewState) {
    viewState.pos = POSITIONS[viewState.pos] ? viewState.pos : 'chest';
    const preset = POSITIONS[viewState.pos];
    viewState.x = preset.x;
    viewState.y = preset.y;
    viewState.size = preset.size;
    clampLogoPosition(viewState);
  }

  function setPos(pos) {
    const viewState = currentViewState();
    viewState.pos = POSITIONS[pos] ? pos : 'chest';
    const preset = POSITIONS[viewState.pos];
    viewState.x = preset.x;
    viewState.y = preset.y;
    viewState.size = preset.size;
    clampLogoPosition(viewState);

    setPressed(
      el.posToggle.querySelectorAll('button'),
      (button) => button.dataset.pos === viewState.pos
    );
    syncSizeControl(viewState);
    scheduleRender();
  }

  function syncLogoOptions(viewState) {
    const hasLogo = Boolean(viewState.logo);
    el.logoOptions.classList.toggle('disabled', !hasLogo);
    el.logoOptions.setAttribute('aria-disabled', String(!hasLogo));
    el.posToggle.querySelectorAll('button').forEach((button) => {
      button.disabled = !hasLogo;
    });
    el.sizeRange.disabled = !hasLogo;
  }

  function updateSummary() {
    el.sumType.textContent = TYPES[state.type];

    el.sumColor.replaceChildren();
    const chip = document.createElement('i');
    chip.className = 'chip';
    chip.style.background = state.color;
    const name = document.createElement('span');
    name.textContent = colorName(state.color);
    el.sumColor.append(chip, name);

    el.sumLogoFront.textContent = state.views.front.logo
      ? state.views.front.logo.name
      : 'Sin logo';
    el.sumLogoBack.textContent = state.views.back.logo
      ? state.views.back.logo.name
      : 'Sin logo';

    syncLogoOptions(currentViewState());
  }

  /* ======================== Carga de logos ======================== */

  function extensionOf(fileName) {
    const match = /\.([a-z0-9]+)$/i.exec(String(fileName || ''));
    return match ? match[1].toLowerCase() : '';
  }

  function logoMimeType(file) {
    const declared = String(file.type || '').toLowerCase();
    if (ALLOWED_MIME.has(declared)) return ALLOWED_MIME.get(declared);
    return EXTENSION_MIME[extensionOf(file.name)] || null;
  }

  function validateLogoFile(file) {
    if (!logoMimeType(file)) return 'Formato no válido. Usa PNG, JPG, SVG o WEBP.';
    if (file.size === 0) return 'El archivo está vacío.';
    if (file.size > MAX_BYTES) return 'El archivo supera los 5 MB.';
    return '';
  }

  function applyLogo(view, logo) {
    const viewState = state.views[view];
    viewState.logo = logo;
    resetPositionToPreset(viewState);

    if (view === state.view) syncLogoPanel();
    updateSummary();
    scheduleRender();
  }

  function loadLogo(file) {
    showError('');
    const targetView = state.view;
    const token = ++logoLoadTokens[targetView];
    if (!file) return;

    const validationError = validateLogoFile(file);
    if (validationError) {
      showError(validationError);
      return;
    }

    const reportError = (message) => {
      if (token === logoLoadTokens[targetView] && targetView === state.view) {
        showError(message);
      }
    };

    const mime = logoMimeType(file);
    const source = file.type.toLowerCase() === mime ? file : new Blob([file], { type: mime });
    const reader = new FileReader();

    reader.onerror = () => reportError('No se pudo leer el archivo.');

    reader.onload = () => {
      if (token !== logoLoadTokens[targetView]) return;
      const src = typeof reader.result === 'string' ? reader.result : '';
      if (!src) {
        reportError('No se pudo leer el archivo.');
        return;
      }

      const probe = new Image();
      probe.onload = () => {
        if (token !== logoLoadTokens[targetView]) return;
        applyLogo(targetView, { src, name: file.name });
      };
      probe.onerror = () => {
        reportError('No se pudo cargar la imagen. Revisa que el archivo sea válido.');
      };
      probe.src = src;
    };

    reader.readAsDataURL(source);
  }

  function removeLogo() {
    const view = state.view;
    logoLoadTokens[view] += 1;
    state.views[view].logo = null;
    el.logoInput.value = '';
    syncLogoPanel();
    flushRender();
    updateSummary();
  }

  function bindLogoUpload() {
    const zone = el.dropzone;
    const input = el.logoInput;

    zone.addEventListener('click', (event) => {
      if (event.target === input || event.target.closest('button')) return;
      input.click();
    });

    zone.addEventListener('keydown', (event) => {
      if (event.target !== zone) return;
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        input.click();
      }
    });

    input.addEventListener('change', () => {
      const file = input.files && input.files[0];
      input.value = '';
      loadLogo(file);
    });

    el.logoChange.addEventListener('click', () => input.click());
    el.logoRemove.addEventListener('click', removeLogo);

    zone.addEventListener('dragenter', (event) => {
      event.preventDefault();
      zone.classList.add('over');
    });
    zone.addEventListener('dragover', (event) => {
      event.preventDefault();
      if (event.dataTransfer) event.dataTransfer.dropEffect = 'copy';
      zone.classList.add('over');
    });
    zone.addEventListener('dragleave', (event) => {
      if (!zone.contains(event.relatedTarget)) zone.classList.remove('over');
    });
    zone.addEventListener('drop', (event) => {
      event.preventDefault();
      zone.classList.remove('over');
      const file = event.dataTransfer && event.dataTransfer.files[0];
      loadLogo(file);
    });

    // Evita que soltar un archivo fuera de la zona navegue a él.
    ['dragover', 'drop'].forEach((type) => {
      document.addEventListener(type, (event) => {
        if (event.defaultPrevented || !event.dataTransfer) return;
        if (Array.from(event.dataTransfer.types).includes('Files')) event.preventDefault();
      });
    });
  }

  /* ======================== Descarga en PNG ======================== */

  function snapshotDesign() {
    return {
      type: state.type,
      color: state.color,
      view: state.view,
      views: {
        front: { ...state.views.front },
        back: { ...state.views.back },
      },
    };
  }

  function svgToImage(view, design) {
    const xml =
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 440" width="800" height="880">` +
      shirtMarkup(view, design) +
      '</svg>';
    const url = URL.createObjectURL(new Blob([xml], { type: 'image/svg+xml;charset=utf-8' }));

    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        URL.revokeObjectURL(url);
        resolve(img);
      };
      img.onerror = (error) => {
        URL.revokeObjectURL(url);
        reject(error);
      };
      img.src = url;
    });
  }

  function roundRect(ctx, x, y, width, height, radius) {
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.arcTo(x + width, y, x + width, y + height, radius);
    ctx.arcTo(x + width, y + height, x, y + height, radius);
    ctx.arcTo(x, y + height, x, y, radius);
    ctx.arcTo(x, y, x + width, y, radius);
    ctx.closePath();
  }

  function truncate(text, maxLength) {
    return text.length > maxLength ? `${text.slice(0, maxLength - 1)}…` : text;
  }

  function fitText(ctx, text, maxWidth) {
    if (ctx.measureText(text).width <= maxWidth) return text;
    let cut = text;
    while (cut.length > 1 && ctx.measureText(`${cut}…`).width > maxWidth) {
      cut = cut.slice(0, -1);
    }
    return `${cut}…`;
  }

  function drawExportHeader(ctx, design, views, font) {
    const pad = 80;

    ctx.fillStyle = '#ffb110';
    roundRect(ctx, pad, 54, 306, 34, 17);
    ctx.fill();
    ctx.fillStyle = '#000000';
    ctx.font = `700 13px ${font}`;
    if ('letterSpacing' in ctx) ctx.letterSpacing = '1.2px';
    ctx.fillText('PERSONALIZADOR DE PRENDAS', pad + 18, 76);
    if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';

    ctx.fillStyle = '#000000';
    ctx.font = `700 50px ${font}`;
    ctx.fillText('Mi diseño de camisa', pad, 148);

    ctx.fillStyle = '#615d59';
    ctx.font = `400 20px ${font}`;
    const logoCount = views.filter((view) => design.views[view].logo).length;
    const logoNote = logoCount ? ` · ${logoCount} ${logoCount === 1 ? 'logo' : 'logos'}` : '';
    const viewNote = views.length === 1 ? ` · ${viewLabel(views[0])}` : '';
    ctx.fillText(`${TYPES[design.type]} · ${colorName(design.color)}${viewNote}${logoNote}`, pad, 182);
  }

  function drawExportCard(ctx, img, view, x, y, cardWidth, cardHeight, font) {
    ctx.fillStyle = '#ffffff';
    roundRect(ctx, x, y, cardWidth, cardHeight, 12);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,.08)';
    ctx.lineWidth = 2;
    roundRect(ctx, x, y, cardWidth, cardHeight, 12);
    ctx.stroke();

    ctx.fillStyle = '#615d59';
    ctx.font = `700 15px ${font}`;
    if ('letterSpacing' in ctx) ctx.letterSpacing = '1.6px';
    ctx.textAlign = 'center';
    ctx.fillText(view === 'front' ? 'FRENTE' : 'ESPALDA', x + cardWidth / 2, y + 44);
    if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
    ctx.textAlign = 'left';

    const stageX = x + 20;
    const stageY = y + 66;
    const stageW = cardWidth - 40;
    const stageH = cardHeight - 86;
    ctx.fillStyle = '#f6f5f4';
    roundRect(ctx, stageX, stageY, stageW, stageH, 12);
    ctx.fill();

    const scale = Math.min((stageW - 48) / VIEWBOX.width, (stageH - 32) / VIEWBOX.height);
    const drawW = VIEWBOX.width * scale;
    const drawH = VIEWBOX.height * scale;
    ctx.drawImage(
      img,
      stageX + (stageW - drawW) / 2,
      stageY + (stageH - drawH) / 2,
      drawW,
      drawH
    );
  }

  function exportLogoSummary(design, views) {
    const single = views.length === 1;
    const parts = [];
    views.forEach((view) => {
      const logo = design.views[view].logo;
      if (!logo) return;
      const prefix = single ? 'Logo' : viewLabel(view);
      parts.push(`${prefix}: ${truncate(logo.name, 20)}`);
    });
    if (parts.length) return parts.join(' · ');
    return single ? 'Sin logo' : 'Sin logos';
  }

  function drawExportFooter(ctx, design, views, width, font) {
    const pad = 80;
    const fy = 1092;

    ctx.strokeStyle = 'rgba(0,0,0,.08)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(pad, fy - 46);
    ctx.lineTo(width - pad, fy - 46);
    ctx.stroke();

    ctx.fillStyle = design.color;
    ctx.beginPath();
    ctx.arc(pad + 16, fy - 6, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,.22)';
    ctx.lineWidth = 2;
    ctx.stroke();

    const brand = 'Camisa Studio';
    ctx.font = `500 16px ${font}`;
    const brandWidth = ctx.measureText(brand).width;
    ctx.fillStyle = '#757575';
    ctx.textAlign = 'right';
    ctx.fillText(brand, width - pad, fy);
    ctx.textAlign = 'left';

    const summary = `${TYPES[design.type]} · ${colorName(design.color)} · ${exportLogoSummary(design, views)}`;
    const textX = pad + 44;
    const maxTextWidth = Math.max(120, width - pad - brandWidth - 24 - textX);
    ctx.fillStyle = '#000000';
    ctx.font = `500 18px ${font}`;
    ctx.fillText(fitText(ctx, summary, maxTextWidth), textX, fy);
  }

  function saveCanvas(canvas, filename) {
    const link = document.createElement('a');
    link.download = filename;
    link.href = canvas.toDataURL('image/png');
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    link.remove();
  }

  async function download(mode) {
    const both = mode === 'both';
    const design = snapshotDesign();
    const views = both ? ['front', 'back'] : [design.view];
    const buttons = document.querySelectorAll('.download-actions button');
    buttons.forEach((button) => { button.disabled = true; });

    try {
      const images = await Promise.all(views.map((view) => svgToImage(view, design)));
      const width = both ? 1760 : 960;
      const height = 1160;
      const pad = 80;
      const font = '"Inter", system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif';

      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');

      ctx.fillStyle = '#f6f5f4';
      ctx.fillRect(0, 0, width, height);
      drawExportHeader(ctx, design, views, font);

      const gap = 32;
      const cardWidth = both ? (width - pad * 2 - gap) / 2 : width - pad * 2;
      const cardHeight = 808;
      const cardY = 214;

      images.forEach((img, index) => {
        const x = pad + index * (cardWidth + gap);
        drawExportCard(ctx, img, views[index], x, cardY, cardWidth, cardHeight, font);
      });

      drawExportFooter(ctx, design, views, width, font);

      const suffix = both ? '' : `-${views[0]}`;
      saveCanvas(canvas, `diseno-camisa-${design.type}${suffix}.png`);
      toast('Diseño descargado');
    } catch {
      toast('No se pudo generar la imagen. Inténtalo de nuevo.', true);
    } finally {
      buttons.forEach((button) => { button.disabled = false; });
    }
  }

  /* ======================== Notificaciones ======================== */

  let toastTimer = 0;

  function toast(message, isError = false) {
    el.toast.textContent = message;
    el.toast.classList.toggle('error', isError);
    el.toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.toast.classList.remove('show'), 2200);
  }

  /* ======================== Inicialización ======================== */

  function bindControls() {
    el.typeGrid.addEventListener('click', (event) => {
      const button = event.target.closest('.type-btn');
      if (button) setType(button.dataset.type);
    });

    el.viewToggle.addEventListener('click', (event) => {
      const button = event.target.closest('button');
      if (button) setView(button.dataset.view);
    });

    el.swatches.addEventListener('click', (event) => {
      const button = event.target.closest('.swatch');
      if (button) setColor(button.dataset.color);
    });

    el.posToggle.addEventListener('click', (event) => {
      const button = event.target.closest('button');
      if (button) setPos(button.dataset.pos);
    });

    el.sizeRange.addEventListener('input', (event) => setSize(event.target.value));
    el.customColor.addEventListener('input', (event) => setColor(event.target.value));
    el.downloadBoth.addEventListener('click', () => download('both'));
    el.downloadCurrent.addEventListener('click', () => download('current'));
  }

  function init() {
    if (el.year) el.year.textContent = String(new Date().getFullYear());

    buildSwatches();
    bindLogoUpload();
    bindControls();

    setType(state.type);
    setView(state.view);
    setPos(currentViewState().pos);
    setColor(state.color);
    updateSummary();
    flushRender();
  }

  init();
})();
