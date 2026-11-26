export const phongVS = `#version 300 es
layout(location = 0) in vec3 aPosition;
layout(location = 1) in vec3 aNormal;
layout(location = 2) in vec2 aUV;
layout(location = 3) in vec3 aTangent;

uniform mat4 uModel;
uniform mat4 uView;
uniform mat4 uProj;
uniform mat3 uNormalMat;
uniform vec2 uUVScale;

out vec3 vWorldPos;
out vec3 vNormalW;
out vec3 vTangentW;
out vec3 vBitangentW;
out vec2 vUV;
out vec3 vViewPos;

void main() {
  vec4 world = uModel * vec4(aPosition, 1.0);
  vWorldPos = world.xyz;
  vNormalW = normalize(uNormalMat * aNormal);
  vTangentW = normalize(uNormalMat * aTangent);
  vBitangentW = normalize(cross(vNormalW, vTangentW));
  vUV = aUV * uUVScale;
  vec4 viewPos = uView * world;
  vViewPos = viewPos.xyz;
  gl_Position = uProj * viewPos;
}
`;

export const phongFS = `#version 300 es
precision highp float;

in vec3 vWorldPos;
in vec3 vNormalW;
in vec3 vTangentW;
in vec3 vBitangentW;
in vec2 vUV;
in vec3 vViewPos;

uniform vec3 uCamPos;

uniform int uAmbientOn;
uniform vec3 uAmbientColor;
uniform float uAmbientStrength;
uniform int uDiffuseOn;
uniform vec3 uDiffuseColor;
uniform int uSpecularOn;
uniform vec3 uSpecularColor;
uniform float uSpecStrength;
uniform float uShininess;

uniform float uReflectivity;
uniform samplerCube uEnvMap;

uniform sampler2D uTex;
uniform int uUseTex;
uniform sampler2D uNormalTex;
uniform int uUseNormalMap;
uniform float uNormalScale;
uniform sampler2D uBumpTex;
uniform int uUseBump;
uniform float uBumpStrength;

uniform int uShadeMode;
uniform float uAlpha;
uniform float uSelected;
uniform vec3 uEmissive;

uniform int uDirOn;
uniform vec3 uLightDir;
uniform vec3 uLightColor;
uniform float uLightIntensity;

uniform int uPointOn;
uniform vec3 uPointPos;
uniform vec3 uPointColor;
uniform float uPointIntensity;

uniform sampler2D uShadowMap;
uniform mat4 uShadowMat;
uniform int uDirShadowOn;
uniform float uShadowBias;
uniform float uShadowTexel;

uniform samplerCube uPointShadowMap;
uniform int uPointShadowOn;
uniform float uPointNear;
uniform float uPointFar;
uniform float uPointBias;

out vec4 fragColor;

float dirShadowFactor() {
  if (uDirShadowOn == 0) return 1.0;
  vec4 sp = uShadowMat * vec4(vWorldPos, 1.0);
  vec3 c = sp.xyz / sp.w;
  if (c.x < 0.0 || c.x > 1.0 || c.y < 0.0 || c.y > 1.0 || c.z > 1.0) return 1.0;
  float ref = c.z - uShadowBias;
  float sum = 0.0;
  for (int i = -1; i <= 1; i++) {
    for (int j = -1; j <= 1; j++) {
      float d = texture(uShadowMap, c.xy + vec2(float(i), float(j)) * uShadowTexel).r;
      sum += ref <= d ? 1.0 : 0.0;
    }
  }
  return sum / 9.0;
}

float pointShadowFactor(vec3 toLight, float dist) {
  if (uPointShadowOn == 0 || dist > uPointFar) return 1.0;
  float ref = 0.5 * ((uPointFar + uPointNear) / (uPointFar - uPointNear)) + 0.5
            - (uPointFar * uPointNear) / ((uPointFar - uPointNear) * dist);
  ref -= uPointBias;
  float d = texture(uPointShadowMap, -toLight).r;
  return ref <= d ? 1.0 : 0.0;
}

float toonBand(float ndl) {
  if (ndl < 0.18) return 0.05;
  if (ndl < 0.45) return 0.28;
  if (ndl < 0.72) return 0.60;
  return 1.0;
}

void main() {
  vec3 N = normalize(vNormalW);

  if (uUseNormalMap == 1) {
    vec3 nt = texture(uNormalTex, vUV).xyz * 2.0 - 1.0;
    nt.xy *= uNormalScale;
    nt = normalize(nt);
    vec3 T = normalize(vTangentW - N * dot(N, vTangentW));
    vec3 B = cross(N, T);
    if (dot(B, vBitangentW) < 0.0) B = -B;
    N = normalize(mat3(T, B, N) * nt);
  } else if (uUseBump == 1) {
    vec2 texel = 1.0 / vec2(textureSize(uBumpTex, 0));
    float hl = texture(uBumpTex, vUV - vec2(texel.x, 0.0)).r;
    float hr = texture(uBumpTex, vUV + vec2(texel.x, 0.0)).r;
    float hd = texture(uBumpTex, vUV - vec2(0.0, texel.y)).r;
    float hu = texture(uBumpTex, vUV + vec2(0.0, texel.y)).r;
    vec3 T = normalize(vTangentW - N * dot(N, vTangentW));
    vec3 B = cross(N, T);
    if (dot(B, vBitangentW) < 0.0) B = -B;
    vec2 grad = vec2(hr - hl, hu - hd) * uBumpStrength * 45.0;
    N = normalize(N - T * grad.x - B * grad.y);
  }

  vec3 V = normalize(uCamPos - vWorldPos);
  vec3 base = uUseTex == 1 ? texture(uTex, vUV).rgb : vec3(1.0);
  vec3 albedo = uDiffuseColor * base;
  vec3 col = uEmissive;

  if (uAmbientOn == 1) {
    col += uAmbientColor * uAmbientStrength * albedo;
  }

  if (uDirOn == 1) {
    vec3 L = normalize(-uLightDir);
    vec3 lc = uLightColor * uLightIntensity;
    float sh = dirShadowFactor();
    float ndl = max(dot(N, L), 0.0);
    if (uDiffuseOn == 1) {
      float k = uShadeMode == 2 ? toonBand(ndl) : ndl;
      col += albedo * lc * k * sh;
    }
    if (uSpecularOn == 1) {
      vec3 H = normalize(L + V);
      float spec;
      if (uShadeMode == 1) {
        spec = ndl > 0.0 ? pow(max(dot(N, H), 0.0), uShininess) : 0.0;
      } else if (uShadeMode == 2) {
        spec = (ndl > 0.7 && max(dot(N, H), 0.0) > 0.9) ? 1.0 : 0.0;
      } else {
        vec3 R = reflect(-L, N);
        spec = ndl > 0.0 ? pow(max(dot(R, V), 0.0), uShininess) : 0.0;
      }
      col += uSpecularColor * uSpecStrength * spec * lc * sh;
    }
  }

  if (uPointOn == 1) {
    vec3 toLight = uPointPos - vWorldPos;
    float dist = length(toLight);
    vec3 L = toLight / dist;
    vec3 lc = uPointColor * (uPointIntensity / (1.0 + 0.09 * dist * dist));
    float sh = pointShadowFactor(L, dist);
    float ndl = max(dot(N, L), 0.0);
    if (uDiffuseOn == 1) {
      float k = uShadeMode == 2 ? toonBand(ndl) : ndl;
      col += albedo * lc * k * sh;
    }
    if (uSpecularOn == 1) {
      vec3 H = normalize(L + V);
      float spec;
      if (uShadeMode == 1) {
        spec = ndl > 0.0 ? pow(max(dot(N, H), 0.0), uShininess) : 0.0;
      } else if (uShadeMode == 2) {
        spec = (ndl > 0.7 && max(dot(N, H), 0.0) > 0.9) ? 1.0 : 0.0;
      } else {
        vec3 R = reflect(-L, N);
        spec = ndl > 0.0 ? pow(max(dot(R, V), 0.0), uShininess) : 0.0;
      }
      col += uSpecularColor * uSpecStrength * spec * lc * sh;
    }
  }

  if (uReflectivity > 0.0) {
    vec3 R = reflect(-V, N);
    vec3 env = texture(uEnvMap, R).rgb;
    float fres = pow(1.0 - max(dot(N, V), 0.0), 4.0);
    float k = clamp(uReflectivity * (0.9 + 0.45 * fres), 0.0, 1.0);
    col = mix(col, env, k);
  }

  float rim = pow(1.0 - max(dot(N, V), 0.0), 2.0);
  col += vec3(0.16, 0.55, 1.0) * rim * uSelected * 0.85;

  col = col / (1.0 + 0.42 * col);
  col = clamp(col, 0.0, 1.0);
  fragColor = vec4(col, uAlpha);
}
`;

export const depthVS = `#version 300 es
layout(location = 0) in vec3 aPosition;
uniform mat4 uModel;
uniform mat4 uLightVP;
void main() {
  gl_Position = uLightVP * uModel * vec4(aPosition, 1.0);
}
`;

export const depthFS = `#version 300 es
precision mediump float;
void main() {}
`;

export const pickVS = `#version 300 es
layout(location = 0) in vec3 aPosition;
uniform mat4 uModel;
uniform mat4 uViewProj;
void main() {
  gl_Position = uViewProj * uModel * vec4(aPosition, 1.0);
}
`;

export const pickFS = `#version 300 es
precision mediump float;
uniform vec3 uPickColor;
out vec4 fragColor;
void main() {
  fragColor = vec4(uPickColor, 1.0);
}
`;

export const outlineVS = `#version 300 es
layout(location = 0) in vec3 aPosition;
uniform mat4 uModel;
uniform mat4 uViewProj;
uniform float uScale;
void main() {
  gl_Position = uViewProj * uModel * vec4(aPosition * uScale, 1.0);
}
`;

export const outlineFS = `#version 300 es
precision mediump float;
uniform vec4 uColor;
out vec4 fragColor;
void main() {
  fragColor = uColor;
}
`;
