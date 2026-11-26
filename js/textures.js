function makeCanvas(size) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  return c;
}

function rand(seed) {
  let s = seed;
  return function () {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

function upload(gl, canvas, repeat, mipmap) {
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
  const wrap = repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE;
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  if (mipmap !== false) {
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.generateMipmap(gl.TEXTURE_2D);
  } else {
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  }
  const aniso = gl.getExtension('EXT_texture_filter_anisotropic');
  if (aniso && mipmap !== false) {
    const max = gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT);
    gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, max));
  }
  gl.bindTexture(gl.TEXTURE_2D, null);
  return tex;
}

export function woodFloor(gl) {
  const size = 1024;
  const canvas = makeCanvas(size);
  const ctx = canvas.getContext('2d');
  const rnd = rand(90210);
  const rows = 8;
  const ph = size / rows;

  ctx.fillStyle = '#7d5537';
  ctx.fillRect(0, 0, size, size);

  for (let r = 0; r < rows; r++) {
    const y = r * ph;
    const base = 132 + Math.floor(rnd() * 26);
    const tone = [base, base - 34, base - 62];
    ctx.fillStyle = `rgb(${tone[0]},${tone[1]},${tone[2]})`;
    ctx.fillRect(0, y, size, ph - 1);

    for (let i = 0; i < 260; i++) {
      const gy = y + rnd() * ph;
      const gx = rnd() * size;
      const len = 30 + rnd() * 190;
      const a = 0.05 + rnd() * 0.12;
      ctx.strokeStyle = rnd() > 0.45
        ? `rgba(${tone[0] + 34},${tone[1] + 26},${tone[2] + 20},${a})`
        : `rgba(${tone[0] - 46},${tone[1] - 40},${tone[2] - 34},${a})`;
      ctx.lineWidth = 0.8 + rnd() * 1.6;
      ctx.beginPath();
      ctx.moveTo(gx, gy);
      ctx.bezierCurveTo(gx + len * 0.35, gy + (rnd() - 0.5) * 5, gx + len * 0.7, gy + (rnd() - 0.5) * 5, gx + len, gy);
      ctx.stroke();
    }

    const seam = 3;
    ctx.fillStyle = 'rgba(48,30,18,0.55)';
    ctx.fillRect(0, y + ph - seam, size, seam);
    ctx.fillRect(0, y, size, 1);

    const joint = Math.floor(rnd() * size);
    ctx.fillRect(joint, y, 2, ph);
  }

  return upload(gl, canvas, true);
}

export function plasterWall(gl) {
  const size = 512;
  const canvas = makeCanvas(size);
  const ctx = canvas.getContext('2d');
  const rnd = rand(5150);

  ctx.fillStyle = '#cdc4b4';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 1500; i++) {
    const x = rnd() * size;
    const y = rnd() * size;
    const r = 2 + rnd() * 26;
    const g = rnd() > 0.5 ? 255 : 120;
    ctx.fillStyle = `rgba(${g},${g - 6},${g - 16},${0.006 + rnd() * 0.014})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  for (let i = 0; i < 400; i++) {
    const x = rnd() * size;
    const y = rnd() * size;
    const len = 4 + rnd() * 26;
    ctx.strokeStyle = `rgba(150,142,128,${0.008 + rnd() * 0.018})`;
    ctx.lineWidth = 0.6 + rnd();
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + len, y + (rnd() - 0.5) * 6);
    ctx.stroke();
  }

  return upload(gl, canvas, true);
}

export function rugTexture(gl) {
  const size = 512;
  const canvas = makeCanvas(size);
  const ctx = canvas.getContext('2d');
  const rnd = rand(3344);

  ctx.fillStyle = '#6f4239';
  ctx.fillRect(0, 0, size, size);

  ctx.fillStyle = '#3b2d2a';
  ctx.fillRect(24, 24, size - 48, size - 48);
  ctx.fillStyle = '#7d4f42';
  ctx.fillRect(38, 38, size - 76, size - 76);

  const stripe = 26;
  for (let i = 0; i < size - 96; i += stripe) {
    ctx.fillStyle = i % (stripe * 2) === 0 ? 'rgba(214,196,172,0.16)' : 'rgba(38,26,24,0.18)';
    ctx.fillRect(38 + i, 38, stripe / 2, size - 76);
  }

  for (let y = 60; y < size - 60; y += 34) {
    for (let x = 60; x < size - 60; x += 34) {
      ctx.fillStyle = 'rgba(226,210,186,0.18)';
      ctx.beginPath();
      ctx.moveTo(x, y - 11);
      ctx.lineTo(x + 11, y);
      ctx.lineTo(x, y + 11);
      ctx.lineTo(x - 11, y);
      ctx.closePath();
      ctx.fill();
    }
  }

  for (let i = 0; i < 26000; i++) {
    const x = rnd() * size;
    const y = rnd() * size;
    const a = 0.02 + rnd() * 0.06;
    ctx.fillStyle = rnd() > 0.5 ? `rgba(255,244,228,${a})` : `rgba(26,16,14,${a})`;
    ctx.fillRect(x, y, 2, 1 + rnd() * 2);
  }

  ctx.strokeStyle = 'rgba(24,16,14,0.6)';
  ctx.lineWidth = 2;
  ctx.strokeRect(24, 24, size - 48, size - 48);
  ctx.strokeRect(38, 38, size - 76, size - 76);

  return upload(gl, canvas, false);
}

export function paintingTexture(gl) {
  const size = 512;
  const canvas = makeCanvas(size);
  const ctx = canvas.getContext('2d');
  const rnd = rand(8891);

  const bg = ctx.createLinearGradient(0, 0, size * 0.6, size);
  bg.addColorStop(0, '#e6d4b8');
  bg.addColorStop(0.55, '#c8a887');
  bg.addColorStop(1, '#7c5f4d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);

  const palette = [
    'rgba(196,92,66,0.72)',
    'rgba(58,84,104,0.66)',
    'rgba(226,196,142,0.62)',
    'rgba(94,116,92,0.55)',
    'rgba(38,34,32,0.5)'
  ];

  for (let i = 0; i < 9; i++) {
    ctx.fillStyle = palette[i % palette.length];
    const w = 60 + rnd() * 200;
    const h = 50 + rnd() * 210;
    const x = rnd() * (size - w);
    const y = rnd() * (size - h);
    ctx.fillRect(x, y, w, h);
  }

  ctx.globalAlpha = 0.75;
  ctx.fillStyle = '#f2e4c9';
  ctx.beginPath();
  ctx.arc(size * 0.68, size * 0.32, 58, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;

  ctx.strokeStyle = 'rgba(28,22,18,0.35)';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(0, size * 0.74);
  ctx.quadraticCurveTo(size * 0.4, size * 0.62, size, size * 0.8);
  ctx.stroke();

  for (let i = 0; i < 6000; i++) {
    const x = rnd() * size;
    const y = rnd() * size;
    ctx.fillStyle = rnd() > 0.5
      ? `rgba(255,246,232,${0.02 + rnd() * 0.05})`
      : `rgba(30,24,20,${0.02 + rnd() * 0.05})`;
    ctx.fillRect(x, y, 2, 2);
  }

  return upload(gl, canvas, false);
}

export function fabricTexture(gl) {
  const size = 512;
  const canvas = makeCanvas(size);
  const ctx = canvas.getContext('2d');
  const rnd = rand(6712);

  ctx.fillStyle = '#6d7c88';
  ctx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y += 6) {
    ctx.fillStyle = 'rgba(255,255,255,0.022)';
    ctx.fillRect(0, y, size, 2);
    ctx.fillStyle = 'rgba(20,26,32,0.03)';
    ctx.fillRect(0, y + 3, size, 1);
  }
  for (let x = 0; x < size; x += 6) {
    ctx.fillStyle = 'rgba(20,26,32,0.025)';
    ctx.fillRect(x, 0, 2, size);
  }

  for (let i = 0; i < 9000; i++) {
    const x = rnd() * size;
    const y = rnd() * size;
    ctx.fillStyle = rnd() > 0.5
      ? `rgba(255,255,255,${0.012 + rnd() * 0.02})`
      : `rgba(24,30,38,${0.012 + rnd() * 0.02})`;
    ctx.fillRect(x, y, 1 + rnd() * 2, 1 + rnd() * 2);
  }

  return upload(gl, canvas, true);
}

export function wrinkleMaps(gl) {
  const size = 512;
  const heightCanvas = makeCanvas(size);
  const ctx = heightCanvas.getContext('2d');
  const img = ctx.createImageData(size, size);
  const h = new Float32Array(size * size);
  const rnd = rand(424242);

  const folds = [];
  for (let i = 0; i < 10; i++) {
    folds.push({
      x: rnd() * size,
      y: rnd() * size,
      ang: rnd() * Math.PI,
      len: 90 + rnd() * 160,
      wid: 52 + rnd() * 46,
      d: 0.36 + rnd() * 0.26
    });
  }

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let v = 0.68;
      for (const f of folds) {
        for (let ox = -1; ox <= 1; ox++) {
          for (let oy = -1; oy <= 1; oy++) {
            const dx = x - (f.x + ox * size);
            const dy = y - (f.y + oy * size);
            const ca = Math.cos(f.ang), sa = Math.sin(f.ang);
            const along = dx * ca + dy * sa;
            const across = -dx * sa + dy * ca;
            if (Math.abs(along) > f.len * 0.5) continue;
            const fall = 1 - Math.min(1, Math.abs(along) / (f.len * 0.5));
            const prof = Math.exp(-Math.pow(across / f.wid, 2));
            v -= f.d * prof * fall;
          }
        }
      }
      const q1 = Math.abs(Math.sin(Math.PI * (x + y) / 104));
      const q2 = Math.abs(Math.sin(Math.PI * (x - y) / 104));
      v -= 0.20 * (Math.pow(q1, 10) + Math.pow(q2, 10));
      v += (rnd() - 0.5) * 0.015;
      h[y * size + x] = v;
    }
  }

  let min = 1e9, max = -1e9;
  for (let i = 0; i < h.length; i++) { if (h[i] < min) min = h[i]; if (h[i] > max) max = h[i]; }
  const range = max - min || 1;

  const normalCanvas = makeCanvas(size);
  const nctx = normalCanvas.getContext('2d');
  const nimg = nctx.createImageData(size, size);
  const strength = 3.6;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = y * size + x;
      const hl = h[y * size + ((x - 1 + size) % size)];
      const hr = h[y * size + ((x + 1) % size)];
      const hd = h[((y - 1 + size) % size) * size + x];
      const hu = h[((y + 1) % size) * size + x];
      let nx = (hl - hr) * strength;
      let ny = (hd - hu) * strength;
      let nz = 1.0;
      const len = Math.hypot(nx, ny, nz);
      nx /= len; ny /= len; nz /= len;
      nimg.data[i * 4] = Math.floor((nx * 0.5 + 0.5) * 255);
      nimg.data[i * 4 + 1] = Math.floor((ny * 0.5 + 0.5) * 255);
      nimg.data[i * 4 + 2] = Math.floor((nz * 0.5 + 0.5) * 255);
      nimg.data[i * 4 + 3] = 255;

      const g = Math.floor(((h[i] - min) / range) * 255);
      img.data[i * 4] = g;
      img.data[i * 4 + 1] = g;
      img.data[i * 4 + 2] = g;
      img.data[i * 4 + 3] = 255;
    }
  }
  nctx.putImageData(nimg, 0, 0);
  ctx.putImageData(img, 0, 0);

  return {
    normal: upload(gl, normalCanvas, true),
    height: upload(gl, heightCanvas, true)
  };
}

export function envCubemap(gl) {
  const size = 512;
  const sun = [0.46, 0.58, 0.34];
  const sl = Math.hypot(sun[0], sun[1], sun[2]);
  sun[0] /= sl; sun[1] /= sl; sun[2] /= sl;

  const mix = (a, b, t) => a + (b - a) * t;
  const strips = [
    { az: 0.55, width: 0.16, height: 0.55 },
    { az: -1.35, width: 0.10, height: 0.40 },
    { az: 2.35, width: 0.08, height: 0.30 }
  ];
  const blocks = [
    { az: 0.3, w: 0.3, h: 0.26, c: [0.16, 0.19, 0.24] },
    { az: -1.9, w: 0.26, h: 0.16, c: [0.22, 0.2, 0.19] },
    { az: 2.2, w: 0.24, h: 0.32, c: [0.13, 0.16, 0.2] },
    { az: -0.55, w: 0.18, h: 0.1, c: [0.28, 0.24, 0.2] },
    { az: 1.25, w: 0.14, h: 0.42, c: [0.2, 0.22, 0.26] }
  ];
  const windows = [
    { az: 0.95, el: 0.30, w: 0.20, h: 0.14, i: 0.85 },
    { az: -0.85, el: 0.46, w: 0.16, h: 0.18, i: 0.60 },
    { az: 2.55, el: 0.24, w: 0.26, h: 0.11, i: 0.45 }
  ];

  const faces = [];
  for (let f = 0; f < 6; f++) {
    const canvas = makeCanvas(size);
    const ctx = canvas.getContext('2d');
    const img = ctx.createImageData(size, size);
    for (let py = 0; py < size; py++) {
      for (let px = 0; px < size; px++) {
        const u = (px / (size - 1)) * 2 - 1;
        const v = (py / (size - 1)) * 2 - 1;
        let dx, dy, dz;
        if (f === 0) { dx = 1; dy = -v; dz = -u; }
        else if (f === 1) { dx = -1; dy = -v; dz = u; }
        else if (f === 2) { dx = u; dy = 1; dz = v; }
        else if (f === 3) { dx = u; dy = -1; dz = -v; }
        else if (f === 4) { dx = u; dy = -v; dz = 1; }
        else { dx = -u; dy = -v; dz = -1; }
        const len = Math.hypot(dx, dy, dz);
        dx /= len; dy /= len; dz /= len;

        let r, g, b;
        if (dy >= 0) {
          const t = Math.pow(dy, 0.45);
          r = mix(250, 16, t);
          g = mix(250, 30, t);
          b = mix(253, 66, t);

          const cosSun = dx * sun[0] + dy * sun[1] + dz * sun[2];
          const disc = cosSun > 0.994 ? 1 : 0;
          const glow = Math.pow(Math.max(cosSun, 0), 90) * 2.2 + Math.pow(Math.max(cosSun, 0), 14) * 0.10;
          r += 255 * disc + 240 * glow;
          g += 246 * disc + 226 * glow;
          b += 224 * disc + 190 * glow;

          const az = Math.atan2(dz, dx);
          for (const st of strips) {
            let d = Math.abs(((az - st.az + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
            d = Math.min(d, Math.abs(((az - st.az + Math.PI) % (Math.PI * 2)) + Math.PI) % (Math.PI * 2));
            const soft = Math.exp(-Math.pow(d / st.width, 2)) * Math.exp(-Math.pow((dy - st.height) / 0.22, 2));
            r += 210 * soft; g += 218 * soft; b += 232 * soft;
          }

          for (const wn of windows) {
            let daz = Math.abs(((az - wn.az + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
            const patch = Math.exp(-Math.pow(daz / wn.w, 2)) * Math.exp(-Math.pow((dy - wn.el) / wn.h, 2));
            r += 250 * patch * wn.i; g += 252 * patch * wn.i; b += 255 * patch * wn.i;
          }

          const horizon = Math.exp(-Math.pow(dy / 0.05, 2));
          r += 60 * horizon; g += 66 * horizon; b += 68 * horizon;

          for (const bl of blocks) {
            let daz = Math.abs(((az - bl.az + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
            const edge = Math.exp(-Math.pow(daz / bl.w, 6));
            const top = Math.exp(-Math.pow(Math.max(dy - bl.h, 0) / 0.035, 4));
            const m = edge * top;
            r = mix(r, bl.c[0] * 255, m);
            g = mix(g, bl.c[1] * 255, m);
            b = mix(b, bl.c[2] * 255, m);
          }
        } else {
          const t = Math.pow(-dy, 0.5);
          r = mix(176, 32, t);
          g = mix(168, 30, t);
          b = mix(154, 28, t);
          const horizon = Math.exp(-Math.pow(dy / 0.045, 2));
          r += 40 * horizon; g += 38 * horizon; b += 34 * horizon;
        }

        const idx = (py * size + px) * 4;
        img.data[idx] = Math.min(255, Math.max(0, Math.round(r)));
        img.data[idx + 1] = Math.min(255, Math.max(0, Math.round(g)));
        img.data[idx + 2] = Math.min(255, Math.max(0, Math.round(b)));
        img.data[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    faces.push(canvas);
  }

  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_CUBE_MAP, tex);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  for (let i = 0; i < 6; i++) {
    gl.texImage2D(gl.TEXTURE_CUBE_MAP_POSITIVE_X + i, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, faces[i]);
  }
  gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_WRAP_R, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.generateMipmap(gl.TEXTURE_CUBE_MAP);
  gl.bindTexture(gl.TEXTURE_CUBE_MAP, null);
  return tex;
}
