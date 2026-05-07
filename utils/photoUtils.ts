import * as FileSystem from 'expo-file-system/legacy';
import { randomUUID } from './uuid';

export async function savePhotoToDocuments(sourceUri: string): Promise<string> {
  const filename = `photo_${randomUUID()}.jpg`;
  const destUri = `${FileSystem.documentDirectory}${filename}`;
  await FileSystem.copyAsync({ from: sourceUri, to: destUri });
  return destUri;
}

export async function deletePhotoFile(uri: string): Promise<void> {
  try {
    const info = await FileSystem.getInfoAsync(uri);
    if (info.exists) {
      await FileSystem.deleteAsync(uri, { idempotent: true });
    }
  } catch {
    // ファイルが存在しない場合は無視
  }
}
