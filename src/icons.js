import React from 'react';
import { Text } from 'react-native';

// Feather glyphs drawn straight from the font embedded in the app (assets/fonts/feather.ttf).
const GLYPHS = {"upload": 61954, "calendar": 61735, "sliders": 61920, "x": 61973, "arrow-left": 61712, "image": 61829, "camera": 61736, "check": 61739, "plus": 61888, "chevron-right": 61744, "clock": 61753, "bell": 61726, "bell-off": 61727, "settings": 61907, "sunrise": 61928, "alert-circle": 61698, "user": 61956, "battery": 61724, "edit-2": 61792, "trash-2": 61941, "chevron-down": 61742, "check-circle": 61740, "sun": 61927, "file-text": 61804, "minus": 61859, "align-left": 61703, "align-center": 61701, "align-right": 61704, "file-plus": 61803, "lock": 61843};

export default function Feather({ name, size = 24, color = '#fff', style }) {
  const code = GLYPHS[name];
  return (
    <Text
      allowFontScaling={false}
      style={[{ fontFamily: 'feather', fontSize: size, color, lineHeight: size + 2, includeFontPadding: false, fontWeight: 'normal', fontStyle: 'normal' }, style]}
    >
      {code ? String.fromCharCode(code) : ''}
    </Text>
  );
}