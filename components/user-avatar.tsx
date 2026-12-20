import React from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';

import { useAppTheme } from '@/context/ThemeContext';
import { getAvatarInitial } from '@/utils/profilePicture';

export interface UserAvatarProps {
  uri?: string | null;
  name?: string | null;
  username?: string | null;
  size?: number;
  borderColor?: string;
  borderWidth?: number;
  imageTestID?: string;
  placeholderTestID?: string;
}

/**
 * Circular user avatar rendering a profile photo URI or a cobalt initial badge fallback.
 */
export function UserAvatar({
  uri,
  name,
  username,
  size = 40,
  borderColor,
  borderWidth = 0,
  imageTestID,
  placeholderTestID,
}: UserAvatarProps): React.JSX.Element {
  const { colors, fonts } = useAppTheme();
  const trimmedUri = typeof uri === 'string' ? uri.trim() : '';

  if (trimmedUri.length > 0) {
    return (
      <Image
        source={{ uri: trimmedUri }}
        testID={imageTestID}
        resizeMode="cover"
        style={{
          width: size,
          height: size,
          borderRadius: size / 2,
          borderWidth,
          borderColor,
          backgroundColor: colors.surface,
        }}
      />
    );
  }

  return (
    <View
      testID={placeholderTestID}
      style={[
        styles.placeholder,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          borderWidth,
          borderColor,
          backgroundColor: colors.accentSolid,
        },
      ]}
    >
      <Text
        numberOfLines={1}
        style={{
          color: colors.paper,
          fontFamily: fonts.display,
          fontSize: Math.max(12, Math.round(size * 0.4)),
        }}
      >
        {getAvatarInitial(name, username)}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  placeholder: {
    justifyContent: 'center',
    alignItems: 'center',
  },
});
