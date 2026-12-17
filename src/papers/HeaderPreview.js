import React from 'react';
import { View, Text, Image, StyleSheet } from 'react-native';
import { LOGO_PT, GAP_PT, headerSizes } from './SchoolStore';

const PAGE_PT = 595; // A4 width in points
const MARGIN_PT = 40;

/**
 * Draws the school header on a white "paper" at true A4 proportions:
 * 1 pt in the real document = (width / 595) dp here.
 * `school` may be a profile or a header snapshot saved inside a paper.
 */
export default function HeaderPreview({ school, width, showPaperLines = true, title }) {
  const k = width / PAGE_PT;
  const pad = MARGIN_PT * k;
  const gap = GAP_PT[school.spacing] * k;
  const logo = school.logoUri ? LOGO_PT[school.logoSize] * k : 0;
  const sizes = headerSizes(school.nameSize);
  const align = school.nameAlign;
  const name = (school.name || 'School name').trim();
  const subtitle = school.subtitle?.trim();
  const address = school.address?.trim();
  const contact = school.contact?.trim();
  const centered = school.logoPosition === 'center';

  const line = (value, size, extra) => (
    <Text
      allowFontScaling={false}
      style={[{ fontFamily: 'serif', fontSize: size * k, lineHeight: size * k * 1.28, textAlign: align, color: '#111' }, extra]}
    >
      {value}
    </Text>
  );

  const logoEl = school.logoUri ? <Image source={{ uri: school.logoUri }} style={{ width: logo, height: logo }} resizeMode="contain" /> : null;

  const text = (
    <View style={centered && logoEl ? { alignSelf: 'stretch' } : { flex: 1, paddingHorizontal: logoEl ? gap : 0 }}>
      {line(school.nameUpper ? name.toUpperCase() : name, sizes.name, { fontWeight: school.nameBold ? '700' : '400' })}
      {!!subtitle && line(subtitle, sizes.subtitle, { marginTop: gap * 0.2 })}
      {!!address && line(address, sizes.small, { marginTop: gap * 0.4 })}
      {!!contact && line(contact, sizes.small, { marginTop: gap * 0.2 })}
    </View>
  );

  const body = centered && logoEl ? (
    <View style={{ alignItems: 'center' }}>
      {logoEl}
      <View style={{ height: gap * 0.6 }} />
      {text}
    </View>
  ) : (
    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
      {school.logoPosition === 'left' && logoEl}
      {text}
      {school.logoPosition === 'right' && logoEl}
    </View>
  );

  const rule = (h) => <View style={{ height: Math.max(1, h * k), backgroundColor: '#111' }} />;
  const sep =
    school.separator === 'thin' ? rule(1) :
    school.separator === 'thick' ? rule(2.5) :
    school.separator === 'double' ? (<View>{rule(1)}<View style={{ height: 2.5 * k }} />{rule(1)}</View>) : null;

  return (
    <View style={[s.paper, { width, paddingHorizontal: pad, paddingVertical: pad * 0.8 }]}>
      {body}
      {!!title && (
        <Text allowFontScaling={false} style={{ fontFamily: 'serif', fontSize: 13 * k, lineHeight: 13 * k * 1.4, fontWeight: '700', textAlign: 'center', color: '#111', marginTop: gap }}>
          {title}
        </Text>
      )}
      {sep ? <View style={{ marginTop: gap * 1.2 }}>{sep}</View> : null}
      {showPaperLines && (
        <View style={{ marginTop: gap * 1.6 }}>
          {[0.92, 1, 0.7].map((w, i) => (
            <View key={i} style={{ height: 4 * k + 1, width: `${w * 100}%`, backgroundColor: '#E3E3E3', borderRadius: 2, marginBottom: 7 * k }} />
          ))}
        </View>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  paper: { backgroundColor: '#FFFFFF', borderRadius: 6, overflow: 'hidden' },
});