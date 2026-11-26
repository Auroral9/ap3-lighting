import { Program, createDepthTexture, createCubeDepthTexture } from './gl.js';
import { depthVS, depthFS } from './shaders.js';
import { perspective, ortho, lookAt, multiply, mat4, normalize3, sub3 } from './math.js';

const BIAS_MATRIX = new Float32Array([
  0.5, 0.0, 0.0, 0.0,
  0.0, 0.5, 0.0, 0.0,
  0.0, 0.0, 0.5, 0.0,
  0.5, 0.5, 0.5, 1.0
]);

export class ShadowSystem {
  constructor(gl, objects) {
    this.gl = gl;
    this.objects = objects;
    this.program = new Program(gl, depthVS, depthFS);

    this.size = 1024;
    this.dirTexture = createDepthTexture(gl, this.size);
    this.dirFbo = gl.createFramebuffer();
    this.dirVP = mat4();
    this.shadowMat = mat4();
    this.dirProj = mat4();
    this.dirView = mat4();
    this.tmp = mat4();

    this.pointSize = 1024;
    this.pointTexture = createCubeDepthTexture(gl, this.pointSize);
    this.pointFbo = gl.createFramebuffer();
    this.pointVPs = [];
    for (let i = 0; i < 6; i++) this.pointVPs.push(mat4());
  }

  setSize(size) {
    if (size === this.size) return;
    this.size = size;
    const gl = this.gl;
    gl.deleteTexture(this.dirTexture);
    this.dirTexture = createDepthTexture(gl, size);
  }

  setPointSize(size) {
    if (size === this.pointSize) return;
    this.pointSize = size;
    const gl = this.gl;
    gl.deleteTexture(this.pointTexture);
    this.pointTexture = createCubeDepthTexture(gl, size);
  }

  renderDirectional(light, params) {
    const gl = this.gl;
    const dir = sub3([0, 0, 0], light.target, light.position);
    normalize3(dir, dir);

    const dist = params.near + (params.far - params.near) * 0.5;
    const eye = [
      light.target[0] - dir[0] * dist,
      light.target[1] - dir[1] * dist,
      light.target[2] - dir[2] * dist
    ];
    const up = Math.abs(dir[1]) > 0.95 ? [0, 0, 1] : [0, 1, 0];

    lookAt(this.dirView, eye, light.target, up);
    const h = params.size / 2;
    ortho(this.dirProj, -h, h, -h, h, params.near, params.far);
    multiply(this.dirVP, this.dirProj, this.dirView);
    multiply(this.shadowMat, BIAS_MATRIX, this.dirVP);

    gl.bindFramebuffer(gl.FRAMEBUFFER, this.dirFbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.dirTexture, 0);
    gl.colorMask(false, false, false, false);    gl.viewport(0, 0, this.size, this.size);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LESS);
    gl.enable(gl.CULL_FACE);
    gl.cullFace(gl.FRONT);

    this.program.use();
    this.program.m4('uLightVP', this.dirVP);
    for (const obj of this.objects) {
      if (!obj.castShadow || !obj.visible) continue;
      this.program.m4('uModel', obj.model);
      gl.bindVertexArray(obj.mesh.vao);
      gl.drawElements(gl.TRIANGLES, obj.mesh.count, gl.UNSIGNED_INT, 0);
    }

    gl.cullFace(gl.BACK);
    gl.colorMask(true, true, true, true);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  renderPoint(light, params) {
    const gl = this.gl;
    const targets = [
      [1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]
    ];
    const ups = [
      [0, -1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1], [0, -1, 0], [0, -1, 0]
    ];
    const proj = perspective(mat4(), Math.PI / 2, 1, params.near, params.far);

    gl.bindFramebuffer(gl.FRAMEBUFFER, this.pointFbo);
    gl.viewport(0, 0, this.pointSize, this.pointSize);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LESS);
    gl.colorMask(false, false, false, false);
    gl.enable(gl.CULL_FACE);
    gl.cullFace(gl.FRONT);

    this.program.use();

    for (let i = 0; i < 6; i++) {
      const eye = light.position;
      const center = [
        eye[0] + targets[i][0],
        eye[1] + targets[i][1],
        eye[2] + targets[i][2]
      ];
      const view = lookAt(mat4(), eye, center, ups[i]);
      multiply(this.pointVPs[i], proj, view);

      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_CUBE_MAP_POSITIVE_X + i, this.pointTexture, 0);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      this.program.m4('uLightVP', this.pointVPs[i]);
      for (const obj of this.objects) {
        if (!obj.castShadow || !obj.visible) continue;
        this.program.m4('uModel', obj.model);
        gl.bindVertexArray(obj.mesh.vao);
        gl.drawElements(gl.TRIANGLES, obj.mesh.count, gl.UNSIGNED_INT, 0);
      }
    }

    gl.cullFace(gl.BACK);
    gl.colorMask(true, true, true, true);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }
}
