import { sub3, cross3, dot3, normalize3 } from './math.js';

function fixWinding(positions, normals, indices) {
  const e1 = [0, 0, 0], e2 = [0, 0, 0], cr = [0, 0, 0];
  for (let i = 0; i < indices.length; i += 3) {
    const a = indices[i], b = indices[i + 1], c = indices[i + 2];
    e1[0] = positions[b * 3] - positions[a * 3];
    e1[1] = positions[b * 3 + 1] - positions[a * 3 + 1];
    e1[2] = positions[b * 3 + 2] - positions[a * 3 + 2];
    e2[0] = positions[c * 3] - positions[a * 3];
    e2[1] = positions[c * 3 + 1] - positions[a * 3 + 1];
    e2[2] = positions[c * 3 + 2] - positions[a * 3 + 2];
    cross3(cr, e1, e2);
    const nx = normals[a * 3] + normals[b * 3] + normals[c * 3];
    const ny = normals[a * 3 + 1] + normals[b * 3 + 1] + normals[c * 3 + 1];
    const nz = normals[a * 3 + 2] + normals[b * 3 + 2] + normals[c * 3 + 2];
    if (cr[0] * nx + cr[1] * ny + cr[2] * nz < 0) {
      indices[i + 1] = c;
      indices[i + 2] = b;
    }
  }
}

function computeTangents(positions, normals, uvs, indices) {
  const count = positions.length / 3;
  const tan = new Float32Array(count * 3);
  const bit = new Float32Array(count * 3);
  const p0 = [0, 0, 0], p1 = [0, 0, 0], p2 = [0, 0, 0];
  const e1 = [0, 0, 0], e2 = [0, 0, 0], t = [0, 0, 0], b = [0, 0, 0];

  for (let i = 0; i < indices.length; i += 3) {
    const a = indices[i], bb = indices[i + 1], c = indices[i + 2];
    p0[0] = positions[a * 3]; p0[1] = positions[a * 3 + 1]; p0[2] = positions[a * 3 + 2];
    p1[0] = positions[bb * 3]; p1[1] = positions[bb * 3 + 1]; p1[2] = positions[bb * 3 + 2];
    p2[0] = positions[c * 3]; p2[1] = positions[c * 3 + 1]; p2[2] = positions[c * 3 + 2];

    sub3(e1, p1, p0);
    sub3(e2, p2, p0);

    const du1 = uvs[bb * 2] - uvs[a * 2];
    const dv1 = uvs[bb * 2 + 1] - uvs[a * 2 + 1];
    const du2 = uvs[c * 2] - uvs[a * 2];
    const dv2 = uvs[c * 2 + 1] - uvs[a * 2 + 1];

    const det = du1 * dv2 - du2 * dv1;
    if (Math.abs(det) < 1e-9) continue;
    const r = 1 / det;

    t[0] = (e1[0] * dv2 - e2[0] * dv1) * r;
    t[1] = (e1[1] * dv2 - e2[1] * dv1) * r;
    t[2] = (e1[2] * dv2 - e2[2] * dv1) * r;
    b[0] = (e2[0] * du1 - e1[0] * du2) * r;
    b[1] = (e2[1] * du1 - e1[1] * du2) * r;
    b[2] = (e2[2] * du1 - e1[2] * du2) * r;

    for (const idx of [a, bb, c]) {
      tan[idx * 3] += t[0]; tan[idx * 3 + 1] += t[1]; tan[idx * 3 + 2] += t[2];
      bit[idx * 3] += b[0]; bit[idx * 3 + 1] += b[1]; bit[idx * 3 + 2] += b[2];
    }
  }

  const n = [0, 0, 0], tn = [0, 0, 0], bn = [0, 0, 0], out = [0, 0, 0];
  for (let i = 0; i < count; i++) {
    n[0] = normals[i * 3]; n[1] = normals[i * 3 + 1]; n[2] = normals[i * 3 + 2];
    tn[0] = tan[i * 3]; tn[1] = tan[i * 3 + 1]; tn[2] = tan[i * 3 + 2];
    bn[0] = bit[i * 3]; bn[1] = bit[i * 3 + 1]; bn[2] = bit[i * 3 + 2];
    normalize3(tn, tn);
    sub3(out, tn, [n[0] * dot3(n, tn), n[1] * dot3(n, tn), n[2] * dot3(n, tn)]);
    normalize3(out, out);
    if (dot3(cross3([0, 0, 0], n, tn), bn) < 0) {
      out[0] = -out[0]; out[1] = -out[1]; out[2] = -out[2];
    }
    tan[i * 3] = out[0]; tan[i * 3 + 1] = out[1]; tan[i * 3 + 2] = out[2];
  }
  return tan;
}

function build(positions, normals, uvs, indices) {
  fixWinding(positions, normals, indices);
  const tangent = computeTangents(positions, normals, uvs, indices);
  return {
    position: new Float32Array(positions),
    normal: new Float32Array(normals),
    uv: new Float32Array(uvs),
    tangent: new Float32Array(tangent),
    index: new Uint32Array(indices)
  };
}

export function plane(width, depth, segX, segZ) {
  const pos = [], nor = [], uvs = [], idx = [];
  for (let j = 0; j <= segZ; j++) {
    for (let i = 0; i <= segX; i++) {
      const u = i / segX, v = j / segZ;
      pos.push((u - 0.5) * width, 0, (v - 0.5) * depth);
      nor.push(0, 1, 0);
      uvs.push(u, v);
    }
  }
  for (let j = 0; j < segZ; j++) {
    for (let i = 0; i < segX; i++) {
      const a = j * (segX + 1) + i;
      const b = a + 1;
      const c = a + segX + 1;
      const d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
  }
  return build(pos, nor, uvs, idx);
}

export function box(sx, sy, sz) {
  const hx = sx / 2, hy = sy / 2, hz = sz / 2;
  const pos = [], nor = [], uvs = [], idx = [];
  const faces = [
    { n: [0, 0, 1], u: [1, 0, 0], v: [0, 1, 0] },
    { n: [0, 0, -1], u: [-1, 0, 0], v: [0, 1, 0] },
    { n: [1, 0, 0], u: [0, 0, -1], v: [0, 1, 0] },
    { n: [-1, 0, 0], u: [0, 0, 1], v: [0, 1, 0] },
    { n: [0, 1, 0], u: [1, 0, 0], v: [0, 0, -1] },
    { n: [0, -1, 0], u: [1, 0, 0], v: [0, 0, 1] }
  ];
  for (const f of faces) {
    const base = pos.length / 3;
    const hu = Math.abs(f.u[0]) * hx + Math.abs(f.u[1]) * hy + Math.abs(f.u[2]) * hz;
    const hv = Math.abs(f.v[0]) * hx + Math.abs(f.v[1]) * hy + Math.abs(f.v[2]) * hz;
    const hn = Math.abs(f.n[0]) * hx + Math.abs(f.n[1]) * hy + Math.abs(f.n[2]) * hz;
    const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    const uvSet = [[0, 0], [1, 0], [1, 1], [0, 1]];
    for (let k = 0; k < 4; k++) {
      const su = corners[k][0], sv = corners[k][1];
      pos.push(
        f.n[0] * hn + f.u[0] * su * hu + f.v[0] * sv * hv,
        f.n[1] * hn + f.u[1] * su * hu + f.v[1] * sv * hv,
        f.n[2] * hn + f.u[2] * su * hu + f.v[2] * sv * hv
      );
      nor.push(f.n[0], f.n[1], f.n[2]);
      uvs.push(uvSet[k][0], uvSet[k][1]);
    }
    idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  return build(pos, nor, uvs, idx);
}

export function sphere(radius, segU, segV) {
  const pos = [], nor = [], uvs = [], idx = [];
  for (let v = 0; v <= segV; v++) {
    const phi = (v / segV) * Math.PI;
    const ny = Math.cos(phi);
    const nr = Math.sin(phi);
    for (let u = 0; u <= segU; u++) {
      const theta = (u / segU) * Math.PI * 2;
      const nx = Math.sin(theta) * nr;
      const nz = Math.cos(theta) * nr;
      pos.push(nx * radius, ny * radius, nz * radius);
      nor.push(nx, ny, nz);
      uvs.push(u / segU, 1 - v / segV);
    }
  }
  for (let v = 0; v < segV; v++) {
    for (let u = 0; u < segU; u++) {
      const a = v * (segU + 1) + u;
      const b = a + 1;
      const c = a + segU + 1;
      const d = c + 1;
      if (v !== 0) idx.push(a, c, b);
      if (v !== segV - 1) idx.push(b, c, d);
    }
  }
  return build(pos, nor, uvs, idx);
}

export function cylinder(radius, height, seg, capped) {
  const pos = [], nor = [], uvs = [], idx = [];
  const hy = height / 2;
  for (let i = 0; i <= seg; i++) {
    const theta = (i / seg) * Math.PI * 2;
    const nx = Math.sin(theta), nz = Math.cos(theta);
    pos.push(nx * radius, -hy, nz * radius, nx * radius, hy, nz * radius);
    nor.push(nx, 0, nz, nx, 0, nz);
    uvs.push(i / seg, 0, i / seg, 1);
  }
  for (let i = 0; i < seg; i++) {
    const a = i * 2, b = a + 1, c = a + 2, d = a + 3;
    idx.push(a, b, c, b, d, c);
  }
  if (capped) {
    for (const dir of [1, -1]) {
      const base = pos.length / 3;
      pos.push(0, hy * dir, 0);
      nor.push(0, dir, 0);
      uvs.push(0.5, 0.5);
      for (let i = 0; i <= seg; i++) {
        const theta = (i / seg) * Math.PI * 2;
        const nx = Math.sin(theta), nz = Math.cos(theta);
        pos.push(nx * radius, hy * dir, nz * radius);
        nor.push(0, dir, 0);
        uvs.push(nx * 0.5 + 0.5, nz * 0.5 + 0.5);
      }
      for (let i = 0; i < seg; i++) {
        if (dir > 0) idx.push(base, base + 1 + i, base + 2 + i);
        else idx.push(base, base + 2 + i, base + 1 + i);
      }
    }
  }
  return build(pos, nor, uvs, idx);
}

export function torus(R, r, segU, segV) {
  const pos = [], nor = [], uvs = [], idx = [];
  for (let i = 0; i <= segU; i++) {
    const u = (i / segU) * Math.PI * 2;
    const cu = Math.cos(u), su = Math.sin(u);
    for (let j = 0; j <= segV; j++) {
      const v = (j / segV) * Math.PI * 2;
      const cv = Math.cos(v), sv = Math.sin(v);
      pos.push((R + r * cv) * cu, r * sv, (R + r * cv) * su);
      nor.push(cv * cu, sv, cv * su);
      uvs.push(i / segU, j / segV);
    }
  }
  for (let i = 0; i < segU; i++) {
    for (let j = 0; j < segV; j++) {
      const a = i * (segV + 1) + j;
      const b = (i + 1) * (segV + 1) + j;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  return build(pos, nor, uvs, idx);
}

export function cone(radius, height, seg) {
  const pos = [], nor = [], uvs = [], idx = [];
  const hy = height / 2;
  for (let i = 0; i <= seg; i++) {
    const theta = (i / seg) * Math.PI * 2;
    const nx = Math.sin(theta), nz = Math.cos(theta);
    const ny = radius / height;
    const len = Math.hypot(nx, ny, nz);
    pos.push(nx * radius, -hy, nz * radius);
    nor.push(nx / len, ny / len, nz / len);
    uvs.push(i / seg, 0);
  }
  const apex = pos.length / 3;
  pos.push(0, hy, 0);
  nor.push(0, 1, 0);
  uvs.push(0.5, 1);
  for (let i = 0; i < seg; i++) {
    idx.push(i, apex, i + 1);
  }
  const capBase = pos.length / 3;
  pos.push(0, -hy, 0);
  nor.push(0, -1, 0);
  uvs.push(0.5, 0.5);
  for (let i = 0; i <= seg; i++) {
    const theta = (i / seg) * Math.PI * 2;
    const nx = Math.sin(theta), nz = Math.cos(theta);
    pos.push(nx * radius, -hy, nz * radius);
    nor.push(0, -1, 0);
    uvs.push(nx * 0.5 + 0.5, nz * 0.5 + 0.5);
  }
  for (let i = 0; i < seg; i++) {
    idx.push(capBase, capBase + 1 + i, capBase + 2 + i);
  }
  return build(pos, nor, uvs, idx);
}
