function el(tag, cls, text) {
  const node = document.createElement(tag);
 if (cls) node.className = cls;
  if (text !== undefined) node.textContent = text;
  return node;
}

function hexToRgb(hex) {
  const v = parseInt(hex.slice(1), 16);
  return [((v >> 16) & 255) / 255, ((v >> 8) & 255) / 255, (v & 255) / 255];
}

function rgbToHex(rgb) {
  const c = (v) => Math.round(Math.min(1, Math.max(0, v)) * 255).toString(16).padStart(2, '0');
  return '#' + c(rgb[0]) + c(rgb[1]) + c(rgb[2]);
}

function section(parent, title) {
  const box = el('section', 'panel-section');
  box.appendChild(el('h2', 'section-title', title));
  parent.appendChild(box);
  return box;
}

function row(parent, label) {
  const r = el('div', 'row');
  r.appendChild(el('span', 'row-label', label));
  parent.appendChild(r);
  return r;
}

function slider(parent, opt) {
  const r = row(parent, opt.label);
  const input = el('input', 'range');
  input.type = 'range';
  input.min = opt.min;
  input.max = opt.max;
  input.step = opt.step === undefined ? 0.01 : opt.step;
  input.value = opt.value;
  const val = el('span', 'row-value', opt.format ? opt.format(Number(opt.value)) : Number(opt.value).toFixed(2));
  input.addEventListener('input', () => {
    const v = Number(input.value);
    val.textContent = opt.format ? opt.format(v) : v.toFixed(2);
    opt.onInput(v);
  });
  r.appendChild(input);
  r.appendChild(val);
  return {
    set(v) {
      input.value = v;
      val.textContent = opt.format ? opt.format(v) : Number(v).toFixed(2);
    }
  };
}

function toggle(parent, opt) {
  const r = row(parent, opt.label);
  const input = el('input', 'checkbox');
  input.type = 'checkbox';
  input.checked = !!opt.value;
  input.addEventListener('change', () => opt.onChange(input.checked));
  r.appendChild(input);
  return input;
}

function colorRow(parent, opt) {
  const r = row(parent, opt.label);
  const input = el('input', 'color');
  input.type = 'color';
  input.value = rgbToHex(opt.value);
  input.addEventListener('input', () => opt.onChange(hexToRgb(input.value)));
  r.appendChild(input);
  return input;
}

function dropdown(parent, opt) {
  const r = row(parent, opt.label);
  const select = el('select', 'select');
  for (const item of opt.options) {
    const o = el('option', null, item.label);
    o.value = String(item.value);
    if (item.value === opt.value) o.selected = true;
    select.appendChild(o);
  }
  select.addEventListener('change', () => opt.onChange(Number(select.value)));
  r.appendChild(select);
  return select;
}

export function buildUI(root, app) {
  const state = app.state;
  const shadows = app.shadows;

  const head = el('div', 'panel-head');
  head.appendChild(el('h1', null, 'AP3 · 光照与纹理'));
  head.appendChild(el('p', 'panel-sub', 'WebGL 2.0 / 手写 Phong 着色器'));
  root.appendChild(head);

  const light = section(root, '光照三分量');
  toggle(light, {
    label: '环境光 Ambient',
    value: state.ambientOn,
    onChange: (v) => { state.ambientOn = v ? 1 : 0; }
  });
  toggle(light, {
    label: '漫反射 Diffuse',
    value: state.diffuseOn,
    onChange: (v) => { state.diffuseOn = v ? 1 : 0; }
  });
  toggle(light, {
    label: '镜面反射 Specular',
    value: state.specularOn,
    onChange: (v) => { state.specularOn = v ? 1 : 0; }
  });
  const ambientStrength = slider(light, {
    label: '环境光强度 ka',
    min: 0, max: 1.5, step: 0.01, value: state.ambientStrength,
    onInput: (v) => { state.ambientStrength = v; }
  });
  const dirIntensity = slider(light, {
    label: '方向光强度',
    min: 0, max: 3, step: 0.01, value: state.dirIntensity,
    onInput: (v) => { state.dirIntensity = v; }
  });
  const pointIntensity = slider(light, {
    label: '点光源强度',
    min: 0, max: 8, step: 0.05, value: state.pointIntensity,
    onInput: (v) => { state.pointIntensity = v; }
  });

  const shadowSection = section(root, '阴影贴图');
  toggle(shadowSection, {
    label: '方向光阴影',
    value: state.shadow.dirOn,
    onChange: (v) => { state.shadow.dirOn = v ? 1 : 0; }
  });
  dropdown(shadowSection, {
    label: '阴影贴图分辨率',
    value: state.shadow.res,
    options: [
      { label: '512', value: 512 },
      { label: '1024', value: 1024 },
      { label: '2048', value: 2048 },
      { label: '4096', value: 4096 }
    ],
    onChange: (v) => { state.shadow.res = v; shadows.setSize(v); }
  });
  slider(shadowSection, {
    label: '阴影相机尺寸',
    min: 6, max: 34, step: 0.5, value: state.shadow.size,
    onInput: (v) => { state.shadow.size = v; }
  });
  slider(shadowSection, {
    label: '相机近平面',
    min: 0.5, max: 8, step: 0.1, value: state.shadow.near,
    onInput: (v) => { state.shadow.near = v; }
  });
  slider(shadowSection, {
    label: '相机远平面',
    min: 15, max: 60, step: 0.5, value: state.shadow.far,
    onInput: (v) => { state.shadow.far = v; }
  });
  slider(shadowSection, {
    label: '深度偏移 bias',
    min: 0, max: 0.01, step: 0.0002, value: state.shadow.bias,
    format: (v) => v.toFixed(4),
    onInput: (v) => { state.shadow.bias = v; }
  });
  toggle(shadowSection, {
    label: '点光源立方体阴影',
    value: state.shadow.pointOn,
    onChange: (v) => { state.shadow.pointOn = v ? 1 : 0; }
  });
  slider(shadowSection, {
    label: '点光阴影偏移',
    min: 0, max: 0.02, step: 0.0005, value: state.shadow.pointBias,
    format: (v) => v.toFixed(4),
    onInput: (v) => { state.shadow.pointBias = v; }
  });

  const materialSection = section(root, '材质 · 选中物体');
  const nameBox = el('div', 'selected-name', '未选中');
  materialSection.appendChild(nameBox);
  const materialBody = el('div', 'material-body');
  materialSection.appendChild(materialBody);

  const rebuildMaterial = () => {
    materialBody.innerHTML = '';
    const obj = app.selected();
    if (!obj) {
      nameBox.textContent = '点击场景中的物体';
      materialBody.appendChild(el('p', 'panel-hint', '拾取后会切换为该物体的材质参数。'));
      return;
    }
    const m = obj.material;
    nameBox.textContent = obj.name;

    dropdown(materialBody, {
      label: '着色模型',
      value: m.shadeMode,
      options: [
        { label: 'Phong', value: 0 },
        { label: 'Blinn-Phong', value: 1 },
        { label: '卡通 Toon', value: 2 }
      ],
      onChange: (v) => { m.shadeMode = v; }
    });
    colorRow(materialBody, {
      label: '漫反射颜色 kd',
      value: m.diffuse,
      onChange: (v) => { m.diffuse = v; }
    });
    colorRow(materialBody, {
      label: '镜面颜色 ks',
      value: m.specular,
      onChange: (v) => { m.specular = v; }
    });
    slider(materialBody, {
      label: '镜面强度',
      min: 0, max: 2, step: 0.01, value: m.specStrength,
      onInput: (v) => { m.specStrength = v; }
    });
    slider(materialBody, {
      label: '高光指数 n',
      min: 2, max: 256, step: 1, value: m.shininess,
      format: (v) => v.toFixed(0),
      onInput: (v) => { m.shininess = v; }
    });
    slider(materialBody, {
      label: '环境反射率',
      min: 0, max: 1, step: 0.01, value: m.reflectivity,
      onInput: (v) => { m.reflectivity = v; }
    });
    toggle(materialBody, {
      label: '位图纹理',
      value: m.useTex,
      onChange: (v) => { m.useTex = v ? 1 : 0; }
    });
    toggle(materialBody, {
      label: '法线贴图',
      value: m.useNormalMap,
      onChange: (v) => { m.useNormalMap = v ? 1 : 0; if (v) m.useBump = 0; rebuildMaterial(); }
    });
    toggle(materialBody, {
      label: '凹凸贴图',
      value: m.useBump,
      onChange: (v) => { m.useBump = v ? 1 : 0; if (v) m.useNormalMap = 0; rebuildMaterial(); }
    });
    slider(materialBody, {
      label: '法线/凹凸强度',
      min: 0, max: 3, step: 0.01,
      value: m.useBump ? m.bumpStrength : m.normalScale,
      onInput: (v) => {
        if (m.useBump) m.bumpStrength = v; else m.normalScale = v;
      }
    });
    slider(materialBody, {
      label: '不透明度',
      min: 0.1, max: 1, step: 0.01, value: m.alpha,
      onInput: (v) => { m.alpha = v; }
    });
  };

  const cameraSection = section(root, '相机');
  slider(cameraSection, {
    label: '视场角 FOV',
    min: 25, max: 70, step: 1, value: state.cameraFov,
    format: (v) => v.toFixed(0) + '°',
    onInput: (v) => { state.cameraFov = v; }
  });
  toggle(cameraSection, {
    label: '场景自动旋转',
    value: state.autoRotate,
    onChange: (v) => { state.autoRotate = v; }
  });

  const foot = el('div', 'panel-foot');
  foot.appendChild(el('p', 'panel-hint', '拖拽旋转视角 · 滚轮缩放 · 单击物体高亮并切换参数'));
  root.appendChild(foot);

  rebuildMaterial();
  app.onSelectionChange = rebuildMaterial;

  return {
    rebuildMaterial,
    syncLight() {
      ambientStrength.set(state.ambientStrength);
      dirIntensity.set(state.dirIntensity);
      pointIntensity.set(state.pointIntensity);
    }
  };
}
