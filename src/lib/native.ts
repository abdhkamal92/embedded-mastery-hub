import { Capacitor } from '@capacitor/core';

/** Android integration: hardware back button walks the in-app history, status bar follows the theme. */
export async function initNative(goBack: () => void, canGoBack: () => boolean) {
  if (!Capacitor.isNativePlatform()) return;
  const { App } = await import('@capacitor/app');
  App.addListener('backButton', () => {
    if (canGoBack()) goBack();
    else App.exitApp();
  });
}

export async function setStatusBar(dark: boolean) {
  if (!Capacitor.isNativePlatform()) return;
  const { StatusBar, Style } = await import('@capacitor/status-bar');
  try {
    await StatusBar.setStyle({ style: dark ? Style.Dark : Style.Light });
    await StatusBar.setBackgroundColor({ color: dark ? '#0a0a0a' : '#fafaf9' });
  } catch {
    /* not supported on this Android version */
  }
}
