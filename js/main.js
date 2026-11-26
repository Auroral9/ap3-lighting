import { Program } from './gl.js';
import * as S from './shaders.js';
import { createScene, LIGHTS, DEFAULT_CAMERA } from './scene.js';
import { ShadowSystem } from './shadow.js';
import { Picker } from './picking.js';
import { buildUI } from './ui.js';
import { perspective, lookAt, multiply, normalMatrix, mat4, normalize3, sub3 } from './math.js';

const canvas = document.getElementById('gl');
const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' });
if (!gl) {
  document.getElementById('fatal').style.display = 'flex';
  throw new Error('WebGL 2.0 unavailable');
}

const params = new URLSearchParams(location.search);

const state = {
  ambientOn: 1,
  diffuseOn: 1,
  specularOn: 1,
  ambientStrength: 0.55,
  ambientColor: [0.58, 0.63, 0.75],
  dirIntensity: 1.15,
  pointIntensity: 3.1,
  pure: false,
  cameraFov: DEFAULT_CAMERA.fov,
  autoRotate: false,
  selectedId: 0,
  shadow: {
    dirOn: 1,
    res: 2048,
    size: 12,
    near: 3,
    far: 16,
    bias: 0.0035,
    pointOn: 1,
    pointBias: 0.004
  }
};

const combo = params.get('combo');
if (combo === 'env') { state.ambientOn = 1; state.diffuseOn = 0; state.specularOn = 0; }
if (combo === 'diffuse') { state.ambientOn = 0; state.diffuseOn = 1; state.specularOn = 0; }
if (combo === 'specular') { state.ambientOn = 0; state.diffuseOn = 0; state.specularOn = 1; }
if (combo === 'all') { state.ambientOn = 1; state.diffuseOn = 1; state.specularOn = 1; }
if (params.get('nohud') === '1') document.body.classList.add('nohud');
if (params.get('pure') === '1') state.pure = true;
if (params.get('shadow') === '0') { state.shadow.dirOn = 0; state.shadow.pointOn = 0; }
if (params.get('dirshadow') === '0') state.shadow.dirOn = 0;
if (params.get('pointshadow') === '0') state.shadow.pointOn = 0;
if (params.has('sres')) state.shadow.res = Number(params.get('sres'));
if (params.get('point') === '0') { LIGHTS.point.on = 0; }
if (params.get('dir') === '0') { LIGHTS.dir.on = 0; }

const camera = {
  azimuth: DEFAULT_CAMERA.azimuth,
  elevation: DEFAULT_CAMERA.elevation,
  distance: DEFAULT_CAMERA.distance,
  target: DEFAULT_CAMERA.target.slice(),
  fov: DEFAULT_CAMERA.fov
};

const scene = createScene(gl);
const shadows = new ShadowSystem(gl, scene.objects);
shadows.setSize(state.shadow.res);
const picker = new Picker(gl, scene.objects, 1, 1);

const phong = new Program(gl, S.phongVS, S.phongFS);
const outline = new Program(gl, S.outlineVS, S.outlineFS);


const view = mat4();
const proj = mat4();
const viewProj = mat4();
const normalMat = new Float32Array(9);

const app = {
  state,
  shadows,
  scene,
  selected: () => scene.objects.find((o) => o.id === state.selectedId) || null,
  onSelectionChange: null
};

const ui = buildUI(document.getElementById('panel'), app);

const num = (k) => (params.has(k) ? Number(params.get(k)) : null);
if (num('az') !== null) camera.azimuth = num('az');
if (num('el') !== null) camera.elevation = num('el');
if (num('dist') !== null) camera.distance = num('dist');
if (num('fov') !== null) { camera.fov = num('fov'); state.cameraFov = num('fov'); }
const tgt = ['tx', 'ty', 'tz'].map((k) => num(k));
if (tgt.every((v) => v !== null)) camera.target = tgt;

const selectParam = params.get('select');
if (selectParam) {
  const decoded = decodeURIComponent(selectParam);
  const byId = Number(decoded);
  const found = scene.objects.find((o) => o.name === decoded)
    || scene.objects.find((o) => o.id === byId);
  if (found) {
    state.selectedId = found.id;
    ui.rebuildMaterial();
  }
}

const ksParam = num('ks');
const nParam = num('n');
if (ksParam !== null || nParam !== null) {
  scene.objects.forEach((o) => {
    if (ksParam !== null) o.material.specStrength = ksParam;
    if (nParam !== null) o.material.shininess = nParam;
  });
  ui.rebuildMaterial();
}

function eyePosition() {
  const ce = Math.cos(camera.elevation);
  return [
    camera.target[0] + camera.distance * ce * Math.sin(camera.azimuth),
    camera.target[1] + camera.distance * Math.sin(camera.elevation),
    camera.target[2] + camera.distance * ce * Math.cos(camera.azimuth)
  ];
}

let dpr = 1;

function resize() {
  dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = Math.floor(canvas.clientWidth * dpr);
  const h = Math.floor(canvas.clientHeight * dpr);
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
    picker.resize(w, h);
  }
}

function setMaterialUniforms(m) {
  phong.v3('uDiffuseColor', m.diffuse);
  phong.v3('uSpecularColor', m.specular);
  phong.f('uSpecStrength', m.specStrength);
  phong.f('uShininess', m.shininess);
  phong.f('uReflectivity', state.pure ? 0 : m.reflectivity);
  phong.i('uUseTex', m.useTex);
  phong.tex('uTex', scene.tex[m.texKey] || scene.tex.floor, 0);
  phong.i('uUseNormalMap', m.useNormalMap);
  phong.tex('uNormalTex', scene.tex.normal, 1);
  phong.f('uNormalScale', m.normalScale);
  phong.i('uUseBump', m.useBump);
  phong.tex('uBumpTex', scene.tex.height, 2);
  phong.f('uBumpStrength', m.bumpStrength);
  phong.i('uShadeMode', m.shadeMode);
  phong.f('uAlpha', m.alpha);
  phong.v3('uEmissive', state.pure ? [0, 0, 0] : m.emissive);
  phong.v2('uUVScale', m.uvScale[0], m.uvScale[1]);
}

function drawObjects(list, selectedId) {
  for (const obj of list) {
    if (!obj.visible) continue;
    if (state.pure && obj.noPure) continue;
    const m = obj.material;
    phong.m4('uModel', obj.model);
    normalMatrix(normalMat, obj.model);
    phong.m3('uNormalMat', normalMat);
    setMaterialUniforms(m);
    phong.f('uSelected', obj.id === selectedId ? 1 : 0);
    gl.bindVertexArray(obj.mesh.vao);
    gl.drawElements(gl.TRIANGLES, obj.mesh.count, gl.UNSIGNED_INT, 0);
  }
}

let time = 0;

function frame(dt) {
  resize();
  const w = canvas.width;
  const h = canvas.height;
  if (w === 0 || h === 0) return;

  if (state.autoRotate) camera.azimuth += dt * 0.25;

  const eye = eyePosition();
  lookAt(view, eye, camera.target, [0, 1, 0]);
  perspective(proj, (state.cameraFov * Math.PI) / 180, w / h, 0.1, 120);
  multiply(viewProj, proj, view);

  shadows.setSize(state.shadow.res);
  if (state.shadow.dirOn) {
    shadows.renderDirectional(LIGHTS.dir, { size: state.shadow.size, near: state.shadow.near, far: state.shadow.far });
  }
  if (state.shadow.pointOn) {
    shadows.renderPoint(LIGHTS.point, { near: LIGHTS.point.near, far: LIGHTS.point.far });
  }

  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.viewport(0, 0, w, h);
  gl.clearColor(0.055, 0.062, 0.078, 1);
  gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  gl.enable(gl.DEPTH_TEST);
  gl.depthFunc(gl.LEQUAL);
  gl.enable(gl.CULL_FACE);
  gl.cullFace(gl.BACK);
  gl.disable(gl.BLEND);

  phong.use();
  phong.m4('uView', view);
  phong.m4('uProj', proj);
  phong.v3('uCamPos', eye);
  phong.i('uAmbientOn', state.ambientOn);
  phong.v3('uAmbientColor', state.ambientColor);
  phong.f('uAmbientStrength', state.ambientStrength);
  phong.i('uDiffuseOn', state.diffuseOn);
  phong.i('uSpecularOn', state.specularOn);
  phong.i('uDirOn', LIGHTS.dir.on);
  const dir = normalize3([0, 0, 0], sub3([0, 0, 0], LIGHTS.dir.target, LIGHTS.dir.position));
  phong.v3('uLightDir', dir);
  phong.v3('uLightColor', LIGHTS.dir.color);
  phong.f('uLightIntensity', state.dirIntensity);
  phong.i('uPointOn', LIGHTS.point.on);
  phong.v3('uPointPos', LIGHTS.point.position);
  phong.v3('uPointColor', LIGHTS.point.color);
  phong.f('uPointIntensity', state.pointIntensity);
  phong.i('uDirShadowOn', state.shadow.dirOn);
  phong.m4('uShadowMat', shadows.shadowMat);
  phong.f('uShadowBias', state.shadow.bias);
  phong.f('uShadowTexel', 1 / state.shadow.res);
  phong.tex('uShadowMap', shadows.dirTexture, 4);
  phong.i('uPointShadowOn', state.shadow.pointOn);
  phong.f('uPointNear', LIGHTS.point.near);
  phong.f('uPointFar', LIGHTS.point.far);
  phong.f('uPointBias', state.shadow.pointBias);
  phong.texCube('uPointShadowMap', shadows.pointTexture, 5);
  phong.texCube('uEnvMap', scene.tex.env, 3);

  const opaque = scene.objects.filter((o) => o.material.alpha >= 0.999);
  const blended = scene.objects.filter((o) => o.material.alpha < 0.999);
  drawObjects(opaque, state.selectedId);

  gl.enable(gl.BLEND);
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
  gl.depthMask(false);
  drawObjects(blended, state.selectedId);
  gl.depthMask(true);
  gl.disable(gl.BLEND);

  const sel = app.selected();
  if (sel && sel.pickable && sel.material.alpha >= 0.999) {
    outline.use();
    outline.m4('uViewProj', viewProj);
    outline.f('uScale', 1.05);
    outline.v4('uColor', [0.18, 0.72, 1.0, 1.0]);
    outline.m4('uModel', sel.model);
    gl.enable(gl.CULL_FACE);
    gl.cullFace(gl.FRONT);
    gl.bindVertexArray(sel.mesh.vao);
    gl.drawElements(gl.TRIANGLES, sel.mesh.count, gl.UNSIGNED_INT, 0);
    gl.cullFace(gl.BACK);
  }

  gl.bindVertexArray(null);
}

let last = performance.now();

function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  time += dt;
  frame(dt);
  requestAnimationFrame(loop);
}

let dragging = false;
let moved = 0;
let lastX = 0;
let lastY = 0;

canvas.addEventListener('pointerdown', (e) => {
  dragging = true;
  moved = 0;
  lastX = e.clientX;
  lastY = e.clientY;
  canvas.setPointerCapture(e.pointerId);
});

canvas.addEventListener('pointermove', (e) => {
  if (!dragging) return;
  const dx = e.clientX - lastX;
  const dy = e.clientY - lastY;
  lastX = e.clientX;
  lastY = e.clientY;
  moved += Math.abs(dx) + Math.abs(dy);
  camera.azimuth -= dx * 0.006;
  camera.elevation = Math.max(0.06, Math.min(1.25, camera.elevation + dy * 0.004));
});

canvas.addEventListener('pointerup', (e) => {
  dragging = false;
  if (moved > 6) return;
  const rect = canvas.getBoundingClientRect();
  const x = (e.clientX - rect.left) * dpr;
  const y = (e.clientY - rect.top) * dpr;
  picker.render(viewProj);
  const id = picker.pick(x, y);
  state.selectedId = id;
  if (ui) ui.rebuildMaterial();
});

canvas.addEventListener('wheel', (e) => {
  e.preventDefault();
  camera.distance = Math.max(5, Math.min(28, camera.distance + e.deltaY * 0.01));
}, { passive: false });

window.addEventListener('resize', resize);
resize();
requestAnimationFrame(loop);
