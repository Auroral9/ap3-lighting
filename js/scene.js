import * as geo from './geometry.js';
import * as textures from './textures.js';
import { createMesh } from './gl.js';
import { compose } from './math.js';

export function defaultMaterial(over = {}) {
  return Object.assign({
    diffuse: [0.82, 0.82, 0.86],
    specular: [1.0, 1.0, 1.0],
    specStrength: 0.5,
    shininess: 64,
    reflectivity: 0.0,
    useTex: 0,
    texKey: 'floor',
    uvScale: [1, 1],
    useNormalMap: 0,
    normalScale: 1.0,
    useBump: 0,
    bumpStrength: 1.0,
    shadeMode: 0,
    alpha: 1.0,
    emissive: [0, 0, 0]
  }, over);
}

export const LIGHTS = {
  dir: {
    position: [-7.5, 10.5, 7.0],
    target: [0.0, 0.8, -1.5],
    color: [1.0, 0.96, 0.88],
    intensity: 1.05,
    on: 1
  },
  point: {
    position: [0.4, 4.0, 1.6],
    color: [1.0, 0.74, 0.46],
    intensity: 2.6,
    on: 1,
    near: 0.5,
    far: 16.0
  }
};

export const DEFAULT_CAMERA = {
  azimuth: -0.05,
  elevation: 0.32,
  distance: 12.8,
  target: [0.0, 1.30, -0.9],
  fov: 40
};

function meshOf(gl, cache, key, build) {
  if (!cache[key]) cache[key] = createMesh(gl, build());
  return cache[key];
}

export function createScene(gl) {
  const cache = {};
  const tex = {
    floor: textures.floorTexture(gl),
    wall: textures.wallTexture(gl),
    crate: textures.crateTexture(gl),
    env: textures.envCubemap(gl)
  };
  const dimple = textures.dimpleMaps(gl);
  tex.normal = dimple.normal;
  tex.height = dimple.height;

  const groundMesh = meshOf(gl, cache, 'ground', () => geo.plane(24, 18, 1, 1));
  const wallMesh = meshOf(gl, cache, 'wall', () => geo.plane(34, 10, 1, 1));
  const sphereMesh = meshOf(gl, cache, 'sphere', () => geo.sphere(1, 64, 48));
  const boxMesh = meshOf(gl, cache, 'box', () => geo.box(1, 1, 1));
  const torusMesh = meshOf(gl, cache, 'torus', () => geo.torus(0.72, 0.24, 96, 48));
  const pedestalMesh = meshOf(gl, cache, 'pedestal', () => geo.cylinder(0.5, 0.72, 40, true));
  const cordMesh = meshOf(gl, cache, 'cord', () => geo.cylinder(0.022, 3.1, 8, false));

  const objects = [];
  let nextId = 1;

  const add = (o) => {
    const model = compose(new Float32Array(16), o.position, o.rx || 0, o.ry || 0, o.rz || 0, 1);
    if (o.scale) {
      const s = o.scale;
      for (let c = 0; c < 3; c++) {
        model[c * 4] *= s;
        model[c * 4 + 1] *= s;
        model[c * 4 + 2] *= s;
      }
    }
    const obj = Object.assign({
      id: nextId++,
      pickable: true,
      castShadow: true,
      visible: true,
      material: defaultMaterial()
    }, o, { model });
    objects.push(obj);
    return obj;
  };

  add({
    name: '地面',
    mesh: groundMesh,
    position: [0, 0, 0],
    material: defaultMaterial({
      diffuse: [0.72, 0.70, 0.66],
      specular: [0.5, 0.5, 0.5],
      specStrength: 0.18,
      shininess: 24,
      useTex: 1,
      texKey: 'floor',
      uvScale: [6, 4.5]
    })
  });

  add({
    name: '背景墙',
    mesh: wallMesh,
    position: [0, 4.0, -8.2],
    rx: Math.PI / 2,
    material: defaultMaterial({
      diffuse: [0.78, 0.74, 0.68],
      specular: [0.3, 0.3, 0.3],
      specStrength: 0.1,
      shininess: 16,
      useTex: 1,
      texKey: 'wall',
      uvScale: [7, 2]
    })
  });

  const pedestalMat = defaultMaterial({
    diffuse: [0.62, 0.62, 0.64],
    specular: [0.7, 0.7, 0.72],
    specStrength: 0.3,
    shininess: 40
  });

  const rows = [
    { x: -4.0, name: '球体 · 无贴图', over: {} },
    { x: -2.8, name: '球体 · 法线贴图', over: { useNormalMap: 1, normalScale: 0.85, uvScale: [1, 1] } },
    { x: -1.6, name: '球体 · 凹凸贴图', over: { useBump: 1, bumpStrength: 0.7, uvScale: [1, 1] } },
    { x: 1.6, name: '球体 · Phong', over: { shadeMode: 0 } },
    { x: 2.8, name: '球体 · Blinn-Phong', over: { shadeMode: 1 } },
    { x: 4.0, name: '球体 · 卡通着色', over: { shadeMode: 2 } }
  ];

  for (const r of rows) {
    add({
      name: '展台',
      mesh: pedestalMesh,
      position: [r.x, 0.36, 1.0],
      pickable: false,
      castShadow: true,
      material: pedestalMat
    });
    add({
      name: r.name,
      mesh: sphereMesh,
      position: [r.x, 1.34, 1.0],
      scale: 0.6,
      material: defaultMaterial(Object.assign({
        diffuse: [0.78, 0.78, 0.80],
        specular: [1, 1, 1],
        specStrength: 0.55,
        shininess: 72
      }, r.over))
    });
  }

  add({
    name: '展台 · 高台',
    mesh: pedestalMesh,
    position: [0, 0.45, -4.2],
    scale: 1.6,
    pickable: false,
    material: pedestalMat
  });

  add({
    name: '铬球 · 环境贴图',
    mesh: sphereMesh,
    position: [0, 1.95, -4.2],
    scale: 1.05,
    material: defaultMaterial({
      diffuse: [0.56, 0.60, 0.66],
      specular: [1, 1, 1],
      specStrength: 1.0,
      shininess: 220,
      reflectivity: 1.0
    })
  });

  add({
    name: '木箱 · 位图纹理',
    mesh: boxMesh,
    position: [-6.0, 0.9, -2.4],
    ry: 0.32,
    scale: 1.8,
    material: defaultMaterial({
      diffuse: [0.92, 0.90, 0.88],
      specular: [0.55, 0.55, 0.5],
      specStrength: 0.25,
      shininess: 30,
      useTex: 1,
      texKey: 'crate',
      uvScale: [1, 1]
    })
  });

  add({
    name: '金环 · 光泽金属',
    mesh: torusMesh,
    position: [0.0, 1.1, -1.6],
    rx: Math.PI / 2,
    scale: 1.15,
    material: defaultMaterial({
      diffuse: [0.88, 0.64, 0.28],
      specular: [1.0, 0.86, 0.55],
      specStrength: 0.85,
      shininess: 150,
      reflectivity: 0.32
    })
  });

  add({
    name: '玻璃立方',
    mesh: boxMesh,
    position: [5.7, 0.72, -2.6],
    ry: -0.36,
    scale: 1.35,
    castShadow: false,
    material: defaultMaterial({
      diffuse: [0.36, 0.56, 0.62],
      specular: [1, 1, 1],
      specStrength: 1.15,
      shininess: 200,
      reflectivity: 0.5,
      alpha: 0.52
    })
  });

  add({
    name: '吊线',
    mesh: cordMesh,
    noPure: true,
    position: [LIGHTS.point.position[0], LIGHTS.point.position[1] + 1.55, LIGHTS.point.position[2]],
    pickable: false,
    castShadow: false,
    material: defaultMaterial({ diffuse: [0.16, 0.16, 0.18], specStrength: 0.2, shininess: 20 })
  });

  add({
    name: '点光源标记',
    mesh: sphereMesh,
    noPure: true,
    position: [LIGHTS.point.position[0], LIGHTS.point.position[1], LIGHTS.point.position[2]],
    scale: 0.16,
    pickable: false,
    castShadow: false,
    material: defaultMaterial({
      diffuse: [1.0, 0.86, 0.66],
      specStrength: 0,
      emissive: [1.0, 0.82, 0.55]
    })
  });

  return { objects, tex };
}
