import { ScrollView, StyleSheet, Text, View, Pressable } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Stack, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../contexts/ThemeContext';
import type { AppTheme } from '../constants/themes';

export default function TermsOfServiceScreen() {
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
          <Text style={styles.backButtonText}>利用規約</Text>
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Text style={styles.meta}>制定日：2026年5月21日</Text>
        <Text style={styles.meta}>運営者：しょくぱん</Text>

        <Text style={styles.intro}>
          本利用規約（以下「本規約」）は、しょくぱん（以下「運営者」）が提供する
          つくろご（以下「本アプリ」）の利用条件を定めるものです。
          本アプリをご利用の際は、本規約に同意したものとみなします。
        </Text>

        <SectionTitle title="1. 利用規約の適用" theme={theme} />
        <Text style={styles.body}>
          本規約は、本アプリのすべての利用者（以下「ユーザー」）に適用されます。
          ユーザーは本アプリを利用することで、本規約に同意したものとみなします。
        </Text>

        <SectionTitle title="2. 禁止事項" theme={theme} />
        <Text style={styles.body}>
          ユーザーは、本アプリの利用にあたり、以下の行為を行ってはなりません。
        </Text>
        <Text style={styles.bullet}>・ 法令または公序良俗に違反する行為</Text>
        <Text style={styles.bullet}>・ 本アプリの運営を妨害する行為</Text>
        <Text style={styles.bullet}>・ リバースエンジニアリング・逆コンパイル・逆アセンブル等</Text>
        <Text style={styles.bullet}>・ その他、運営者が不適切と判断する行為</Text>

        <SectionTitle title="3. 免責事項" theme={theme} />
        <Text style={styles.body}>
          運営者は、以下の事項について一切の責任を負いません。
        </Text>
        <Text style={styles.bullet}>・ 本アプリの内容の正確性・完全性・有用性</Text>
        <Text style={styles.bullet}>・ 本アプリの利用または利用不能により生じた損害</Text>
        <Text style={styles.bullet}>・ データの消失・破損</Text>
        <Text style={[styles.bullet, styles.bulletLast]}>
          ・ 表示される節約額等の計算結果はあくまで目安であり、
          実際の金額と異なる場合があります
        </Text>

        <SectionTitle title="4. サービスの変更・停止" theme={theme} />
        <Text style={styles.body}>
          運営者は、ユーザーへの事前通知なく、本アプリの内容を変更、
          または提供を停止することがあります。
          これによりユーザーに生じた損害について、運営者は責任を負いません。
        </Text>

        <SectionTitle title="5. 利用規約の変更" theme={theme} />
        <Text style={styles.body}>
          運営者は、必要と判断した場合、本規約を変更することがあります。
          変更後の利用規約は、本アプリ上に掲示した時点から効力を生じるものとします。
        </Text>

        <SectionTitle title="6. お問い合わせ" theme={theme} />
        <Text style={styles.body}>
          本規約に関するお問い合わせは、以下のメールアドレスまでご連絡ください。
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
    bulletLast: { marginBottom: 6 },
    email: {
      fontSize: 14,
      color: theme.primary,
      fontWeight: '600',
      marginTop: 4,
    },
    footer: { height: 40 },
  });
}
