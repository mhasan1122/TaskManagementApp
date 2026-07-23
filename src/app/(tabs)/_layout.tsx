import { Tabs } from 'expo-router';
import { useColorScheme, Pressable } from 'react-native';
import { Octicons, MaterialIcons } from '@expo/vector-icons';

import { Colors } from '@/constants/theme';

export default function TabLayout() {
  const scheme = useColorScheme();
  const colors = Colors[scheme === 'unspecified' || !scheme ? 'light' : scheme];

  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: '#4f46e5', // Premium violet active color
        tabBarInactiveTintColor: colors.textSecondary,
        tabBarHideOnKeyboard: true,
        tabBarStyle: {
          backgroundColor: colors.background,
          borderTopColor: colors.backgroundElement,
        },
        tabBarButton: (props: any) => (
          <Pressable
            {...props}
            android_ripple={null}
            style={({ pressed }) => [
              props.style,
              { opacity: pressed ? 0.7 : 1, backgroundColor: 'transparent' }
            ]}
          />
        ) as any,
        headerShown: false,
      }}>
      <Tabs.Screen
        name="index"
        options={{
          title: 'Tasks',
          tabBarIcon: ({ color }) => (
            <Octicons name="tasklist" size={22} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="categories"
        options={{
          title: 'Categories',
          tabBarIcon: ({ color }) => (
            <MaterialIcons name="category" size={22} color={color} />
          ),
        }}
      />
    </Tabs>
  );
}
