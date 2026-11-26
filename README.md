# AP3 · 光照与纹理场景

原生 WebGL 2.0 + GLSL ES 3.00 实现，无构建步骤、无第三方库。一个砖墙庭院/展厅场景里放了 10 个可交互物体，光源为方向光 + 点光源，实现了手写 Phong 三分量、位图纹理、立方体环境贴图、两遍阴影贴图与颜色编码拾取。

- 在线运行：https://auroral9.github.io/ap3-lighting/
- 本地运行：见下方「运行方式」
- 截图与示意图：`docs/`

![总览](docs/05-overview.png)

## 运行方式

需要支持 WebGL 2.0 的浏览器（Chrome / Edge / Firefox 均可）。项目使用 ES Module，必须通过 HTTP 打开，直接双击 `index.html` 会被浏览器的同源策略拦住：

```bash
cd ap3-lighting
python3 -m http.server 8080
# 或 npx serve .
# 然后浏览器访问 http://localhost:8080
```

## 目录结构

```
ap3-lighting/
├── index.html            页面骨架 + WebGL 失败提示
├── css/style.css         画布与右侧参数面板样式
├── js/
│   ├── math.js           mat4/vec3、透视/正交/lookAt、法线矩阵
│   ├── geometry.js       平面/立方体/球/圆柱/圆环生成，切线计算，绕序校正
│   ├── textures.js       程序化位图、法线图、高度图、cubemap 环境贴图
│   ├── shaders.js        全部 GLSL：Phong、深度、拾取、描边
│   ├── gl.js             着色器编译、Program 封装、VAO、FBO、深度纹理
│   ├── scene.js          场景布置、材质默认值、光源参数
│   ├── shadow.js         方向光 + 点光阴影两遍渲染
│   ├── picking.js        颜色编码拾取（离屏 FBO + readPixels）
│   ├── ui.js             参数面板生成与选中材质联动
│   └── main.js           主循环、相机控制、事件、URL 调试参数
└── docs/                 截图与 UV / 阴影示意图
```

## 必做项对照

| 要求 | 实现 |
| --- | --- |
| ≥5 个物体、≥2 种光源、地面接收阴影 | 地面、砖墙、木箱、铬球、金环、玻璃立方、6 个展示球（共 12 个物体）；方向光 + 点光；`js/scene.js` |
| 手写 Phong，四个参数 uniform + 面板实时调节 | `js/shaders.js` 的 `phongFS`，`uAmbient* / uDiffuseColor / uSpecStrength / uShininess`，面板“材质 · 选中物体” |
| 三分量独立开关 + 四种组合截图 | 面板三个复选框；`docs/01~04` |
| 位图纹理（texImage2D + UV attribute + 采样） | 木箱与地面，`js/textures.js` + `texImage2D`，UV 数据流见 `docs/uv-flow.svg` |
| 立方体环境贴图 | 铬球，`reflectivity = 1.0`，`js/textures.js` 生成 6 面 |
| 阴影贴图两遍 + 参数可调 | `js/shadow.js`，面板可调分辨率/视锥尺寸/近远平面/bias |
| 拾取调参 + 高亮 | 颜色编码拾取 + 描边 + 边缘高光，面板切换为该物体材质 |
| 选做 | E1 法线/凹凸、E2 点光立方体阴影 + 透明、E3 Blinn-Phong + 卡通，全部实现 |

## 一、Phong 三分量

单个光源的求和式（`js/shaders.js`）：

```
I = ka·Ia·albedo                               环境项，与法线无关
  + kd·albedo·(N·L)·shadow                     漫反射项
  + ks·(R·V)^n·shadow                          镜面项（Phong）
```

其中 `albedo = uDiffuseColor * (useTex ? texture(uTex, vUV) : 1)`。Blinn-Phong 变体只把 `(R·V)^n` 换成 `(N·H)^n`，`H = normalize(L + V)`；高光指数相同时高光斑更小更亮。

点光源没有恒定的 `L`：每次逐片元算 `L = normalize(uPointPos - worldPos)`，强度按 `1/(1+0.09·d²)` 衰减，因此地面能看到一圈随距离变暗的光斑。

暴露的 uniform：

| uniform | 含义 | 面板项 |
| --- | --- | --- |
| `uAmbientOn / uAmbientStrength / uAmbientColor` | 环境光开关、ka、Ia | 环境光 Ambient、环境光强度 ka |
| `uDiffuseOn / uDiffuseColor` | 漫反射开关、kd | 漫反射 Diffuse、漫反射颜色 kd |
| `uSpecularOn / uSpecStrength / uSpecularColor / uShininess` | 镜面开关、ks、n | 镜面反射 Specular、镜面强度、高光指数 n |
| `uShadeMode` | 0 Phong / 1 Blinn / 2 Toon | 着色模型（每个物体独立） |

### 四种组合

四张图使用同一相机、同一组参数，仅切换三个开关。截图时用 `?pure=1` 关闭了环境贴图反射与自发光，否则铬球会一直反射 cubemap，干扰“只看三分量”的判断。

**只开环境光**：整幅图是平的，物体只有轮廓没有体积，也没有阴影——环境项是常数，与法线无关。

![只开环境光](docs/01-ambient.png)

**只开漫反射**：出现明暗交界线，球体有体积感，地面有投影；但转向光源的亮面没有高光点。

![只开漫反射](docs/02-diffuse.png)

**只开镜面**：几乎全黑，只剩下高光斑与金属环上的金色反光条——镜面项只在反射方向附近有能量。为了让高光形状看得清，这一张把 `ks` 提到 1.8、`n` 降到 20（其余三张是默认的 0.5 / 64），所以高光比正常参数下更大更圆。

![只开镜面](docs/03-specular.png)

**全开**：三项叠加，体积、高光、阴影同时存在。

![全开](docs/04-all.png)

## 二、位图纹理与 UV

木箱是纹理演示对象：几何体每个面单独生成 4 个顶点，UV 固定为 `(0,0)-(1,1)` 的正方形展开，六个面共用同一张 512×512 棋盘纹理，所以每个面都能看到完整的 `U (0.0 → 1.0)` / `V (0.0 → 1.0)` 刻度。

![UV 数据流](docs/uv-flow.svg)

链路分四段：

1. **顶点数据**：`geometry.js` 生成 `uv` 数组，作为 `layout(location = 2) in vec2 aUV` 上传到 VAO。
2. **顶点着色器**：`vUV = aUV * uUVScale`，地面靠 `uUVScale` 把 1 张纹理重复成 6×4.5 块。
3. **光栅化**：三角形内部逐片元插值，得到每个像素自己的 `uv`。
4. **片元采样**：`texture(uTex, vUV)` 取回纹素，乘上 `kd` 作为 `albedo` 进入 Phong 求和。

位图不是从文件读的，而是 canvas 画完直接上传：

```js
gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
gl.generateMipmap(gl.TEXTURE_2D);
```

`UNPACK_FLIP_Y_WEBGL` 让 canvas 的顶行对应 `v = 1`，和 GLSL 的纹理坐标方向一致；`REPEAT` + `LINEAR_MIPMAP_LINEAR` 让远处地面不出现摩尔纹。木箱用 `CLAMP_TO_EDGE`，避免刻度数字在边缘被拉伸。

## 三、立方体环境贴图

铬球 `reflectivity = 1.0`，几乎完全由反射决定颜色：

```glsl
vec3 R = reflect(-V, N);              // V 是表面指向相机，入射方向取 -V
vec3 env = texture(uEnvMap, R).rgb;
float k = uReflectivity * (0.9 + 0.45 * fres);   // 掠射角略增强，模拟菲涅耳
col = mix(col, env, clamp(k, 0.0, 1.0));
```

环境贴图不是外部 HDR，而是按立方体六个面的方向逐个像素生成：以面编号 + 像素坐标还原单位方向向量，再按方向判断天空/地面，叠加太阳圆盘、软光条和几扇“窗户”的柔和矩形高光。天空（`dy > 0`）从地平线的近白色渐变到天顶的深蓝，地面（`dy < 0`）从暖灰过渡到深棕，中间有一条水平亮带——所以铬球上能看到清晰的水平“地平线”和窗户亮斑，用来看反射方向是否正确。

## 四、阴影贴图：两遍渲染

![阴影两遍原理](docs/shadow-two-pass.svg)

**第一遍**：把光源当相机。方向光用正交投影（视锥尺寸、近远平面可调），点光用 6 个 90° 透视相机分别看向 ±X ±Y ±Z。这一遍只绑定 `DEPTH_ATTACHMENT`，用最简的 `depthVS` 把 `gl_Position = lightVP * model * position` 写进 `DEPTH_COMPONENT24` 纹理，没有任何光照计算。为了减少自阴影，这一遍剔除正面（`gl.cullFace(gl.FRONT)`）。

**第二遍**：正常渲染。片元着色器把世界坐标乘上 `shadowMat = 偏移矩阵 · lightProj · lightView` 得到 `[0,1]³` 的纹理坐标，取出该点的光源深度，与自己的深度减 `bias` 比较，再取 3×3 邻域平均（PCF）得到 `shadow ∈ [0,1]`，只乘到漫反射与镜面项——环境项不受阴影影响。

点光无法用一张平面深度图，改用立方体深度纹理；比较时不能用 `z`，而要用径向距离，参考深度按透视投影公式算：

```
ref = 0.5·(f+n)/(f−n) + 0.5 − f·n/((f−n)·dist)
```

面板把三个易出问题的参数都暴露出来：

- **阴影贴图分辨率 512 / 1024 / 2048 / 4096**：调小能看到锯齿变明显（下图 512 与 2048 的对比）。
- **阴影相机尺寸 / 近远平面**：视锥包不住场景会截断阴影；范围过大则一个 texel 覆盖更大面积，边缘变粗。
- **深度偏移 bias**：太小出现阴影痤疮（球体表面出现条纹斑点），太大阴影与物体分离（peter-panning）。

下图是同一机位、同一帧的 2048 与 512 两张截图，裁了球体与展台接触阴影的区域放大 2.6 倍并排：512 那张的阴影边界能数出阶梯，展台侧壁还有零散的自阴影斑点，2048 基本平滑。

![阴影分辨率对比](docs/10-shadow-resolution.png)

## 五、拾取与参数联动

用颜色编码拾取（教材 3.9 的离屏方案），不用射线求交：

1. 每个可拾取物体分配一个唯一 id，渲染到一张与画布同尺寸的离屏 FBO，片元颜色直接写 `(id & 255, id >> 8, 0)`。
2. 鼠标抬起时（拖动距离小于 6px 才算点击）在该 FBO 上用 `readPixels` 读 1×1 像素，反解出 id。
3. 命中后 `state.selectedId` 更新，右侧面板重建成该物体的材质控件（漫反射色、镜面色、ks、n、反射率、纹理/法线/凹凸开关、透明度、着色模型）。
4. 高亮用两条线索：几何描边（把模型放大 1.05 倍、剔除正面、用纯色画一遍，形成外轮廓）与着色器里的边缘光项 `rim = (1 - N·V)^2`。

操作：**左键拖拽旋转视角、滚轮缩放、单击物体高亮并切换参数**；点击空白处取消选中。

![拾取高亮](docs/06-pick.png)

## 六、选做

### E1 法线贴图 / 凹凸贴图对比

左三球：无贴图 / 法线贴图 / 凹凸贴图，使用同一张程序化“凹坑”高度图。

- 法线贴图：预先把高度场的梯度编码成 RGB（`n = normalize(-dh/du, -dh/dv, 1)`），片元里解码后按切线基 `(T, B, N)` 旋转到世界空间，直接替换法线。
- 凹凸贴图：片元内对高度图做 4 次邻域采样求差分，构造扰动后的法线，不需要预计算贴图。

两者视觉接近，差别在于法线图是烘焙结果（可离线生成、精度可控），凹凸图是运行时差分（依赖高度图分辨率，掠射角下更容易噪）。

![法线/凹凸对比](docs/08-normal-bump.png)

### E2 点光源阴影 + 透明混合

点光用立方体阴影贴图（6 遍深度渲染），下面这张图关掉了方向光，只剩吊灯的点光，能看到以灯泡为中心向外辐射的阴影与地面上的暖色光斑。

![点光阴影](docs/07-point-light.png)

玻璃立方 `alpha = 0.52`，渲染顺序上单独排在所有不透明物体之后，`blendFunc(SRC_ALPHA, ONE_MINUS_SRC_ALPHA)` 且关闭深度写入，因此能看见它后面的木箱和墙，但它自己不投射阴影（真实玻璃也应透光）。

### E3 Blinn-Phong 与卡通着色

右三球：Phong / Blinn-Phong / Toon，同一组光照与材质参数。

- Blinn-Phong 换成半程向量 `H`，指数同为 72 时高光更小更锐。
- Toon 把 `N·L` 量化成 4 档（0.05 / 0.28 / 0.60 / 1.0），高光改成 `ndl > 0.7 且 N·H > 0.9` 的二值硬斑，形成赛璐璐式的色阶。

![着色模型对比](docs/09-shading.png)

## 参数与交互速查

| 操作 | 效果 |
| --- | --- |
| 左键拖拽 | 绕场景旋转相机（方位角 / 仰角） |
| 滚轮 | 拉近拉远（5 ~ 28） |
| 单击物体 | 高亮描边 + 面板切换为该物体材质 |
| 三个复选框 | 环境 / 漫反射 / 镜面独立开关 |
| 阴影分辨率 | 重建深度纹理，观察锯齿 |
| 顶点/片元着色 | 全部在 `js/shaders.js`，改字符串即时生效 |

URL 调试参数（截图与自查用）：`?nohud=1` 隐藏面板、`?pure=1` 关闭反射与自发光、`?combo=env|diffuse|specular|all` 预设三分量、`?dir=0` 关方向光、`?point=0` 关点光、`?dirshadow=0` / `?pointshadow=0` 单独关阴影、`?sres=512` 设阴影分辨率、`?select=<id 或物体名>` 预选中、`?az=&el=&dist=&tx=&ty=&tz=&fov=` 直接指定相机、`?ks=1.8&n=20` 临时统一改镜面强度与高光指数。

## 已知限制

- 阴影 PCF 只有 3×3，2048 贴图下边缘仍有轻微阶梯；没有做级联阴影，视锥放大后精度下降明显。
- 透明物体只做混合，不做折射与深度排序，多个透明物体互相穿插时顺序会错。
- 环境贴图是程序化生成的，铬球反射的是“想象中的室外环境”，而不是当前场景的实时反射（没有做反射相机）。
- 法线贴图在球体 UV 接缝处有一条可见的断开，属于球面参数化的固有问题。

## 参考

- 教材第 6 章（光照模型）、7.6（反射映射）、8.8（阴影）、3.9（拾取）。
- 阴影两遍的 FBO 用法参考课程官网阴影示例的框架，光照与几何代码按本场景重写；颜色编码拾取为自行实现。
- 纹理、cubemap、法线/高度图均由 canvas 程序化生成，未引用外部图片素材。
