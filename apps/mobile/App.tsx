import React from 'react';
import { Image, StatusBar, StyleSheet, Text, useColorScheme, View } from 'react-native';

/** Placeholder until the first screens are generated from design/stories/mobile. */
export default function App() {
  const dark = useColorScheme() === 'dark';
  return (
    <View style={[styles.screen, dark && styles.screenDark]}>
      <StatusBar barStyle={dark ? 'light-content' : 'dark-content'} />
      <Image source={require('./src/assets/logo.png')} style={styles.logo} accessible={false} />
      <Text accessibilityRole="header" style={[styles.title, dark && styles.titleDark]}>
        Sereus Score
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#ffffff' },
  screenDark: { backgroundColor: '#000000' },
  logo: { width: 108, height: 108, resizeMode: 'contain' },
  title: { marginTop: 16, fontSize: 24, fontWeight: '600', color: '#111111' },
  titleDark: { color: '#eeeeee' },
});
