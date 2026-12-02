import { Alert, Platform } from 'react-native';

function canUseBrowserDialog(): boolean {
  return Platform.OS === 'web' && typeof window !== 'undefined';
}

export function notify(title: string, message?: string) {
  if (canUseBrowserDialog()) {
    window.alert(message ? `${title}\n\n${message}` : title);
    return;
  }
  Alert.alert(title, message);
}

export function confirmAction(
  title: string,
  message: string,
  confirmLabel: string,
  onConfirm: () => void,
  destructive = false,
) {
  if (canUseBrowserDialog()) {
    if (window.confirm(`${title}\n\n${message}`)) onConfirm();
    return;
  }
  Alert.alert(title, message, [
    { text: 'Cancel', style: 'cancel' },
    { text: confirmLabel, style: destructive ? 'destructive' : 'default', onPress: onConfirm },
  ]);
}
