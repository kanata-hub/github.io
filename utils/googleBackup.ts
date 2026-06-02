import { GoogleSignin } from '@react-native-google-signin/google-signin';
import { getSetting, setSetting } from '../db/settings';
import { exportAllData, importAllData } from './backupData';

const BACKUP_FILENAME = 'recipe_cost_backup.json';
const DRIVE_FILES_URL = 'https://www.googleapis.com/drive/v3/files';
const DRIVE_UPLOAD_URL = 'https://www.googleapis.com/upload/drive/v3/files';

export type GoogleUser = {
  name: string | null;
  email: string;
};

export function configureGoogleSignIn(): void {
  GoogleSignin.configure({
    webClientId: '841594053539-nkugr1v1motmm51olg4uqf8ga5t0dedd.apps.googleusercontent.com',
    iosClientId: '841594053539-cpbu6ghk7j0cda5931ak9mgmjgnh819u.apps.googleusercontent.com',
    scopes: ['https://www.googleapis.com/auth/drive.file'],
    offlineAccess: true,
  });
}

export async function signInToGoogle(): Promise<GoogleUser> {
  await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
  const response = await GoogleSignin.signIn();
  if (response.type !== 'success') {
    throw new Error('サインインがキャンセルされました');
  }
  return {
    name: response.data.user.name,
    email: response.data.user.email,
  };
}

export async function signOutFromGoogle(): Promise<void> {
  await GoogleSignin.signOut();
}

export function getGoogleCurrentUser(): GoogleUser | null {
  const userInfo = GoogleSignin.getCurrentUser();
  if (!userInfo) return null;
  return {
    name: userInfo.user.name,
    email: userInfo.user.email,
  };
}

async function getAccessToken(): Promise<string> {
  const { accessToken } = await GoogleSignin.getTokens();
  return accessToken;
}

async function findBackupFileId(accessToken: string): Promise<string | null> {
  const res = await fetch(
    `${DRIVE_FILES_URL}?spaces=appDataFolder&q=name%3D'${BACKUP_FILENAME}'&fields=files(id)`,
    { headers: { Authorization: `Bearer ${accessToken}` } },
  );
  if (!res.ok) return null;
  const json = await res.json() as { files?: Array<{ id: string }> };
  return json.files?.[0]?.id ?? null;
}

export async function uploadBackup(): Promise<void> {
  const accessToken = await getAccessToken();
  const jsonData = await exportAllData();
  const existingId = await findBackupFileId(accessToken);

  if (existingId) {
    const res = await fetch(`${DRIVE_UPLOAD_URL}/${existingId}?uploadType=media`, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: jsonData,
    });
    if (!res.ok) throw new Error(`アップロードに失敗しました (${res.status})`);
  } else {
    const boundary = 'rca_backup_boundary';
    const metadata = JSON.stringify({ name: BACKUP_FILENAME, parents: ['appDataFolder'] });
    const body = [
      `--${boundary}`,
      'Content-Type: application/json; charset=UTF-8',
      '',
      metadata,
      `--${boundary}`,
      'Content-Type: application/json',
      '',
      jsonData,
      `--${boundary}--`,
    ].join('\r\n');

    const res = await fetch(`${DRIVE_UPLOAD_URL}?uploadType=multipart`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': `multipart/related; boundary=${boundary}`,
      },
      body,
    });
    if (!res.ok) throw new Error(`バックアップの作成に失敗しました (${res.status})`);
  }

  await setSetting('last_backup_at', new Date().toISOString());
}

export async function downloadAndRestore(): Promise<void> {
  const accessToken = await getAccessToken();
  const fileId = await findBackupFileId(accessToken);
  if (!fileId) throw new Error('バックアップが見つかりません');

  const res = await fetch(`${DRIVE_FILES_URL}/${fileId}?alt=media`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) throw new Error('バックアップのダウンロードに失敗しました');

  const jsonData = await res.text();
  await importAllData(jsonData);
}

// アプリ起動時の自動バックアップ（1時間以上経過している場合のみ）
export async function autoBackup(): Promise<void> {
  try {
    const user = getGoogleCurrentUser();
    if (!user) return;

    const lastBackupStr = await getSetting('last_backup_at');
    if (lastBackupStr) {
      const diffMs = Date.now() - new Date(lastBackupStr).getTime();
      if (diffMs < 60 * 60 * 1000) return;
    }

    await uploadBackup();
  } catch {
    // 自動バックアップのエラーはサイレントに処理
  }
}
