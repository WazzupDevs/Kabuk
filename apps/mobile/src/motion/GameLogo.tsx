import { Image, type ImageSourcePropType, View } from 'react-native';
import Svg, { Defs, LinearGradient, Path, Polygon, RadialGradient, Stop } from 'react-native-svg';

import { Enter, Run, Sway } from './VampirMotion';

// A game's big moving logo on its pre-game page (the owner's design, 28 Kasım; Signum's and Vampir
// Köylü's): a round emblem turns in and settles, rays turn slowly behind it, the wordmark drops in on
// a spring and floats, sparkles twinkle round it. Optional: a light beam sweeping from a point of the
// wordmark (Signum's lighthouse), a glow pulsing on a point (Vampir's moon), bats crossing. Every
// place is in the design's 390-wide box, scaled by `k`. React Native's native driver only, held
// while the screen is behind or reduce motion is on (VampirMotion).

type Spot = { x: number; y: number };
export type GameLogoArt = {
  emblem: ImageSourcePropType;
  word: ImageSourcePropType;
  // The box the logo takes, design px.
  height: number;
  emblemBox: Spot & { size: number };
  wordBox: Spot & { width: number; height: number };
  rays: string;
  spark: string;
  outline: string;
  sparks: readonly (Spot & { size: number })[];
  // In the wordmark's own box.
  beam?: Spot & { color: string; length: number };
  glow?: Spot & { color: string; size: number };
  bats?: { color: string; tops: readonly number[] };
};

const RAY_COUNT = 16;
const SPARK = 'M10 0 C11 7 13 9 20 10 C13 11 11 13 10 20 C9 13 7 11 0 10 C7 9 9 7 10 0Z';
const BAT =
  'M17 8c-2-4-6-6-11-6 1 2 1 5 0 7-2-1-4-1-6 0 4 1 7 3 8 6 2-2 6-3 9-3s7 1 9 3c1-3 4-5 8-6-2-1-4-1-6 0-1-2-1-5 0-7-5 0-9 2-11 6z';

function rayPath(r: number) {
  const step = (Math.PI * 2) / RAY_COUNT;
  let d = '';
  for (let i = 0; i < RAY_COUNT; i++) {
    const a = i * step;
    const b = a + step * 0.42;
    d += `M${r} ${r}L${r + r * Math.cos(a)} ${r + r * Math.sin(a)}L${r + r * Math.cos(b)} ${r + r * Math.sin(b)}Z`;
  }
  return d;
}

export function GameLogo({ art, k, label }: { art: GameLogoArt; k: number; label: string }) {
  const e = art.emblemBox;
  const w = art.wordBox;
  const raySize = e.size * 1.35 * k;
  const rr = raySize / 2;
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={label}
      style={{ width: 390 * k, height: art.height * k }}
    >
      <View
        pointerEvents="none"
        style={{
          position: 'absolute',
          left: (e.x + e.size / 2) * k - rr,
          top: (e.y + e.size / 2) * k - rr,
          width: raySize,
          height: raySize,
        }}
      >
        <Enter delay={100} from={{ y: 0, scale: 0.3 }}>
          <Run ms={22000} rotate={[0, 360]}>
            <Svg width={raySize} height={raySize}>
              <Defs>
                <RadialGradient id="logoRays" cx="50%" cy="50%" r="50%">
                  <Stop offset="0.3" stopColor={art.rays} stopOpacity={0.32} />
                  <Stop offset="1" stopColor={art.rays} stopOpacity={0} />
                </RadialGradient>
              </Defs>
              <Path d={rayPath(rr)} fill="url(#logoRays)" />
            </Svg>
          </Run>
        </Enter>
      </View>

      <Enter
        delay={100}
        from={{ y: 0, scale: 0.2, rotate: -90 }}
        style={{ position: 'absolute', left: e.x * k, top: e.y * k }}
      >
        <Sway ms={6000} delay={1000} rotate={[-3, 3]} y={[0, -4]}>
          <Image
            source={art.emblem}
            style={{ width: e.size * k, height: e.size * k }}
            resizeMode="contain"
          />
        </Sway>
      </Enter>

      {art.sparks.map((s, i) => (
        <Sway
          key={`${s.x}-${s.y}`}
          ms={2400}
          delay={i * 400}
          scale={[0.4, 1.15]}
          rotate={[0, 45]}
          opacity={[0.3, 1]}
          style={{ position: 'absolute', left: s.x * k, top: s.y * k }}
        >
          <Svg width={s.size * k} height={s.size * k} viewBox="0 0 20 20">
            <Path d={SPARK} fill={art.spark} stroke={art.outline} strokeWidth={1.2} />
          </Svg>
        </Sway>
      ))}

      {art.bats?.tops.map((top, i) => (
        <Run
          key={top}
          ms={9000 + i * 3000}
          delay={1200 + i * 2500}
          x={[-50 * k, 440 * k]}
          y={[0, -16 * k]}
          style={{ position: 'absolute', left: 0, top: top * k }}
        >
          <Sway ms={300} scale={[0.85, 1]}>
            <Svg width={(30 - i * 8) * k} height={(14 - i * 4) * k} viewBox="0 0 34 16">
              <Path
                d={BAT}
                fill={art.bats?.color}
                stroke={art.outline}
                strokeWidth={1.8}
                strokeLinejoin="round"
              />
            </Svg>
          </Sway>
        </Run>
      ))}

      {art.beam ? <Beam beam={art.beam} w={w} k={k} /> : null}

      <Enter
        delay={450}
        from={{ y: -140, scale: 0.6, rotate: -8 }}
        style={{ position: 'absolute', left: w.x * k, top: w.y * k }}
      >
        <Sway ms={4000} delay={1500} y={[0, -6 * k]} rotate={[-1, 1]}>
          <View style={{ width: w.width * k, height: w.height * k }}>
            {art.glow ? (
              <Sway
                ms={2600}
                delay={1500}
                scale={[0.9, 1.25]}
                opacity={[0.5, 1]}
                style={{
                  position: 'absolute',
                  left: (art.glow.x - art.glow.size / 2) * k,
                  top: (art.glow.y - art.glow.size / 2) * k,
                }}
              >
                <Svg width={art.glow.size * k} height={art.glow.size * k}>
                  <Defs>
                    <RadialGradient id="logoGlow" cx="50%" cy="50%" r="50%">
                      <Stop offset="0" stopColor={art.glow.color} stopOpacity={0.9} />
                      <Stop offset="1" stopColor={art.glow.color} stopOpacity={0} />
                    </RadialGradient>
                  </Defs>
                  <Path
                    d={`M0 0H${art.glow.size * k}V${art.glow.size * k}H0Z`}
                    fill="url(#logoGlow)"
                  />
                </Svg>
              </Sway>
            ) : null}
            <Image
              source={art.word}
              style={{ width: w.width * k, height: w.height * k }}
              resizeMode="contain"
            />
          </View>
        </Sway>
      </Enter>
    </View>
  );
}

// The light turning round the wordmark's lamp: a long wedge from the lamp, swinging over the sky.
function Beam({
  beam,
  w,
  k,
}: {
  beam: NonNullable<GameLogoArt['beam']>;
  w: GameLogoArt['wordBox'];
  k: number;
}) {
  const len = beam.length * k;
  const h = 70 * k;
  return (
    <View
      pointerEvents="none"
      style={{
        position: 'absolute',
        left: (w.x + beam.x) * k - len,
        top: (w.y + beam.y) * k - h / 2,
        width: len * 2,
        height: h,
      }}
    >
      <Enter delay={1200} from={{ y: 0, scale: 1 }}>
        <Sway ms={5000} delay={1400} rotate={[-160, -20]}>
          <Svg width={len * 2} height={h}>
            <Defs>
              <LinearGradient id="logoBeam" x1="0.5" y1="0" x2="1" y2="0">
                <Stop offset="0" stopColor={beam.color} stopOpacity={0.85} />
                <Stop offset="1" stopColor={beam.color} stopOpacity={0} />
              </LinearGradient>
            </Defs>
            <Polygon
              points={`${len},${h * 0.42} ${len * 2},0 ${len * 2},${h} ${len},${h * 0.58}`}
              fill="url(#logoBeam)"
            />
          </Svg>
        </Sway>
      </Enter>
    </View>
  );
}
