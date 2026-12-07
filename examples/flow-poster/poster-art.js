(() => {
  const palettes = {
    tide: {
      paper: '#0b161a',
      edge: '#132b30',
      wash: [41, 101, 101],
      shadow: [49, 108, 123],
      middle: [105, 194, 179],
      light: [214, 232, 201],
      accent: [246, 185, 132],
    },
    copper: {
      paper: '#211410',
      edge: '#3d251c',
      wash: [137, 60, 34],
      shadow: [158, 78, 54],
      middle: [213, 126, 85],
      light: [250, 212, 170],
      accent: [225, 172, 112],
    },
    lichen: {
      paper: '#141c13',
      edge: '#2c3a21',
      wash: [62, 93, 58],
      shadow: [74, 113, 66],
      middle: [153, 177, 109],
      light: [235, 239, 187],
      accent: [204, 155, 110],
    },
  };

  const step = 7;
  const rgba = (rgb, alpha) => `rgba(${rgb.join(',')}, ${alpha})`;

  function drawPaper(p, context, palette) {
    const {width, height} = p;
    const ground = context.createLinearGradient(width, 0, 0, height);
    ground.addColorStop(0, palette.edge);
    ground.addColorStop(0.48, palette.paper);
    ground.addColorStop(1, palette.edge);
    context.fillStyle = ground;
    context.fillRect(0, 0, width, height);

    const wash = context.createRadialGradient(
      width * 0.61, height * 0.48, height * 0.12,
      width * 0.61, height * 0.48, height * 0.74,
    );
    wash.addColorStop(0, rgba(palette.wash, 0.31));
    wash.addColorStop(1, rgba(palette.wash, 0));
    context.fillStyle = wash;
    context.fillRect(0, 0, width, height);

    for (const [count, tint, opacity] of [
      [4100, palette.light, 0.12],
      [2500, palette.shadow, 0.24],
    ]) {
      context.fillStyle = rgba(tint, opacity);
      for (let index = 0; index < count; index++) {
        const size = p.random(0.55, 1.35);
        context.fillRect(p.random(width), p.random(height), size, size);
      }
    }
  }

  function currentSections(p) {
    const {width, height} = p;
    const islandX = p.random(0.43, 0.56);
    const islandWidth = p.random(0.145, 0.182);
    const islandHeight = p.random(0.14, 0.19) * height;
    const climb = p.random(0.30, 0.42) * height;
    const phase = p.random(0, Math.PI * 2);
    const xStart = -10 * step;
    const count = Math.ceil((width - 2 * xStart) / step);

    return Array.from({length: count}, (_, index) => {
      const x = xStart + index * step;
      const along = x / width;
      const aroundIsland = Math.exp(-0.5 * ((along - islandX) / islandWidth) ** 2);
      const midline = height * 0.52 + climb * (0.5 - along)
        + height * 0.081 * Math.sin(along * 5.1 + phase)
        + height * 0.027 * Math.sin(along * 13.4 + phase * 1.3);
      return {
        x,
        midline,
        split: islandHeight * aroundIsland,
        spread: 0.89 + 0.19 * aroundIsland + 0.09 * Math.sin(along * 8 + phase),
      };
    });
  }

  function traceInk(p, context, settings, palette, sections) {
    const roll = p.random();
    const side = p.random() < 0.52 ? -1 : 1;
    const distance = roll < 0.37 ? p.random(5, 105) : p.random(65, p.height * 0.59);
    const lane = side * distance;
    const split = Math.exp(-0.5 * (distance / (p.height * 0.205)) ** 2);
    const noiseLane = (lane + p.height) * 0.008;
    const strength = 0.35 + settings.curl * 0.038;
    const range = sections.length - 1;
    const isFragment = p.random() < 0.28;
    const first = Math.floor(p.random(isFragment ? range * 0.63 : range * 0.11));
    const last = isFragment ? Math.min(range, first + Math.floor(p.random(13, 68)))
      : Math.floor(p.random(range * 0.79, range + 1));

    const pigment = p.random();
    const opacity = p.random();
    const isBank = distance < p.height * 0.16;
    const color = pigment > 0.91 && isBank ? palette.accent
      : pigment > 0.74 ? palette.light
      : pigment > 0.34 ? palette.middle
      : palette.shadow;
    context.lineWidth = 0.37 + p.random() ** 2 * (isBank ? 1.54 : 0.81);
    context.strokeStyle = rgba(color, (0.10 + opacity * (isBank ? 0.52 : 0.37)) * (isFragment ? 0.79 : 1));

    let drift = 0;
    context.beginPath();
    for (let index = first; index <= last; index++) {
      const frame = sections[index];
      const localFlow = p.noise(index * 0.035, noiseLane + drift * 0.002) - 0.5;
      drift = 0.94 * drift + localFlow * strength;
      const y = frame.midline + lane * frame.spread + side * frame.split * split + drift;
      if (index === first) context.moveTo(frame.x, y);
      else context.lineTo(frame.x, y);
    }
    context.stroke();
  }

  window.renderFlowPoster = (p, settings) => {
    const context = p.drawingContext;
    const palette = palettes[settings.palette];
    p.randomSeed(settings.seed);
    p.noiseSeed(settings.seed);
    p.noiseDetail(3, 0.56);

    context.save();
    try {
      context.lineCap = 'round';
      context.lineJoin = 'round';
      drawPaper(p, context, palette);
      const sections = currentSections(p);
      for (let index = 0; index < settings.density; index++) {
        traceInk(p, context, settings, palette, sections);
      }
    } finally {
      context.restore();
    }
  };
})();
