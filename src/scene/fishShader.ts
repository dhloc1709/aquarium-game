import { GlProgram, Shader, type Texture } from 'pixi.js';

/**
 * Fish body shader: the usual textured mesh, plus a per-vertex brightness (`aShade`) so parts of
 * the body seen edge-on during a turn fall into shadow, making the bend read as a round body
 * curving away instead of a flat fold.
 */
const vertex = /* glsl */ `
in vec2 aPosition;
in vec2 aUV;
in float aShade;

out vec2 vUV;
out float vShade;
out vec4 vColor;

uniform mat3 uProjectionMatrix;
uniform mat3 uWorldTransformMatrix;
uniform vec4 uWorldColorAlpha;
uniform mat3 uTransformMatrix;
uniform vec4 uColor;

void main() {
  mat3 mvp = uProjectionMatrix * uWorldTransformMatrix * uTransformMatrix;
  gl_Position = vec4((mvp * vec3(aPosition, 1.0)).xy, 0.0, 1.0);
  vUV = aUV;
  vShade = aShade;
  vColor = uColor * uWorldColorAlpha;
}
`;

const fragment = /* glsl */ `
in vec2 vUV;
in float vShade;
in vec4 vColor;

uniform sampler2D uTexture;

void main() {
  vec4 c = texture2D(uTexture, vUV);
  // texture is premultiplied: scale colour, keep coverage; a faint cool tint in deep shadow
  vec3 shadow = mix(vec3(0.55, 0.62, 0.75), vec3(1.0), vShade);
  gl_FragColor = vec4(c.rgb * vShade * shadow, c.a) * vColor;
}
`;

let program: GlProgram | null = null;

export function fishShader(texture: Texture): Shader {
  program ??= GlProgram.from({ vertex, fragment, name: 'fish-body' });
  return new Shader({ glProgram: program, resources: { uTexture: texture.source } });
}
