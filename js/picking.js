import { Program, createColorTarget, resizeColorTarget } from './gl.js';
import { pickVS, pickFS } from './shaders.js';

export class Picker {
  constructor(gl, objects, width, height) {
    this.gl = gl;
    this.objects = objects;
    this.program = new Program(gl, pickVS, pickFS);
    this.target = createColorTarget(gl, width, height);
    this.buffer = new Uint8Array(4);
  }

  resize(width, height) {
    resizeColorTarget(this.gl, this.target, width, height);
  }

  idToColor(id) {
    return [id % 256 / 255, Math.floor(id / 256) / 255, 0];
  }

  render(viewProj) {
    const gl = this.gl;
    const t = this.target;
    gl.bindFramebuffer(gl.FRAMEBUFFER, t.fbo);
    gl.viewport(0, 0, t.width, t.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.enable(gl.CULL_FACE);
    gl.disable(gl.BLEND);

    this.program.use();
    this.program.m4('uViewProj', viewProj);

    for (const obj of this.objects) {
      if (!obj.pickable || !obj.visible) continue;
      const c = this.idToColor(obj.id);
      this.program.v3('uPickColor', c);
      this.program.m4('uModel', obj.model);
      gl.bindVertexArray(obj.mesh.vao);
      gl.drawElements(gl.TRIANGLES, obj.mesh.count, gl.UNSIGNED_INT, 0);
    }

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  pick(x, y) {
    const gl = this.gl;
    const t = this.target;
    if (x < 0 || y < 0 || x >= t.width || y >= t.height) return 0;
    gl.bindFramebuffer(gl.FRAMEBUFFER, t.fbo);
    gl.readBuffer(gl.COLOR_ATTACHMENT0);
    gl.readPixels(Math.floor(x), Math.floor(t.height - y), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, this.buffer);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return this.buffer[0] + this.buffer[1] * 256;
  }
}
