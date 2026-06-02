import { Platform } from 'react-native';
import { InterstitialAd, AdEventType, TestIds } from 'react-native-google-mobile-ads';
import { getSetting, setSetting } from '../db/settings';

export const bannerAdUnitId = __DEV__
  ? TestIds.BANNER
  : Platform.OS === 'ios'
    ? 'ca-app-pub-1043307233758957/8791726401'
    : 'ca-app-pub-1043307233758957/1266264648';

const INTERSTITIAL_AD_UNIT_ID = __DEV__
  ? TestIds.INTERSTITIAL
  : Platform.OS === 'ios'
    ? 'ca-app-pub-1043307233758957/7665512841'
    : 'ca-app-pub-1043307233758957/4898610639';

const AD_DATE_KEY = 'last_ad_shown_date';

export async function canShowAd(): Promise<boolean> {
  try {
    const lastShown = await getSetting(AD_DATE_KEY);
    const today = new Date().toISOString().split('T')[0];
    return lastShown !== today;
  } catch {
    return false;
  }
}

export async function markAdShown(): Promise<void> {
  const today = new Date().toISOString().split('T')[0];
  await setSetting(AD_DATE_KEY, today);
}

export async function showInterstitialAd(): Promise<void> {
  return new Promise((resolve) => {
    const interstitial = InterstitialAd.createForAdRequest(INTERSTITIAL_AD_UNIT_ID, {
      requestNonPersonalizedAdsOnly: true,
    });

    interstitial.addAdEventListener(AdEventType.LOADED, () => {
      interstitial.show();
    });

    interstitial.addAdEventListener(AdEventType.CLOSED, () => {
      resolve();
    });

    interstitial.addAdEventListener(AdEventType.ERROR, () => {
      resolve();
    });

    interstitial.load();
  });
}
