import { APP_SCHEME, parseInviteLink } from '@score/core';
import { strings } from '@score/resources';
import { createNavigationContainerRef, DarkTheme, DefaultTheme, NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import React, { useEffect } from 'react';
import { Linking, useColorScheme } from 'react-native';
import { useModel } from '../model';
import { Cadrons } from '../screens/Cadrons';
import { Feedback } from '../screens/Feedback';
import { Invite } from '../screens/Invite';
import { Join } from '../screens/Join';
import { Members } from '../screens/Members';
import { NewGame } from '../screens/NewGame';
import { NewStrand } from '../screens/NewStrand';
import { NewTopic } from '../screens/NewTopic';
import { Photo } from '../screens/Photo';
import { Players } from '../screens/Players';
import { Scan } from '../screens/Scan';
import { Settings } from '../screens/Settings';
import { Sheet } from '../screens/Sheet';
import { Strand } from '../screens/Strand';
import { Strands } from '../screens/Strands';
import { Welcome } from '../screens/Welcome';
import { useColors } from '../ui';
import type { Routes } from './types';

const Stack = createNativeStackNavigator<Routes>();
const navigation = createNavigationContainerRef<Routes>();

const isInviteLink = (url: string | null): url is string =>
  !!url && (url.startsWith(`${APP_SCHEME}://invite/`) || (url.startsWith('https://') && parseInviteLink(url) !== null));

/** `initialLink`: the link that opened the app, if one did. An invitation skips the welcome. */
export function Navigation({ initialLink }: { initialLink: string | null }) {
  const model = useModel();
  const c = useColors();
  const dark = useColorScheme() === 'dark';
  const base = dark ? DarkTheme : DefaultTheme;

  useEffect(() => {
    const subscription = Linking.addEventListener('url', ({ url }) => {
      if (isInviteLink(url) && navigation.isReady()) navigation.navigate('Join', { link: url });
    });
    return () => subscription.remove();
  }, []);

  const start = isInviteLink(initialLink)
    ? { index: 1, routes: [{ name: 'Strands' as const }, { name: 'Join' as const, params: { link: initialLink } }] }
    : { index: 0, routes: [{ name: model.profileName() ? 'Strands' as const : 'Welcome' as const }] };
  return (
    <NavigationContainer
      ref={navigation}
      initialState={start}
      theme={{ ...base, colors: { ...base.colors, primary: c.accent, background: c.background, card: c.surface, text: c.text, border: c.border } }}
    >
      <Stack.Navigator screenOptions={{ headerBackButtonDisplayMode: 'minimal' }}>
        <Stack.Screen name="Welcome" component={Welcome} options={{ headerShown: false }} />
        <Stack.Screen name="Strands" component={Strands} options={{ title: strings.strands.title }} />
        <Stack.Screen name="NewStrand" component={NewStrand} options={{ title: strings.newStrand.title }} />
        <Stack.Screen name="Join" component={Join} options={{ title: strings.join.title }} />
        <Stack.Screen name="Scan" component={Scan} options={{ title: strings.join.scan }} />
        <Stack.Screen name="Strand" component={Strand} options={{ title: '' }} />
        <Stack.Screen name="Invite" component={Invite} options={{ title: strings.invite.title }} />
        <Stack.Screen name="Members" component={Members} options={{ title: strings.members.title }} />
        <Stack.Screen name="NewGame" component={NewGame} options={{ title: strings.newGame.title }} />
        <Stack.Screen name="Sheet" component={Sheet} options={{ title: '' }} />
        <Stack.Screen name="Feedback" component={Feedback} options={{ title: '' }} />
        <Stack.Screen name="NewTopic" component={NewTopic} options={{ title: strings.newTopic.title }} />
        <Stack.Screen name="Photo" component={Photo} options={{ title: strings.photo.title }} />
        <Stack.Screen name="Players" component={Players} options={{ title: strings.players.title }} />
        <Stack.Screen name="Settings" component={Settings} options={{ title: strings.settings.title }} />
        <Stack.Screen name="Cadrons" component={Cadrons} options={{ title: strings.cadrons.title }} />
      </Stack.Navigator>
    </NavigationContainer>
  );
}
