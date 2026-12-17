import React from 'react';
import { Image } from 'react-native';
import { SvgXml } from 'react-native-svg';
import { builtIn, svgOf } from './Pictures';

export default function Picture({ source, size }) {
  if (!source) return null;
  const p = builtIn(source);
  if (p) return <SvgXml xml={svgOf(p)} width={size} height={size} />;
  if (source.startsWith('b:')) return null;
  return <Image source={{ uri: source }} style={{ width: size, height: size }} resizeMode="contain" />;
}