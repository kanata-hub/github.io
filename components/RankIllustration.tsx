import React from 'react';
import Svg, { G, Defs, LinearGradient, Stop, Rect, Polygon } from 'react-native-svg';
import type { ThemeName } from '../constants/themes';

type Props = {
  themeName: ThemeName;
  rankLevel: number;
  width?: number | string;
  height?: number | string;
  asBackground?: boolean;
};

type IllProps = { width: number | string; height: number | string; level: number; par: string };

export default function RankIllustration({
  themeName, rankLevel, width = 100, height = 80, asBackground = false,
}: Props) {
  const level = Math.max(0, Math.min(6, Math.round(rankLevel)));
  const w = asBackground ? '100%' : width;
  const h = asBackground ? '100%' : height;
  const par = 'xMidYMid slice';
  const p: IllProps = { width: w, height: h, level, par };
  switch (themeName) {
    case 'vitamin': return <Vitamin {...p} />;
    case 'green':   return <Green {...p} />;
    case 'cool':    return <Cool {...p} />;
    case 'mono':    return <Mono {...p} />;
  }
}

// ─── ビタミン: 3コーナー展開 ──────────────────────────────────────────────────
function Vitamin({ width, height, level, par }: IllProps) {
  return (
    <Svg width={width} height={height} viewBox="0 0 340 115" preserveAspectRatio={par}>
      <Defs>
        <LinearGradient id="vbg0" x1="0%" y1="0%" x2="100%" y2="0%">
          <Stop offset="0%"   stopColor="#fff8f6" />
          <Stop offset="100%" stopColor="#ffe8ee" />
        </LinearGradient>
        <LinearGradient id="vbg1" x1="0%" y1="0%" x2="100%" y2="0%">
          <Stop offset="0%"   stopColor="#ffe8ee" />
          <Stop offset="100%" stopColor="#ffd8e4" />
        </LinearGradient>
        <LinearGradient id="vbg2" x1="0%" y1="0%" x2="100%" y2="0%">
          <Stop offset="0%"   stopColor="#ffd8e4" />
          <Stop offset="100%" stopColor="#ffbccc" />
        </LinearGradient>
        <LinearGradient id="vbg3" x1="0%" y1="0%" x2="100%" y2="0%">
          <Stop offset="0%"   stopColor="#ffd0d8" />
          <Stop offset="100%" stopColor="#ffb0be" />
        </LinearGradient>
        <LinearGradient id="vbg4" x1="0%" y1="0%" x2="100%" y2="0%">
          <Stop offset="0%"   stopColor="#ffb8c0" />
          <Stop offset="100%" stopColor="#ff98a8" />
        </LinearGradient>
        <LinearGradient id="vbg5" x1="0%" y1="0%" x2="100%" y2="0%">
          <Stop offset="0%"   stopColor="#F07848" />
          <Stop offset="100%" stopColor="#e84868" />
        </LinearGradient>
        <LinearGradient id="vbg6" x1="0%" y1="0%" x2="100%" y2="100%">
          <Stop offset="0%"   stopColor="#c83040" />
          <Stop offset="50%"  stopColor="#a81830" />
          <Stop offset="100%" stopColor="#780818" />
        </LinearGradient>
        <LinearGradient id="vr" x1="100%" y1="100%" x2="0%" y2="0%">
          <Stop offset="0%"   stopColor="#F0D956" />
          <Stop offset="100%" stopColor="#fff" />
        </LinearGradient>
        <LinearGradient id="vl" x1="0%" y1="0%" x2="100%" y2="100%">
          <Stop offset="0%"   stopColor="#fff" />
          <Stop offset="100%" stopColor="#F0D956" />
        </LinearGradient>
        <LinearGradient id="vtr" x1="100%" y1="0%" x2="0%" y2="100%">
          <Stop offset="0%"   stopColor="#F0D956" />
          <Stop offset="100%" stopColor="#fff" />
        </LinearGradient>
        <LinearGradient id="v5_new_r" x1="100%" y1="100%" x2="0%" y2="0%">
          <Stop offset="0%"   stopColor="#F0D956" />
          <Stop offset="100%" stopColor="#fff" />
        </LinearGradient>
        <LinearGradient id="v5_new_l" x1="0%" y1="0%" x2="100%" y2="100%">
          <Stop offset="0%"   stopColor="#fff" />
          <Stop offset="100%" stopColor="#F0D956" />
        </LinearGradient>
        <LinearGradient id="v5_new_tr" x1="100%" y1="0%" x2="0%" y2="100%">
          <Stop offset="0%"   stopColor="#F0D956" />
          <Stop offset="100%" stopColor="#fff" />
        </LinearGradient>
      </Defs>

      {level === 0 && (
        <G>
          <Rect width={340} height={115} fill="url(#vbg0)" />
          <Polygon points="340,115 300,115 340,82" fill="url(#vr)" opacity={0.12} />
        </G>
      )}

      {level === 1 && (
        <G>
          <Rect width={340} height={115} fill="url(#vbg1)" />
          <Polygon points="340,115 0,115 340,0"  fill="url(#vr)"  opacity={0.10} />
          <Polygon points="0,0 50,0 0,32"         fill="url(#vl)"  opacity={0.10} />
          <Polygon points="340,0 290,0 340,32"    fill="url(#vtr)" opacity={0.10} />
        </G>
      )}

      {level === 2 && (
        <G>
          <Rect width={340} height={115} fill="url(#vbg2)" />
          <Polygon points="340,115 0,115 340,0"  fill="url(#vr)"  opacity={0.15} />
          <Polygon points="340,115 0,115 340,50"  fill="#F0D956"   opacity={0.12} />
          <Polygon points="0,0 70,0 0,44"         fill="url(#vl)"  opacity={0.15} />
          <Polygon points="340,0 270,0 340,44"    fill="url(#vtr)" opacity={0.15} />
        </G>
      )}

      {level === 3 && (
        <G>
          <Rect width={340} height={115} fill="url(#vbg3)" />
          <Polygon points="340,115 0,115 340,0"  fill="url(#vr)"  opacity={0.18} />
          <Polygon points="340,115 0,115 340,42"  fill="#F0D956"   opacity={0.14} />
          <Polygon points="0,0 110,0 0,70"        fill="url(#vl)"  opacity={0.18} />
          <Polygon points="0,0 60,0 0,40"         fill="#F0D956"   opacity={0.14} />
          <Polygon points="340,0 230,0 340,70"    fill="url(#vtr)" opacity={0.18} />
          <Polygon points="340,0 280,0 340,40"    fill="#F0D956"   opacity={0.14} />
        </G>
      )}

      {level === 4 && (
        <G>
          <Rect width={340} height={115} fill="url(#vbg4)" />
          <Polygon points="340,115 0,115 340,0"  fill="url(#vr)"  opacity={0.20} />
          <Polygon points="340,115 0,115 340,40"  fill="#F0D956"   opacity={0.16} />
          <Polygon points="0,0 150,0 0,115"       fill="url(#vl)"  opacity={0.20} />
          <Polygon points="0,0 80,0 0,60"         fill="#F0D956"   opacity={0.16} />
          <Polygon points="340,0 190,0 340,115"   fill="url(#vtr)" opacity={0.20} />
          <Polygon points="340,0 260,0 340,60"    fill="#F0D956"   opacity={0.16} />
        </G>
      )}

      {level === 5 && (
        <G>
          <Rect width={340} height={115} fill="url(#vbg5)" />
          <Polygon points="340,115 0,115 340,0"  fill="url(#v5_new_r)"  opacity={0.14} />
          <Polygon points="0,0 170,0 0,115"       fill="url(#v5_new_l)"  opacity={0.14} />
          <Polygon points="340,0 170,0 340,115"   fill="url(#v5_new_tr)" opacity={0.14} />
        </G>
      )}

      {level === 6 && (
        <G>
          <Rect width={340} height={115} fill="url(#vbg6)" />
          <Polygon points="340,115 0,115 340,0"  fill="#FDCFA1" opacity={0.20} />
          <Polygon points="0,0 170,0 0,115"       fill="#fff"    opacity={0.14} />
          <Polygon points="340,0 170,0 340,115"   fill="#FDCFA1" opacity={0.18} />
        </G>
      )}
    </Svg>
  );
}

// ─── ベジタブル: 3コーナー展開 ──────────────────────────────────────────────────
function Green({ width, height, level, par }: IllProps) {
  return (
    <Svg width={width} height={height} viewBox="0 0 340 115" preserveAspectRatio={par}>
      <Defs>
        <LinearGradient id="gbg0" x1="0%" y1="0%" x2="100%" y2="0%">
          <Stop offset="0%"   stopColor="#f4f9ec" />
          <Stop offset="100%" stopColor="#e8f3d4" />
        </LinearGradient>
        <LinearGradient id="gbg1" x1="0%" y1="0%" x2="100%" y2="0%">
          <Stop offset="0%"   stopColor="#e8f3d4" />
          <Stop offset="100%" stopColor="#d8ecb8" />
        </LinearGradient>
        <LinearGradient id="gbg2" x1="0%" y1="0%" x2="100%" y2="0%">
          <Stop offset="0%"   stopColor="#d8ecb8" />
          <Stop offset="100%" stopColor="#c4e090" />
        </LinearGradient>
        <LinearGradient id="gbg3" x1="0%" y1="0%" x2="100%" y2="0%">
          <Stop offset="0%"   stopColor="#cce898" />
          <Stop offset="100%" stopColor="#a8d460" />
        </LinearGradient>
        <LinearGradient id="gbg4" x1="0%" y1="0%" x2="100%" y2="0%">
          <Stop offset="0%"   stopColor="#b8d870" />
          <Stop offset="100%" stopColor="#90c040" />
        </LinearGradient>
        <LinearGradient id="gbg5" x1="0%" y1="0%" x2="100%" y2="0%">
          <Stop offset="0%"   stopColor="#20a068" />
          <Stop offset="100%" stopColor="#187850" />
        </LinearGradient>
        <LinearGradient id="gbg6" x1="0%" y1="0%" x2="100%" y2="100%">
          <Stop offset="0%"   stopColor="#0e7040" />
          <Stop offset="50%"  stopColor="#0a5830" />
          <Stop offset="100%" stopColor="#063820" />
        </LinearGradient>
        <LinearGradient id="gr" x1="100%" y1="100%" x2="0%" y2="0%">
          <Stop offset="0%"   stopColor="#f6edb3" />
          <Stop offset="100%" stopColor="#fff" />
        </LinearGradient>
        <LinearGradient id="gl" x1="0%" y1="0%" x2="100%" y2="100%">
          <Stop offset="0%"   stopColor="#fff" />
          <Stop offset="100%" stopColor="#f6edb3" />
        </LinearGradient>
        <LinearGradient id="gtr" x1="100%" y1="0%" x2="0%" y2="100%">
          <Stop offset="0%"   stopColor="#f6edb3" />
          <Stop offset="100%" stopColor="#fff" />
        </LinearGradient>
        <LinearGradient id="g5_new_r" x1="100%" y1="100%" x2="0%" y2="0%">
          <Stop offset="0%"   stopColor="#f6edb3" />
          <Stop offset="100%" stopColor="#fff" />
        </LinearGradient>
        <LinearGradient id="g5_new_l" x1="0%" y1="0%" x2="100%" y2="100%">
          <Stop offset="0%"   stopColor="#fff" />
          <Stop offset="100%" stopColor="#f6edb3" />
        </LinearGradient>
        <LinearGradient id="g5_new_tr" x1="100%" y1="0%" x2="0%" y2="100%">
          <Stop offset="0%"   stopColor="#f6edb3" />
          <Stop offset="100%" stopColor="#fff" />
        </LinearGradient>
      </Defs>

      {level === 0 && (
        <G>
          <Rect width={340} height={115} fill="url(#gbg0)" />
          <Polygon points="340,115 300,115 340,82" fill="url(#gr)" opacity={0.12} />
        </G>
      )}

      {level === 1 && (
        <G>
          <Rect width={340} height={115} fill="url(#gbg1)" />
          <Polygon points="340,115 0,115 340,0"  fill="url(#gr)"  opacity={0.10} />
          <Polygon points="0,0 50,0 0,32"         fill="url(#gl)"  opacity={0.10} />
          <Polygon points="340,0 290,0 340,32"    fill="url(#gtr)" opacity={0.10} />
        </G>
      )}

      {level === 2 && (
        <G>
          <Rect width={340} height={115} fill="url(#gbg2)" />
          <Polygon points="340,115 0,115 340,0"  fill="url(#gr)"  opacity={0.15} />
          <Polygon points="340,115 0,115 340,50"  fill="#f6edb3"   opacity={0.12} />
          <Polygon points="0,0 70,0 0,44"         fill="url(#gl)"  opacity={0.15} />
          <Polygon points="340,0 270,0 340,44"    fill="url(#gtr)" opacity={0.15} />
        </G>
      )}

      {level === 3 && (
        <G>
          <Rect width={340} height={115} fill="url(#gbg3)" />
          <Polygon points="340,115 0,115 340,0"  fill="url(#gr)"  opacity={0.18} />
          <Polygon points="340,115 0,115 340,42"  fill="#f6edb3"   opacity={0.14} />
          <Polygon points="0,0 110,0 0,70"        fill="url(#gl)"  opacity={0.18} />
          <Polygon points="0,0 60,0 0,40"         fill="#f6edb3"   opacity={0.14} />
          <Polygon points="340,0 230,0 340,70"    fill="url(#gtr)" opacity={0.18} />
          <Polygon points="340,0 280,0 340,40"    fill="#f6edb3"   opacity={0.14} />
        </G>
      )}

      {level === 4 && (
        <G>
          <Rect width={340} height={115} fill="url(#gbg4)" />
          <Polygon points="340,115 0,115 340,0"  fill="url(#gr)"  opacity={0.20} />
          <Polygon points="340,115 0,115 340,40"  fill="#f6edb3"   opacity={0.16} />
          <Polygon points="0,0 150,0 0,115"       fill="url(#gl)"  opacity={0.20} />
          <Polygon points="0,0 80,0 0,60"         fill="#f6edb3"   opacity={0.16} />
          <Polygon points="340,0 190,0 340,115"   fill="url(#gtr)" opacity={0.20} />
          <Polygon points="340,0 260,0 340,60"    fill="#f6edb3"   opacity={0.16} />
        </G>
      )}

      {level === 5 && (
        <G>
          <Rect width={340} height={115} fill="url(#gbg5)" />
          <Polygon points="340,115 0,115 340,0"  fill="url(#g5_new_r)"  opacity={0.14} />
          <Polygon points="0,0 170,0 0,115"       fill="url(#g5_new_l)"  opacity={0.14} />
          <Polygon points="340,0 170,0 340,115"   fill="url(#g5_new_tr)" opacity={0.14} />
        </G>
      )}

      {level === 6 && (
        <G>
          <Rect width={340} height={115} fill="url(#gbg6)" />
          <Polygon points="340,115 0,115 340,0"  fill="#f6edb3" opacity={0.20} />
          <Polygon points="0,0 170,0 0,115"       fill="#fff"    opacity={0.14} />
          <Polygon points="340,0 170,0 340,115"   fill="#f6edb3" opacity={0.18} />
        </G>
      )}
    </Svg>
  );
}

// ─── クール: 3コーナー展開 ────────────────────────────────────────────────────
function Cool({ width, height, level, par }: IllProps) {
  return (
    <Svg width={width} height={height} viewBox="0 0 340 115" preserveAspectRatio={par}>
      <Defs>
        <LinearGradient id="cbg0" x1="0%" y1="0%" x2="100%" y2="0%">
          <Stop offset="0%"   stopColor="#eef8fc" />
          <Stop offset="100%" stopColor="#d8f0f8" />
        </LinearGradient>
        <LinearGradient id="cbg1" x1="0%" y1="0%" x2="100%" y2="0%">
          <Stop offset="0%"   stopColor="#d8f0f8" />
          <Stop offset="100%" stopColor="#c0e8f4" />
        </LinearGradient>
        <LinearGradient id="cbg2" x1="0%" y1="0%" x2="100%" y2="0%">
          <Stop offset="0%"   stopColor="#c0e8f4" />
          <Stop offset="100%" stopColor="#a0d8ec" />
        </LinearGradient>
        <LinearGradient id="cbg3" x1="0%" y1="0%" x2="100%" y2="0%">
          <Stop offset="0%"   stopColor="#b8e8f4" />
          <Stop offset="100%" stopColor="#90cce0" />
        </LinearGradient>
        <LinearGradient id="cbg4" x1="0%" y1="0%" x2="100%" y2="0%">
          <Stop offset="0%"   stopColor="#90cce0" />
          <Stop offset="100%" stopColor="#70b0d0" />
        </LinearGradient>
        <LinearGradient id="cbg5" x1="0%" y1="0%" x2="100%" y2="0%">
          <Stop offset="0%"   stopColor="#7888c8" />
          <Stop offset="100%" stopColor="#5868a8" />
        </LinearGradient>
        <LinearGradient id="cbg6" x1="0%" y1="0%" x2="100%" y2="100%">
          <Stop offset="0%"   stopColor="#284888" />
          <Stop offset="50%"  stopColor="#1e3468" />
          <Stop offset="100%" stopColor="#102048" />
        </LinearGradient>
        <LinearGradient id="cr" x1="100%" y1="100%" x2="0%" y2="0%">
          <Stop offset="0%"   stopColor="#98E7D3" />
          <Stop offset="100%" stopColor="#fff" />
        </LinearGradient>
        <LinearGradient id="cl" x1="0%" y1="0%" x2="100%" y2="100%">
          <Stop offset="0%"   stopColor="#fff" />
          <Stop offset="100%" stopColor="#98E7D3" />
        </LinearGradient>
        <LinearGradient id="ctr" x1="100%" y1="0%" x2="0%" y2="100%">
          <Stop offset="0%"   stopColor="#98E7D3" />
          <Stop offset="100%" stopColor="#fff" />
        </LinearGradient>
        <LinearGradient id="c5_new_r" x1="100%" y1="100%" x2="0%" y2="0%">
          <Stop offset="0%"   stopColor="#98E7D3" />
          <Stop offset="100%" stopColor="#fff" />
        </LinearGradient>
        <LinearGradient id="c5_new_l" x1="0%" y1="0%" x2="100%" y2="100%">
          <Stop offset="0%"   stopColor="#fff" />
          <Stop offset="100%" stopColor="#98E7D3" />
        </LinearGradient>
        <LinearGradient id="c5_new_tr" x1="100%" y1="0%" x2="0%" y2="100%">
          <Stop offset="0%"   stopColor="#98E7D3" />
          <Stop offset="100%" stopColor="#fff" />
        </LinearGradient>
      </Defs>

      {level === 0 && (
        <G>
          <Rect width={340} height={115} fill="url(#cbg0)" />
          <Polygon points="340,115 300,115 340,82" fill="url(#cr)" opacity={0.12} />
        </G>
      )}

      {level === 1 && (
        <G>
          <Rect width={340} height={115} fill="url(#cbg1)" />
          <Polygon points="340,115 0,115 340,0"  fill="url(#cr)"  opacity={0.10} />
          <Polygon points="0,0 50,0 0,32"         fill="url(#cl)"  opacity={0.10} />
          <Polygon points="340,0 290,0 340,32"    fill="url(#ctr)" opacity={0.10} />
        </G>
      )}

      {level === 2 && (
        <G>
          <Rect width={340} height={115} fill="url(#cbg2)" />
          <Polygon points="340,115 0,115 340,0"  fill="url(#cr)"  opacity={0.15} />
          <Polygon points="340,115 0,115 340,50"  fill="#98E7D3"   opacity={0.12} />
          <Polygon points="0,0 70,0 0,44"         fill="url(#cl)"  opacity={0.15} />
          <Polygon points="340,0 270,0 340,44"    fill="url(#ctr)" opacity={0.15} />
        </G>
      )}

      {level === 3 && (
        <G>
          <Rect width={340} height={115} fill="url(#cbg3)" />
          <Polygon points="340,115 0,115 340,0"  fill="url(#cr)"  opacity={0.18} />
          <Polygon points="340,115 0,115 340,42"  fill="#98E7D3"   opacity={0.14} />
          <Polygon points="0,0 110,0 0,70"        fill="url(#cl)"  opacity={0.18} />
          <Polygon points="0,0 60,0 0,40"         fill="#98E7D3"   opacity={0.14} />
          <Polygon points="340,0 230,0 340,70"    fill="url(#ctr)" opacity={0.18} />
          <Polygon points="340,0 280,0 340,40"    fill="#98E7D3"   opacity={0.14} />
        </G>
      )}

      {level === 4 && (
        <G>
          <Rect width={340} height={115} fill="url(#cbg4)" />
          <Polygon points="340,115 0,115 340,0"  fill="url(#cr)"  opacity={0.20} />
          <Polygon points="340,115 0,115 340,40"  fill="#98E7D3"   opacity={0.16} />
          <Polygon points="0,0 150,0 0,115"       fill="url(#cl)"  opacity={0.20} />
          <Polygon points="0,0 80,0 0,60"         fill="#98E7D3"   opacity={0.16} />
          <Polygon points="340,0 190,0 340,115"   fill="url(#ctr)" opacity={0.20} />
          <Polygon points="340,0 260,0 340,60"    fill="#98E7D3"   opacity={0.16} />
        </G>
      )}

      {level === 5 && (
        <G>
          <Rect width={340} height={115} fill="url(#cbg5)" />
          <Polygon points="340,115 0,115 340,0"  fill="url(#c5_new_r)"  opacity={0.14} />
          <Polygon points="0,0 170,0 0,115"       fill="url(#c5_new_l)"  opacity={0.14} />
          <Polygon points="340,0 170,0 340,115"   fill="url(#c5_new_tr)" opacity={0.14} />
        </G>
      )}

      {level === 6 && (
        <G>
          <Rect width={340} height={115} fill="url(#cbg6)" />
          <Polygon points="340,115 0,115 340,0"  fill="#98E7D3" opacity={0.20} />
          <Polygon points="0,0 170,0 0,115"       fill="#fff"    opacity={0.14} />
          <Polygon points="340,0 170,0 340,115"   fill="#98E7D3" opacity={0.18} />
        </G>
      )}
    </Svg>
  );
}

// ─── モノクロ: 3コーナー展開 ──────────────────────────────────────────────────
function Mono({ width, height, level, par }: IllProps) {
  return (
    <Svg width={width} height={height} viewBox="0 0 340 115" preserveAspectRatio={par}>
      <Defs>
        <LinearGradient id="mbg0" x1="0%" y1="0%" x2="100%" y2="0%">
          <Stop offset="0%"   stopColor="#f2f5f6" />
          <Stop offset="100%" stopColor="#e4eaec" />
        </LinearGradient>
        <LinearGradient id="mbg1" x1="0%" y1="0%" x2="100%" y2="0%">
          <Stop offset="0%"   stopColor="#e4eaec" />
          <Stop offset="100%" stopColor="#d4dde0" />
        </LinearGradient>
        <LinearGradient id="mbg2" x1="0%" y1="0%" x2="100%" y2="0%">
          <Stop offset="0%"   stopColor="#d4dde0" />
          <Stop offset="100%" stopColor="#c0ccd0" />
        </LinearGradient>
        <LinearGradient id="mbg3" x1="0%" y1="0%" x2="100%" y2="0%">
          <Stop offset="0%"   stopColor="#ccd4d8" />
          <Stop offset="100%" stopColor="#b4bec4" />
        </LinearGradient>
        <LinearGradient id="mbg4" x1="0%" y1="0%" x2="100%" y2="0%">
          <Stop offset="0%"   stopColor="#a0aeb4" />
          <Stop offset="100%" stopColor="#889298" />
        </LinearGradient>
        <LinearGradient id="mbg5" x1="0%" y1="0%" x2="100%" y2="0%">
          <Stop offset="0%"   stopColor="#304858" />
          <Stop offset="100%" stopColor="#1e3040" />
        </LinearGradient>
        <LinearGradient id="mbg6" x1="0%" y1="0%" x2="100%" y2="100%">
          <Stop offset="0%"   stopColor="#1a2838" />
          <Stop offset="50%"  stopColor="#101820" />
          <Stop offset="100%" stopColor="#060c10" />
        </LinearGradient>
        <LinearGradient id="mr" x1="100%" y1="100%" x2="0%" y2="0%">
          <Stop offset="0%"   stopColor="#bdc6ca" />
          <Stop offset="100%" stopColor="#fff" />
        </LinearGradient>
        <LinearGradient id="ml" x1="0%" y1="0%" x2="100%" y2="100%">
          <Stop offset="0%"   stopColor="#fff" />
          <Stop offset="100%" stopColor="#bdc6ca" />
        </LinearGradient>
        <LinearGradient id="mtr" x1="100%" y1="0%" x2="0%" y2="100%">
          <Stop offset="0%"   stopColor="#bdc6ca" />
          <Stop offset="100%" stopColor="#fff" />
        </LinearGradient>
        <LinearGradient id="m5_new_r" x1="100%" y1="100%" x2="0%" y2="0%">
          <Stop offset="0%"   stopColor="#bdc6ca" />
          <Stop offset="100%" stopColor="#fff" />
        </LinearGradient>
        <LinearGradient id="m5_new_l" x1="0%" y1="0%" x2="100%" y2="100%">
          <Stop offset="0%"   stopColor="#fff" />
          <Stop offset="100%" stopColor="#bdc6ca" />
        </LinearGradient>
        <LinearGradient id="m5_new_tr" x1="100%" y1="0%" x2="0%" y2="100%">
          <Stop offset="0%"   stopColor="#bdc6ca" />
          <Stop offset="100%" stopColor="#fff" />
        </LinearGradient>
      </Defs>

      {level === 0 && (
        <G>
          <Rect width={340} height={115} fill="url(#mbg0)" />
          <Polygon points="340,115 300,115 340,82" fill="url(#mr)" opacity={0.12} />
        </G>
      )}

      {level === 1 && (
        <G>
          <Rect width={340} height={115} fill="url(#mbg1)" />
          <Polygon points="340,115 0,115 340,0"  fill="url(#mr)"  opacity={0.10} />
          <Polygon points="0,0 50,0 0,32"         fill="url(#ml)"  opacity={0.10} />
          <Polygon points="340,0 290,0 340,32"    fill="url(#mtr)" opacity={0.10} />
        </G>
      )}

      {level === 2 && (
        <G>
          <Rect width={340} height={115} fill="url(#mbg2)" />
          <Polygon points="340,115 0,115 340,0"  fill="url(#mr)"  opacity={0.15} />
          <Polygon points="340,115 0,115 340,50"  fill="#bdc6ca"   opacity={0.12} />
          <Polygon points="0,0 70,0 0,44"         fill="url(#ml)"  opacity={0.15} />
          <Polygon points="340,0 270,0 340,44"    fill="url(#mtr)" opacity={0.15} />
        </G>
      )}

      {level === 3 && (
        <G>
          <Rect width={340} height={115} fill="url(#mbg3)" />
          <Polygon points="340,115 0,115 340,0"  fill="url(#mr)"  opacity={0.18} />
          <Polygon points="340,115 0,115 340,42"  fill="#bdc6ca"   opacity={0.14} />
          <Polygon points="0,0 110,0 0,70"        fill="url(#ml)"  opacity={0.18} />
          <Polygon points="0,0 60,0 0,40"         fill="#bdc6ca"   opacity={0.14} />
          <Polygon points="340,0 230,0 340,70"    fill="url(#mtr)" opacity={0.18} />
          <Polygon points="340,0 280,0 340,40"    fill="#bdc6ca"   opacity={0.14} />
        </G>
      )}

      {level === 4 && (
        <G>
          <Rect width={340} height={115} fill="url(#mbg4)" />
          <Polygon points="340,115 0,115 340,0"  fill="url(#mr)"  opacity={0.20} />
          <Polygon points="340,115 0,115 340,40"  fill="#bdc6ca"   opacity={0.16} />
          <Polygon points="0,0 150,0 0,115"       fill="url(#ml)"  opacity={0.20} />
          <Polygon points="0,0 80,0 0,60"         fill="#bdc6ca"   opacity={0.16} />
          <Polygon points="340,0 190,0 340,115"   fill="url(#mtr)" opacity={0.20} />
          <Polygon points="340,0 260,0 340,60"    fill="#bdc6ca"   opacity={0.16} />
        </G>
      )}

      {level === 5 && (
        <G>
          <Rect width={340} height={115} fill="url(#mbg5)" />
          <Polygon points="340,115 0,115 340,0"  fill="url(#m5_new_r)"  opacity={0.14} />
          <Polygon points="0,0 170,0 0,115"       fill="url(#m5_new_l)"  opacity={0.14} />
          <Polygon points="340,0 170,0 340,115"   fill="url(#m5_new_tr)" opacity={0.14} />
        </G>
      )}

      {level === 6 && (
        <G>
          <Rect width={340} height={115} fill="url(#mbg6)" />
          <Polygon points="340,115 0,115 340,0"  fill="#bdc6ca" opacity={0.20} />
          <Polygon points="0,0 170,0 0,115"       fill="#fff"    opacity={0.14} />
          <Polygon points="340,0 170,0 340,115"   fill="#bdc6ca" opacity={0.18} />
        </G>
      )}
    </Svg>
  );
}
