import React, { useState } from 'react';
import { View, Text, TextInput, StyleSheet, Pressable, TextInputProps } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { Colors, Radius, Typography, Spacing } from '@/constants/theme';

interface InputProps extends TextInputProps {
  label?: string;
  error?: string;
  icon?: keyof typeof MaterialIcons.glyphMap;
  secureToggle?: boolean;
  required?: boolean;
}

export function Input({ label, error, icon, secureToggle, required, ...props }: InputProps) {
  const [focused, setFocused] = useState(false);
  const [shown, setShown] = useState(false);

  return (
    <View style={styles.container}>
      {label ? (
        <Text style={styles.label}>
          {label}
          {required ? <Text style={styles.required}> *</Text> : null}
        </Text>
      ) : null}
      <View
        style={[
          styles.inputRow,
          focused && styles.focused,
          error ? styles.errorBorder : null,
        ]}
      >
        {icon ? (
          <MaterialIcons name={icon} size={18} color={focused ? Colors.primary : Colors.textLight} style={styles.icon} />
        ) : null}
        <TextInput
          {...props}
          secureTextEntry={secureToggle ? !shown : props.secureTextEntry}
          style={[styles.input, props.style]}
          placeholderTextColor={Colors.textLight}
          onFocus={(e) => { setFocused(true); props.onFocus?.(e); }}
          onBlur={(e) => { setFocused(false); props.onBlur?.(e); }}
          accessibilityLabel={label}
        />
        {secureToggle ? (
          <Pressable onPress={() => setShown(!shown)} style={styles.eyeBtn} hitSlop={8}>
            <MaterialIcons name={shown ? 'visibility' : 'visibility-off'} size={18} color={Colors.textLight} />
          </Pressable>
        ) : null}
      </View>
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { marginBottom: 16 },
  label: { ...Typography.captionMedium, color: Colors.text, marginBottom: 6 },
  required: { color: Colors.error },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surface,
    borderRadius: Radius.md,
    borderWidth: 1.5,
    borderColor: Colors.border,
    paddingHorizontal: Spacing.md,
    minHeight: 50,
  },
  focused: { borderColor: Colors.primary },
  errorBorder: { borderColor: Colors.error },
  icon: { marginRight: 8 },
  input: {
    flex: 1,
    ...Typography.body,
    color: Colors.text,
    paddingVertical: 12,
    includeFontPadding: false,
  },
  eyeBtn: { paddingLeft: 8 },
  error: { ...Typography.small, color: Colors.error, marginTop: 4 },
});
