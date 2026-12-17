import React, { useEffect, useRef } from 'react';
import { Animated, Pressable, StyleSheet } from 'react-native';
import { useVideoPlayer, VideoView } from 'expo-video';

// The 5 second opening video (with sound), played every time the app is opened.
// Tap anywhere to skip. If the video cannot play for any reason, the app simply continues.
//   onReady: first picture is on screen (the phone's own splash can be removed now)
//   onDone:  video finished or skipped (this layer can be removed)
export default function SplashVideo({ onReady, onDone }) {
  const fade = useRef(new Animated.Value(1)).current;
  const ended = useRef(false);
  const readied = useRef(false);

  const ready = () => {
    if (readied.current) return;
    readied.current = true;
    onReady();
  };
  const finish = () => {
    if (ended.current) return;
    ended.current = true;
    ready();
    Animated.timing(fade, { toValue: 0, duration: 380, useNativeDriver: true }).start(() => onDone());
  };

  const player = useVideoPlayer(require('../assets/splash.mp4'), (p) => {
    p.loop = false;
    p.muted = true;
    p.volume = 0;
    p.play();
  });

  useEffect(() => {
    const a = player.addListener('playToEnd', finish);
    const b = player.addListener('statusChange', ({ status }) => { if (status === 'error') finish(); });
    const early = setTimeout(ready, 2000); // never keep the phone's splash waiting for the video
    const hard = setTimeout(finish, 7500); // safety net
    return () => { a.remove(); b.remove(); clearTimeout(early); clearTimeout(hard); };
  }, [player]);

  return (
    <Animated.View style={[StyleSheet.absoluteFill, { opacity: fade, backgroundColor: '#07140E', zIndex: 100, elevation: 100 }]}>
      <Pressable style={StyleSheet.absoluteFill} onPress={finish}>
        <VideoView
          player={player}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
          nativeControls={false}
          allowsFullscreen={false}
          allowsPictureInPicture={false}
          onFirstFrameRender={ready}
        />
      </Pressable>
    </Animated.View>
  );
}