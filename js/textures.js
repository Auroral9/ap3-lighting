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

export function floorTexture(gl) {
  const size = 512;
  const canvas = makeCanvas(size);
  const ctx = canvas.getContext('2d');
  const rnd = rand(20261026);
  const tiles = 4;
  const step = size / tiles;

  ctx.fillStyle = '#8d8577';
  ctx.fillRect(0, 0, size, size);

  for (let ty = 0; ty < tiles; ty++) {
    for (let tx = 0; tx < tiles; tx++) {
      const base = 158 + Math.floor(rnd() * 22);
      ctx.fillStyle = `rgb(${base}, ${base - 8}, ${base - 22})`;
      ctx.fillRect(tx * step + 3, ty * step + 3, step - 6, step - 6);
      for (let i = 0; i < 240; i++) {
        const x = tx * step + rnd() * step;
        const y = ty * step + rnd() * step;
        const a = 0.03 + rnd() * 0.08;
        const g = rnd() > 0.5 ? 255 : 60;
        ctx.fillStyle = `rgba(${g},${g},${g},${a})`;
        ctx.fillRect(x, y, 1 + rnd() * 2, 1 + rnd() * 2);
      }
      ctx.strokeStyle = 'rgba(255,255,255,0.06)';
      ctx.lineWidth = 2;
      ctx.strokeRect(tx * step + 6, ty * step + 6, step - 12, step - 12);
    }
  }

  ctx.fillStyle = 'rgba(60,58,52,0.55)';
  for (let i = 0; i <= tiles; i++) {
    ctx.fillRect(0, i * step - 2, size, 4);
    ctx.fillRect(i * step - 2, 0, 4, size);
  }
  return upload(gl, canvas, true);
}

export function wallTexture(gl) {
  const size = 512;
  const canvas = makeCanvas(size);
  const ctx = canvas.getContext('2d');
  const rnd = rand(777);

  ctx.fillStyle = '#6a6153';
  ctx.fillRect(0, 0, size, size);

  const rows = 8;
  const bh = size / rows;
  const bw = size / 4;
  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (bw / 2);
    for (let c = -1; c < 5; c++) {
      const x = c * bw + offset + 3;
      const y = r * bh + 3;
      const tone = 132 + Math.floor(rnd() * 30);
      ctx.fillStyle = `rgb(${tone}, ${tone - 12}, ${tone - 30})`;
      ctx.fillRect(x, y, bw - 6, bh - 6);
      for (let k = 0; k < 40; k++) {
        const px = x + rnd() * (bw - 6);
        const py = y + rnd() * (bh - 6);
        ctx.fillStyle = `rgba(${rnd() > 0.5 ? 255 : 40}, ${rnd() > 0.5 ? 250 : 40}, 230, ${0.03 + rnd() * 0.05})`;
        ctx.fillRect(px, py, 2 + rnd() * 4, 2 + rnd() * 3);
      }
      ctx.fillStyle = 'rgba(255,255,255,0.10)';
      ctx.fillRect(x, y, bw - 6, 3);
      ctx.fillStyle = 'rgba(0,0,0,0.16)';
      ctx.fillRect(x, y + bh - 9, bw - 6, 3);
    }
  }
  return upload(gl, canvas, true);
}

export function crateTexture(gl) {
  const size = 512;
  const canvas = makeCanvas(size);
  const ctx = canvas.getContext('2d');
  const rnd = rand(31337);
  const cells = 8;
  const step = size / cells;

  for (let cy = 0; cy < cells; cy++) {
    for (let cx = 0; cx < cells; cx++) {
      const odd = (cx + cy) % 2 === 0;
      const jitter = Math.floor(rnd() * 10) - 5;
      ctx.fillStyle = odd
        ? `rgb(${176 + jitter}, ${112 + jitter}, ${58 + jitter})`
        : `rgb(${228 + jitter}, ${214 + jitter}, ${186 + jitter})`;
      ctx.fillRect(cx * step, cy * step, step, step);
    }
  }

  for (let i = 0; i < 1200; i++) {
    const x = rnd() * size, y = rnd() * size;
    ctx.fillStyle = `rgba(${rnd() > 0.5 ? 255 : 40}, ${rnd() > 0.5 ? 240 : 36}, 220, ${0.02 + rnd() * 0.05})`;
    ctx.fillRect(x, y, 1 + rnd() * 3, 1 + rnd() * 3);
  }

  ctx.strokeStyle = 'rgba(40,28,16,0.55)';
  ctx.lineWidth = 2;
  for (let i = 0; i <= cells; i++) {
    ctx.beginPath();
    ctx.moveTo(i * step, 0); ctx.lineTo(i * step, size);
    ctx.moveTo(0, i * step); ctx.lineTo(size, i * step);
    ctx.stroke();
  }

  ctx.strokeStyle = 'rgba(40,28,16,0.8)';
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, size - 6, size - 6);

  ctx.fillStyle = '#1d2a30';
  ctx.font = 'bold 26px "Segoe UI", Arial';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  for (let i = 1; i < cells; i++) {
    ctx.fillText((i / cells).toFixed(2), i * step + 3, size - 12);
    ctx.save();
    ctx.translate(16, i * step - 4);
    ctx.fillText((1 - i / cells).toFixed(2), 0, 0);
    ctx.restore();
  }

  ctx.fillStyle = '#1d2a30';
  ctx.fillRect(0, 0, size, 46);
  ctx.fillStyle = '#f4efe4';
  ctx.font = 'bold 22px "Segoe UI", Arial';
  ctx.fillText('U  (0.0  →  1.0)', 16, 32);
  ctx.fillRect(size - 60, 0, 60, size);
  ctx.save();
  ctx.translate(size - 34, size - 16);
  ctx.rotate(-Math.PI / 2);
  ctx.fillText('V  (0.0 → 1.0)', 0, 0);
  ctx.restore();

  ctx.fillStyle = 'rgba(24,36,42,0.88)';
  ctx.beginPath();
  ctx.arc(size * 0.5, size * 0.5, 86, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffd479';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 54px "Segoe UI", Arial';
  ctx.fillText('AP3', size * 0.5, size * 0.5 - 16);
  ctx.fillStyle = '#e8f2f6';
  ctx.font = 'bold 24px "Segoe UI", Arial';
  ctx.fillText('TEXTURE MAP', size * 0.5, size * 0.5 + 32);

  return upload(gl, canvas, false);
}

export function dimpleMaps(gl) {
  const size = 512;
  const heightCanvas = makeCanvas(size);
  const ctx = heightCanvas.getContext('2d');
  const img = ctx.createImageData(size, size);
  const h = new Float32Array(size * size);
  const rnd = rand(424242);

  const dimples = [];
  for (let i = 0; i < 62; i++) {
    dimples.push({
      x: rnd() * size,
      y: rnd() * size,
      r: 20 + rnd() * 26,
      d: 0.55 + rnd() * 0.45
    });
  }

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let v = 0.72;
      for (const dp of dimples) {
        for (let ox = -1; ox <= 1; ox++) {
          for (let oy = -1; oy <= 1; oy++) {
            const dx = x - (dp.x + ox * size);
            const dy = y - (dp.y + oy * size);
            const dist = Math.hypot(dx, dy);
            if (dist < dp.r) {
              const t = dist / dp.r;
              v -= dp.d * (1 - t * t) * (1 - t * t);
            }
          }
        }
      }
      v += (rnd() - 0.5) * 0.02;
      h[y * size + x] = v;
    }
  }

  let min = 1e9, max = -1e9;
  for (let i = 0; i < h.length; i++) { if (h[i] < min) min = h[i]; if (h[i] > max) max = h[i]; }
  const range = max - min || 1;

  const normalCanvas = makeCanvas(size);
  const nctx = normalCanvas.getContext('2d');
  const nimg = nctx.createImageData(size, size);
  const strength = 9.0;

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
