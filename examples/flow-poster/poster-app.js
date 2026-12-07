(() => {
  'use strict';

  const canvasSize = { width: 1200, height: 900 };
  const defaults = { seed: 314159, density: 520, curl: 58, palette: 'tide' };
  const byId = (id) => document.getElementById(id);
  const seed = byId('seed');
  const density = byId('density');
  const curl = byId('curl');
  const palette = byId('palette');
  const download = byId('download');
  const controls = document.querySelector('.controls');
  const swatches = document.querySelector('.palette');
  const status = byId('poster-status');
  const mount = byId('poster-mount');
  const minSeed = Number(seed.min);
  const maxSeed = Number(seed.max);
  const preset = window.FLOW_POSTER_PRESET;
  const paletteNames = new Map(Array.from(palette.options, ({ value, text }) => [value, text]));
  const initial = {
    seed: presetNumber(seed, preset?.seed),
    density: presetNumber(density, preset?.density),
    curl: presetNumber(curl, preset?.curl),
    palette: paletteNames.has(preset?.palette) ? preset.palette : defaults.palette,
  };
  let settings = { ...initial };
  let sketch;
  let canvas;
  let pendingFrame = 0;

  function presetNumber(input, value) {
    return Number.isInteger(value) && value >= Number(input.min) && value <= Number(input.max)
      ? value
      : defaults[input.id];
  }

  function setStatus(message, isError = false) {
    status.textContent = message;
    status.toggleAttribute('data-error', isError);
  }

  function scheduleDraw() {
    if (!pendingFrame) {
      pendingFrame = requestAnimationFrame(() => {
        pendingFrame = 0;
        sketch.redraw();
      });
    }
  }

  function showSeed() {
    seed.value = settings.seed;
  }

  function showRange(input) {
    byId(input.id + '-value').textContent = input.value;
  }

  function showPalette() {
    swatches.dataset.palette = settings.palette;
  }

  function restoreControls() {
    showSeed();
    density.value = settings.density;
    curl.value = settings.curl;
    palette.value = settings.palette;
    showRange(density);
    showRange(curl);
    showPalette();
  }

  function selectSeed(value) {
    settings.seed = value;
    showSeed();
    scheduleDraw();
  }

  byId('seed-form').addEventListener('submit', (event) => {
    event.preventDefault();
    selectSeed(seed.valueAsNumber);
  });
  byId('previous-seed').addEventListener('click', () => {
    selectSeed(settings.seed === minSeed ? maxSeed : settings.seed - 1);
  });
  byId('next-seed').addEventListener('click', () => {
    selectSeed(settings.seed === maxSeed ? minSeed : settings.seed + 1);
  });
  byId('random-seed').addEventListener('click', () => {
    const fraction = crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32;
    const selected = Math.floor(fraction * (maxSeed - minSeed)) + minSeed;
    selectSeed(selected >= settings.seed ? selected + 1 : selected);
  });
  for (const input of [density, curl]) {
    input.addEventListener('input', () => {
      settings[input.id] = input.valueAsNumber;
      showRange(input);
      scheduleDraw();
    });
  }
  palette.addEventListener('change', () => {
    settings.palette = palette.value;
    showPalette();
    scheduleDraw();
  });
  byId('redraw').addEventListener('click', scheduleDraw);
  byId('reset').addEventListener('click', () => {
    settings = { ...initial };
    restoreControls();
    scheduleDraw();
  });

  download.addEventListener('click', () => {
    if (pendingFrame) {
      cancelAnimationFrame(pendingFrame);
      pendingFrame = 0;
      sketch.redraw();
    }
    if (download.disabled) return;
    const filename = 'flow-poster-' + settings.seed + '.png';
    canvas.toBlob((blob) => {
      if (!blob) {
        setStatus('PNG를 만들지 못했습니다. 다시 그린 뒤 내려받으세요.', true);
        return;
      }
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }, 'image/png');
  });

  if (typeof window.p5 !== 'function' || typeof window.renderFlowPoster !== 'function') {
    setStatus('포스터를 열지 못했습니다. 압축을 모두 푼 뒤 다시 여세요.', true);
    return;
  }

  restoreControls();
  sketch = new window.p5((p) => {
    p.setup = () => {
      p.pixelDensity(1);
      canvas = document.createElement('canvas');
      // Use one rasterizer from the first frame through repeated PNG exports.
      canvas.getContext('2d', {willReadFrequently: true});
      p.createCanvas(canvasSize.width, canvasSize.height, p.P2D, canvas);
      mount.append(canvas);
      canvas.id = 'poster-canvas';
      canvas.setAttribute('role', 'img');
      canvas.setAttribute('aria-label', '이어지는 곡선으로 만든 흐름무늬 포스터');
      p.noLoop();
    };
    p.draw = () => {
      try {
        window.renderFlowPoster(p, settings);
        setStatus(`시드 ${settings.seed} · 선 밀도 ${settings.density} · 굽이 ${settings.curl} · ${paletteNames.get(settings.palette)}`);
        download.disabled = false;
        controls.inert = false;
      } catch (error) {
        download.disabled = true;
        controls.inert = false;
        setStatus('포스터를 그리지 못했습니다. 설정을 초기화한 뒤 다시 그리세요.', true);
        console.error(error);
      }
    };
  }, mount);
})();
