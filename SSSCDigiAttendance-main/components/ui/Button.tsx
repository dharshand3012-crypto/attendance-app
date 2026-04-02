import React from 'react';
import { Pressable, Text, ActivityIndicator, StyleSheet, View } from 'react-native';
import { Colors, Radius, Typography, Shadow } from '@/constants/theme';

interface ButtonProps {
  title: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
  loading?: boolean;
  disabled?: boolean;
  fullWidth?: boolean;
  icon?: React.ReactNode;
}

export function Button({
  title,
  onPress,
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled = false,
  fullWidth = true,
  icon,
}: ButtonProps) {
  const styles = getStyles(variant, size);

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [
        styles.base,
        fullWidth && { alignSelf: 'stretch' },
        (disabled || loading) && styles.disabled,
        pressed && styles.pressed,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={variant === 'outline' || variant === 'ghost' ? Colors.primary : Colors.white} size="small" />
      ) : (
        <View style={stylesBase.row}>
          {icon && <View style={stylesBase.icon}>{icon}</View>}
          <Text style={styles.text}>{title}</Text>
        </View>
      )}
    </Pressable>
  );
}

function getStyles(variant: string, size: string) {
  const heights = { sm: 40, md: 50, lg: 56 };
  const height = heights[size as keyof typeof heights] || 50;

  const base: any = {
    height,
    borderRadius: Radius.md,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: size === 'sm' ? 16 : 24,
  };

  const textBase: any = {
    ...Typography.button,
    fontSize: size === 'sm' ? 14 : 16,
  };

  if (variant === 'primary') {
    return StyleSheet.create({
      base: { ...base, backgroundColor: Colors.primary, ...Shadow.medium },
      text: { ...textBase, color: Colors.white },
      disabled: { opacity: 0.5 },
      pressed: { opacity: 0.85 },
    });
  }

  if (variant === 'secondary') {
    return StyleSheet.create({
      base: { ...base, backgroundColor: Colors.accent, ...Shadow.small },
      text: { ...textBase, color: Colors.white },
      disabled: { opacity: 0.5 },
      pressed: { opacity: 0.85 },
    });
  }

  if (variant === 'outline') {
    return StyleSheet.create({
      base: { ...base, backgroundColor: 'transparent', borderWidth: 1.5, borderColor: Colors.primary },
      text: { ...textBase, color: Colors.primary },
      disabled: { opacity: 0.5 },
      pressed: { backgroundColor: Colors.surfaceAlt },
    });
  }

  if (variant === 'ghost') {
    return StyleSheet.create({
      base: { ...base, backgroundColor: 'transparent' },
      text: { ...textBase, color: Colors.primary },
      disabled: { opacity: 0.5 },
      pressed: { backgroundColor: Colors.surfaceAlt },
    });
  }

  if (variant === 'danger') {
    return StyleSheet.create({
      base: { ...base, backgroundColor: Colors.error },
      text: { ...textBase, color: Colors.white },
      disabled: { opacity: 0.5 },
      pressed: { opacity: 0.85 },
    });
  }

  return StyleSheet.create({
    base,
    text: textBase,
    disabled: { opacity: 0.5 },
    pressed: { opacity: 0.85 },
  });
}

const stylesBase = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  icon: {},
});
