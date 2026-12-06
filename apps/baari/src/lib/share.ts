import { Platform, Share } from 'react-native';

/** Share sheet on phones; on desktop browsers without one, copy to the clipboard. */
export async function shareText(
  message: string,
  url: string,
): Promise<'shared' | 'copied' | 'failed'> {
  try {
    if (Platform.OS === 'web') {
      const nav = typeof navigator !== 'undefined' ? navigator : undefined;
      if (nav?.share) {
        await nav.share({ text: message, url });
        return 'shared';
      }
      await nav?.clipboard?.writeText(`${message}`);
      return 'copied';
    }
    await Share.share({ message });
    return 'shared';
  } catch {
    return 'failed';
  }
}
