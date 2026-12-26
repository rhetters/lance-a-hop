// Which home the game is in: a store app, or a page on the web.
import { Capacitor } from '@capacitor/core';

export const inApp = Capacitor.isNativePlatform();
export const onIPhone = Capacitor.getPlatform() === 'ios';
