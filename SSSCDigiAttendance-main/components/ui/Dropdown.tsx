import React, { useState } from 'react';
import {
  View, Text, StyleSheet, Pressable, Modal, FlatList, TouchableOpacity,
} from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { Colors, Radius, Typography, Spacing, Shadow } from '@/constants/theme';

interface DropdownProps {
  label?: string;
  placeholder?: string;
  options: string[];
  value: string;
  onChange: (val: string) => void;
  error?: string;
  required?: boolean;
}

export function Dropdown({ label, placeholder = 'Select...', options, value, onChange, error, required }: DropdownProps) {
  const [open, setOpen] = useState(false);

  return (
    <View style={styles.container}>
      {label ? (
        <Text style={styles.label}>
          {label}
          {required ? <Text style={styles.required}> *</Text> : null}
        </Text>
      ) : null}
      <Pressable
        style={[styles.trigger, error ? styles.errorBorder : null]}
        onPress={() => setOpen(true)}
      >
        <Text style={[styles.triggerText, !value && styles.placeholder]}>
          {value || placeholder}
        </Text>
        <MaterialIcons name="keyboard-arrow-down" size={20} color={Colors.textLight} />
      </Pressable>
      {error ? <Text style={styles.error}>{error}</Text> : null}

      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <Pressable style={styles.backdrop} onPress={() => setOpen(false)} />
        <View style={styles.sheet}>
          <Text style={styles.sheetTitle}>{label || placeholder}</Text>
          <FlatList
            data={options}
            keyExtractor={(item) => item}
            renderItem={({ item }) => (
              <TouchableOpacity
                style={[styles.option, item === value && styles.selectedOption]}
                onPress={() => { onChange(item); setOpen(false); }}
                activeOpacity={0.7}
              >
                <Text style={[styles.optionText, item === value && styles.selectedText]}>{item}</Text>
                {item === value ? <MaterialIcons name="check" size={18} color={Colors.primary} /> : null}
              </TouchableOpacity>
            )}
          />
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { marginBottom: 16 },
  label: { ...Typography.captionMedium, color: Colors.text, marginBottom: 6 },
  required: { color: Colors.error },
  trigger: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: Colors.surface,
    borderRadius: Radius.md,
    borderWidth: 1.5,
    borderColor: Colors.border,
    paddingHorizontal: Spacing.md,
    height: 50,
  },
  errorBorder: { borderColor: Colors.error },
  triggerText: { ...Typography.body, color: Colors.text, flex: 1 },
  placeholder: { color: Colors.textLight },
  error: { ...Typography.small, color: Colors.error, marginTop: 4 },
  backdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.4)' },
  sheet: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: Colors.surface,
    borderTopLeftRadius: Radius.xl,
    borderTopRightRadius: Radius.xl,
    padding: Spacing.lg,
    maxHeight: '60%',
    ...Shadow.large,
  },
  sheetTitle: { ...Typography.heading3, color: Colors.text, marginBottom: Spacing.md },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  selectedOption: { backgroundColor: Colors.surfaceAlt },
  optionText: { ...Typography.body, color: Colors.text },
  selectedText: { color: Colors.primary, fontWeight: '600' },
});
