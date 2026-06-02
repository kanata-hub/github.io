import { ScrollView, StyleSheet, Text, View, Pressable } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Stack, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../contexts/ThemeContext';
import type { AppTheme } from '../constants/themes';

export default function PrivacyPolicyScreen() {
  const router = useRouter();
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const styles = createStyles(theme);

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      <Stack.Screen options={{ headerShown: false }} />
      <StatusBar backgroundColor={theme.primary} style="light" />

      <View style={[styles.header, { paddingTop: insets.top + 16 }]}>
        <Pressable onPress={() => router.back()} hitSlop={8} style={styles.backButton}>
          <Ionicons name="chevron-back" size={20} color="#fff" />
          <Text style={styles.backButtonText}>プライバシーポリシー</Text>
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Text style={styles.meta}>制定日：2026年5月21日</Text>
        <Text style={styles.meta}>運営者：しょくぱん</Text>
        <Text style={styles.meta}>アプリ名：つくろご</Text>

        <Text style={styles.intro}>
          しょくぱん（以下「運営者」）は、つくろご（以下「本アプリ」）における
          ユーザーの個人情報の取扱いについて、以下のとおりプライバシーポリシーを定めます。
        </Text>

        <SectionTitle title="1. 収集する情報と利用目的" theme={theme} />
        <Text style={styles.body}>
          本アプリは、以下の情報を収集します。
        </Text>
        <InfoRow label="食材・料理データ" desc="ユーザーが入力した食材名・価格・料理名・写真等。アプリの機能提供のために使用します。" styles={styles} />
        <InfoRow label="設定情報" desc="カラーテーマ・外食単価等の設定値。アプリの機能提供のために使用します。" styles={styles} />
        <InfoRow label="Googleアカウント情報" desc="メールアドレス等。Googleドライブへのバックアップ機能を使用する場合のみ収集します。" styles={styles} />

        <SectionTitle title="2. データの保存場所" theme={theme} />
        <Text style={styles.body}>
          ユーザーが入力したデータは、原則としてユーザーのデバイス内にのみ保存されます。
        </Text>
        <Text style={styles.body}>
          Googleドライブバックアップ機能を有効にした場合、ユーザー自身のGoogleドライブに保存されます。
          このデータに運営者はアクセスできません。
        </Text>

        <SectionTitle title="3. 第三者への情報提供" theme={theme} />
        <Text style={styles.body}>
          運営者は、以下の場合を除き、ユーザーの情報を第三者に提供しません。
        </Text>
        <Text style={styles.bullet}>・ ユーザーの同意がある場合</Text>
        <Text style={styles.bullet}>・ 法令に基づく場合</Text>
        <Text style={styles.bullet}>・ 人の生命・身体・財産の保護のために必要な場合</Text>

        <SectionTitle title="4. 利用している外部サービス" theme={theme} />
        <Text style={styles.bullet}>・ Google Drive API（バックアップ機能）</Text>
        <Text style={styles.bullet}>・ Expo / EAS（アプリ開発・配信基盤）</Text>
        <Text style={styles.bullet}>・ Google AdMob（広告配信）</Text>
        <Text style={styles.body}>
          各サービスのプライバシーポリシーについては、各サービスの公式サイトをご確認ください。
        </Text>

        <SectionTitle title="5. カメラ・写真へのアクセス" theme={theme} />
        <Text style={styles.body}>
          本アプリは、料理の写真撮影・登録のためにカメラおよびフォトライブラリへのアクセスを求めることがあります。
          取得した画像データはデバイス内にのみ保存され、外部に送信されることはありません。
        </Text>

        <SectionTitle title="6. プライバシーポリシーの変更" theme={theme} />
        <Text style={styles.body}>
          本ポリシーの内容は、必要に応じて変更することがあります。
          変更した場合は、本アプリ上でお知らせします。
        </Text>

        <SectionTitle title="7. お問い合わせ" theme={theme} />
        <Text style={styles.body}>
          プライバシーポリシーに関するお問い合わせは、以下のメールアドレスまでご連絡ください。
        </Text>
        <Text style={styles.email}>shock04pan15@gmail.com</Text>

        <View style={styles.footer} />
      </ScrollView>
    </SafeAreaView>
  );
}

function SectionTitle({ title, theme }: { title: string; theme: AppTheme }) {
  return (
    <Text style={[titleStyle.text, { color: theme.primary }]}>{title}</Text>
  );
}

const titleStyle = StyleSheet.create({
  text: { fontSize: 15, fontWeight: '700', marginTop: 24, marginBottom: 8 },
});

function InfoRow({ label, desc, styles }: { label: string; desc: string; styles: ReturnType<typeof createStyles> }) {
  return (
    <View style={styles.infoRow}>
      <Text style={styles.infoLabel}>{label}</Text>
      <Text style={styles.infoDesc}>{desc}</Text>
    </View>
  );
}

function createStyles(theme: AppTheme) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: '#fff' },
    header: {
      paddingHorizontal: 16,
      paddingBottom: 16,
      backgroundColor: theme.primary,
    },
    backButton: { flexDirection: 'row', alignItems: 'center', gap: 4 },
    backButtonText: { fontSize: 17, color: '#fff' },
    content: { padding: 20 },
    meta: { fontSize: 13, color: '#888', lineHeight: 22 },
    intro: {
      fontSize: 14,
      color: '#444',
      lineHeight: 24,
      marginTop: 16,
    },
    body: {
      fontSize: 14,
      color: '#333',
      lineHeight: 25,
      marginBottom: 6,
    },
    bullet: {
      fontSize: 14,
      color: '#333',
      lineHeight: 25,
      paddingLeft: 8,
    },
    infoRow: {
      marginBottom: 10,
      paddingLeft: 8,
      borderLeftWidth: 3,
      borderLeftColor: theme.primary,
    },
    infoLabel: { fontSize: 14, fontWeight: '700', color: '#1A1A1A', marginBottom: 2 },
    infoDesc: { fontSize: 13, color: '#555', lineHeight: 22 },
    email: {
      fontSize: 14,
      color: theme.primary,
      fontWeight: '600',
      marginTop: 4,
    },
    footer: { height: 40 },
  });
}
