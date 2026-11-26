import * as geo from './geometry.js';
import * as textures from './textures.js';
import { createMesh } from './gl.js';
import { compose } from './math.js';

export function defaultMaterial(over = {}) {
  return Object.assign({
    diffuse: [0.82, 0.82, 0.86],
    specular: [1.0, 1.0, 1.0],
    specStrength: 0.4,
    shininess: 48,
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
    position: [-1.2, 6.4, 7.8],
    target: [0.35, 0.6, -2.2],
    color: [1.0, 0.96, 0.88],
    intensity: 1.1,
    on: 1
  },
  point: {
    position: [-3.3, 1.42, -0.6],
    color: [1.0, 0.78, 0.5],
    intensity: 2.6,
    on: 1,
    near: 0.4,
    far: 12.0
  }
};

export const DEFAULT_CAMERA = {
  azimuth: 0.04,
  elevation: 0.14,
  distance: 5.7,
  target: [0.15, 1.15, -2.0],
  fov: 55
};

function meshOf(gl, cache, key, build) {
  if (!cache[key]) cache[key] = createMesh(gl, build());
  return cache[key];
}

export function createScene(gl) {
  const cache = {};
  const tex = {
    floor: textures.woodFloor(gl),
    wall: textures.plasterWall(gl),
    rug: textures.rugTexture(gl),
    painting: textures.paintingTexture(gl),
    fabric: textures.fabricTexture(gl),
    env: textures.envCubemap(gl)
  };
  const wrinkle = textures.wrinkleMaps(gl);
  tex.normal = wrinkle.normal;
  tex.height = wrinkle.height;

  const meshOfBox = (w, h, d) => meshOf(gl, cache, `b${w}_${h}_${d}`, () => geo.box(w, h, d));
  const meshOfCyl = (r, h, s, c) => meshOf(gl, cache, `c${r}_${h}_${s}_${c}`, () => geo.cylinder(r, h, s, c));
  const meshOfPlane = (w, d) => meshOf(gl, cache, `p${w}_${d}`, () => geo.plane(w, d, 1, 1));

  const objects = [];
  let nextId = 1;

  const add = (o) => {
    const model = compose(new Float32Array(16), o.position, o.rx || 0, o.ry || 0, o.rz || 0, 1);
    if (o.scale) {
      const sc = o.scale;
      for (let c = 0; c < 3; c++) {
        model[c * 4] *= sc;
        model[c * 4 + 1] *= sc;
        model[c * 4 + 2] *= sc;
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

  const woodMat = defaultMaterial({
    diffuse: [0.86, 0.78, 0.68],
    specular: [0.65, 0.62, 0.58],
    specStrength: 0.3,
    shininess: 30,
    useTex: 1,
    texKey: 'floor',
    uvScale: [2.6, 2.0]
  });

  const plasterMat = defaultMaterial({
    diffuse: [0.88, 0.85, 0.79],
    specular: [0.25, 0.25, 0.25],
    specStrength: 0.06,
    shininess: 12,
    useTex: 1,
    texKey: 'wall',
    uvScale: [2.2, 1.0]
  });

  add({ name: '地板', mesh: meshOfPlane(8, 6), position: [0, 0, -1.5], material: woodMat });

  add({
    name: '后墙',
    mesh: meshOfPlane(8, 3.1),
    position: [0, 1.55, -4.5],
    rx: Math.PI / 2,
    material: defaultMaterial(Object.assign({}, plasterMat, { uvScale: [2.4, 1.0] }))
  });

  add({
    name: '左墙',
    mesh: meshOfPlane(3.1, 6),
    position: [-4, 1.55, -1.5],
    rz: -Math.PI / 2,
    material: defaultMaterial(Object.assign({}, plasterMat, { uvScale: [1.0, 1.8] }))
  });

  add({
    name: '右墙',
    mesh: meshOfPlane(3.1, 6),
    position: [4, 1.55, -1.5],
    rz: Math.PI / 2,
    material: defaultMaterial(Object.assign({}, plasterMat, { uvScale: [1.0, 1.8] }))
  });

  add({
    name: '天花板',
    mesh: meshOfPlane(8, 6),
    position: [0, 3.1, -1.5],
    rx: Math.PI,
    pickable: false,
    castShadow: false,
    material: defaultMaterial({
      diffuse: [0.86, 0.84, 0.8],
      specular: [0.2, 0.2, 0.2],
      specStrength: 0.04,
      shininess: 10,
      useTex: 1,
      texKey: 'wall',
      uvScale: [2.4, 1.8]
    })
  });

  add({
    name: '窗',
    mesh: meshOfPlane(1.5, 1.05),
    position: [-2.0, 1.95, -4.47],
    rx: Math.PI / 2,
    pickable: false,
    castShadow: false,
    noPure: true,
    material: defaultMaterial({
      diffuse: [0.9, 0.88, 0.8],
      specStrength: 0,
      emissive: [0.82, 0.78, 0.68]
    })
  });

  const frameMat = defaultMaterial({ diffuse: [0.9, 0.9, 0.88], specStrength: 0.35, shininess: 40 });
  add({ name: '窗框', mesh: meshOfBox(1.72, 0.07, 0.07), position: [-2.0, 2.5, -4.42], pickable: false, material: frameMat });
  add({ name: '窗框', mesh: meshOfBox(1.72, 0.07, 0.07), position: [-2.0, 1.4, -4.42], pickable: false, material: frameMat });
  
  add({ name: '窗框', mesh: meshOfBox(0.07, 1.17, 0.07), position: [-2.77, 1.95, -4.42], pickable: false, material: frameMat });
  add({ name: '窗框', mesh: meshOfBox(0.07, 1.17, 0.07), position: [-1.23, 1.95, -4.42], pickable: false, material: frameMat });
  add({ name: '窗框', mesh: meshOfBox(1.72, 0.05, 0.07), position: [-2.0, 1.95, -4.42], pickable: false, material: frameMat });

  add({
    name: '挂画',
    mesh: meshOfPlane(1.16, 0.86),
    position: [1.55, 1.86, -4.46],
    rx: Math.PI / 2,
    material: defaultMaterial({
      diffuse: [0.9, 0.88, 0.86],
      specular: [0.4, 0.4, 0.4],
      specStrength: 0.18,
      shininess: 26,
      useTex: 1,
      texKey: 'painting',
      uvScale: [1, 1]
    })
  });

  const fabricMat = defaultMaterial({
    diffuse: [0.56, 0.62, 0.66],
    specular: [0.35, 0.36, 0.38],
    specStrength: 0.12,
    shininess: 18,
    useTex: 1,
    texKey: 'fabric',
    uvScale: [2, 2]
  });

  add({ name: '沙发座', mesh: meshOfBox(2.4, 0.42, 0.95), position: [-2.0, 0.21, -3.5], material: fabricMat });
  add({ name: '沙发靠背', mesh: meshOfBox(2.4, 0.58, 0.2), position: [-2.0, 0.69, -3.88], material: fabricMat });
  add({ name: '沙发扶手', mesh: meshOfBox(0.2, 0.62, 0.95), position: [-3.1, 0.31, -3.5], material: fabricMat });
  add({ name: '沙发扶手', mesh: meshOfBox(0.2, 0.62, 0.95), position: [-0.9, 0.31, -3.5], material: fabricMat });

  const cushionMat = defaultMaterial({
    diffuse: [0.78, 0.74, 0.68],
    specular: [0.4, 0.4, 0.4],
    specStrength: 0.09,
    shininess: 18,
    useTex: 1,
    texKey: 'fabric',
    uvScale: [1, 1]
  });

  const cushionMesh = meshOfBox(0.62, 0.17, 0.78);
  add({ name: '坐垫 · 无贴图', mesh: cushionMesh, position: [-2.6, 0.512, -3.52], material: cushionMat });
  add({
    name: '坐垫 · 法线贴图',
    mesh: cushionMesh,
    position: [-2.0, 0.512, -3.52],
    material: defaultMaterial(Object.assign({}, cushionMat, { useNormalMap: 1, normalScale: 1.6, uvScale: [1.25, 1.0] }))
  });
  add({
    name: '坐垫 · 凹凸贴图',
    mesh: cushionMesh,
    position: [-1.4, 0.512, -3.52],
    material: defaultMaterial(Object.assign({}, cushionMat, { useBump: 1, bumpStrength: 0.26, uvScale: [1.25, 1.0] }))
  });

  add({
    name: '茶几面',
    mesh: meshOfBox(1.9, 0.07, 1.0),
    position: [0.55, 0.43, -1.95],
    material: defaultMaterial({
      diffuse: [0.62, 0.44, 0.3],
      specular: [0.7, 0.68, 0.64],
      specStrength: 0.42,
      shininess: 56
    })
  });

  const legMat = defaultMaterial({ diffuse: [0.36, 0.26, 0.19], specStrength: 0.22, shininess: 34 });
  const legMesh = meshOfCyl(0.035, 0.43, 12, true);
  for (const dx of [-0.82, 0.82]) {
    for (const dz of [-0.42, 0.42]) {
      add({ name: '茶几腿', mesh: legMesh, position: [0.55 + dx, 0.215, -1.95 + dz], pickable: false, material: legMat });
    }
  }

  add({
    name: '地毯',
    mesh: meshOfPlane(4.4, 3.0),
    position: [0.1, 0.014, -2.15],
    castShadow: false,
    material: defaultMaterial({
      diffuse: [0.74, 0.62, 0.58],
      specular: [0.2, 0.2, 0.2],
      specStrength: 0.05,
      shininess: 10,
      useTex: 1,
      texKey: 'rug',
      uvScale: [1, 1]
    })
  });

  const cupMat = defaultMaterial({
    diffuse: [0.92, 0.9, 0.88],
    specular: [1, 1, 1],
    specStrength: 0.6,
    shininess: 90,
    uvScale: [1, 1]
  });
  const cupMesh = meshOfCyl(0.075, 0.19, 24, true);

  add({ name: '杯子 · Phong', mesh: cupMesh, position: [0.02, 0.56, -1.72], material: defaultMaterial(Object.assign({}, cupMat, { shadeMode: 0 })) });
  add({ name: '杯子 · Blinn-Phong', mesh: cupMesh, position: [0.47, 0.56, -1.72], material: defaultMaterial(Object.assign({}, cupMat, { shadeMode: 1 })) });
  add({ name: '杯子 · 卡通', mesh: cupMesh, position: [0.92, 0.56, -1.72], material: defaultMaterial(Object.assign({}, cupMat, { shadeMode: 2 })) });

  add({
    name: '陶瓶',
    mesh: meshOfCyl(0.15, 0.5, 32, true),
    position: [1.33, 0.715, -2.12],
    material: defaultMaterial({
      diffuse: [0.62, 0.36, 0.26],
      specular: [0.9, 0.86, 0.8],
      specStrength: 0.35,
      shininess: 48
    })
  });

  add({
    name: '镜面球',
    mesh: meshOf(gl, cache, 'orb', () => geo.sphere(1, 64, 48)),
    position: [0.62, 0.625, -2.16],
    scale: 0.16,
    material: defaultMaterial({
      diffuse: [0.34, 0.36, 0.4],
      specular: [1, 1, 1],
      specStrength: 1.0,
      shininess: 240,
      reflectivity: 1.0
    })
  });

  add({
    name: '玻璃碗',
    mesh: meshOfCyl(0.11, 0.2, 24, true),
    position: [-0.28, 0.565, -2.2],
    castShadow: false,
    material: defaultMaterial({
      diffuse: [0.3, 0.52, 0.56],
      specular: [1, 1, 1],
      specStrength: 0.9,
      shininess: 180,
      reflectivity: 0.45,
      alpha: 0.5,
      uvScale: [1, 1]
    })
  });

  const shelfMat = defaultMaterial({
    diffuse: [0.58, 0.42, 0.3],
    specular: [0.5, 0.5, 0.5],
    specStrength: 0.25,
    shininess: 40
  });

  add({ name: '书架侧板', mesh: meshOfBox(0.34, 2.1, 0.04), position: [3.52, 1.05, -3.32], pickable: false, material: shelfMat });
  add({ name: '书架侧板', mesh: meshOfBox(0.34, 2.1, 0.04), position: [3.52, 1.05, -1.9], pickable: false, material: shelfMat });
  

  const shelfMesh = meshOfBox(0.34, 0.035, 1.34);
  const shelfY = [0.32, 0.86, 1.4, 1.84];
  for (const y of shelfY) {
    add({ name: '书架隔板', mesh: shelfMesh, position: [3.52, y, -2.61], pickable: false, material: shelfMat });
  }

  const bookColors = [
    [0.52, 0.18, 0.16], [0.18, 0.3, 0.42], [0.78, 0.68, 0.44], [0.26, 0.36, 0.24],
    [0.7, 0.3, 0.24], [0.2, 0.24, 0.3], [0.82, 0.76, 0.62], [0.36, 0.22, 0.34],
    [0.46, 0.5, 0.58], [0.66, 0.52, 0.36], [0.24, 0.42, 0.4], [0.6, 0.44, 0.5]
  ];
  let bi = 0;
  for (const row of shelfY) {
    if (row > 1.5) continue;
    let z = -3.2;
    while (z < -2.02) {
      const b = bookColors[bi % bookColors.length];
      const bw = 0.11 + ((bi * 7) % 5) * 0.022;
      const bh = 0.22 + ((bi * 5) % 4) * 0.016;
      add({
        name: '书',
        mesh: meshOfBox(0.19, bh, bw),
        position: [3.52, row + 0.0175 + bh / 2, z + bw / 2],
        ry: bi % 4 === 0 ? 0.05 : 0,
        material: defaultMaterial({ diffuse: b, specStrength: 0.18, shininess: 30 })
      });
      z += bw + 0.03;
      bi++;
    }
  }

  const brassMat = defaultMaterial({
    diffuse: [0.5, 0.42, 0.3],
    specular: [1, 0.94, 0.78],
    specStrength: 0.8,
    shininess: 120,
    reflectivity: 0.25
  });

  add({ name: '落地灯底座', mesh: meshOfCyl(0.2, 0.05, 24, true), position: [-3.3, 0.025, -0.6], pickable: false, material: brassMat });
  add({ name: '落地灯杆', mesh: meshOfCyl(0.025, 1.35, 12, false), position: [-3.3, 0.7, -0.6], pickable: false, castShadow: false, material: brassMat });

  add({
    name: '灯罩',
    mesh: meshOf(gl, cache, 'lampshade', () => geo.cone(0.33, 0.34, 28)),
    position: [-3.3, 1.55, -0.6],
    pickable: false,
    castShadow: false,
    material: defaultMaterial({
      diffuse: [0.97, 0.94, 0.88],
      specular: [0.45, 0.42, 0.36],
      specStrength: 0.2,
      shininess: 26,
      alpha: 1.0
    })
  });

  add({
    name: '灯泡',
    mesh: meshOf(gl, cache, 'bulb', () => geo.sphere(1, 20, 14)),
    position: [-3.3, 1.44, -0.6],
    scale: 0.055,
    pickable: false,
    castShadow: false,
    noPure: true,
    material: defaultMaterial({
      diffuse: [1.0, 0.9, 0.7],
      specStrength: 0,
      emissive: [1.0, 0.86, 0.6]
    })
  });

  return { objects, tex };
}
