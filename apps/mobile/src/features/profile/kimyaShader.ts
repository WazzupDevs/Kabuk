// The mood bridge's picture (tuval KimyaKopru; the owner's call, 15 Aralık): the film and the
// song melt into each other in one pass. Each picture comes in copies blurred once with a true
// Gaussian (KIMYA_LEVELS, dp, sharp to the most, closer together where the blur is light); every
// point takes the blur its place asks for (none at the outer ends, rising smoothly to the most at
// the neck) between the two nearest copies, so it grows without steps. The two pictures cross
// over smoothly, the neck takes the mixed colour's hue (a "color" blend: the pictures' light
// stays) and glows in it; the feet darken under the titles. Drawn once; the shape is laid first
// and this drawn into it.
export const KIMYA_LEVELS = [0, 1, 2.5, 5, 10, 19] as const;

const N = KIMYA_LEVELS.length;
const L = (i: number) => `lv${i}`;

// One picture's blur at radius r: the two nearest copies, mixed by where r falls between them.
const blurOf = (name: string) => {
  const steps = KIMYA_LEVELS.slice(1).map((_, j) => {
    const lo = `${name}${j}.eval(p).rgb`;
    const hi = `${name}${j + 1}.eval(p).rgb`;
    const at = `(r - ${L(j)}) / (${L(j + 1)} - ${L(j)})`;
    return j === N - 2
      ? `  return mix(${lo}, ${hi}, clamp(${at}, 0.0, 1.0));`
      : `  if (r <= ${L(j + 1)}) { return mix(${lo}, ${hi}, ${at}); }`;
  });
  return `float3 ${name}Blur(float2 p, float r) {\n${steps.join('\n')}\n}`;
};

const children = ['f', 's']
  .flatMap((name) => KIMYA_LEVELS.map((_, i) => `uniform shader ${name}${i};`))
  .join('\n');
const levels = KIMYA_LEVELS.map((v, i) => `const float ${L(i)} = ${v.toFixed(2)};`).join('\n');

export const KIMYA_SKSL = `
${children}
uniform float2 size;
uniform float3 mixCol;
uniform float tint;
uniform float glow;
uniform float shade;
uniform float stripH;
uniform float neckW;
uniform float neckD;
uniform float bend;
${levels}

float lum(float3 c) { return dot(c, float3(0.2126, 0.7152, 0.0722)); }

float3 clipColor(float3 c) {
  float l = lum(c);
  float n = min(min(c.r, c.g), c.b);
  float x = max(max(c.r, c.g), c.b);
  if (n < 0.0) { c = l + (c - l) * l / (l - n); }
  if (x > 1.0) { c = l + (c - l) * (1.0 - l) / (x - l); }
  return c;
}

float3 setLum(float3 c, float l) { return clipColor(c + (l - lum(c))); }

${blurOf('f')}

${blurOf('s')}

// Where a point takes its picture from: the pictures stay as they are, only where the shape
// dips in at the neck they bend with its edges, squeezed between the top and the bottom curve
// (the curve's depth neckD over neckW either side of the middle; bend deepens it).
float2 drawn(float2 p) {
  float d = abs(p.x - size.x * 0.5);
  float dip = d < neckW ? neckD * bend * 0.5 * (1.0 + cos(3.14159265 * d / neckW)) : 0.0;
  return float2(p.x, (p.y - dip) / (size.y - 2.0 * dip) * size.y);
}

half4 main(float2 p) {
  float u = p.x / size.x;
  float t = 1.0 - abs(u - 0.5) * 2.0;
  float r = ${L(N - 1)} * pow(smoothstep(0.72, 1.0, t), 1.3);
  float wf = 1.0 - smoothstep(0.455, 0.545, u);
  float2 q = drawn(p);
  float3 c = mix(sBlur(q, r), fBlur(q, r), wf);
  float l = lum(c);
  c = clamp(mix(float3(l), c, 1.0 + 0.8 * (r / ${L(N - 1)})), 0.0, 1.0);
  float2 d = (p - size * 0.5) / float2(size.x * 0.3, size.y * 0.6);
  c = mix(c, setLum(mixCol, lum(c)), tint * exp(-dot(d, d) * 1.4));
  float2 g = (p - size * 0.5) / float2(size.x * 0.24, size.y * 0.42);
  c = 1.0 - (1.0 - c) * (1.0 - mixCol * glow * exp(-dot(g, g) * 2.0));
  c *= 1.0 - shade * smoothstep(size.y - stripH, size.y, p.y);
  return half4(half3(c), 1.0);
}
`;
