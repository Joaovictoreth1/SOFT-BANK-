import { createElement as h, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, StatusBar, StyleSheet, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import * as SecureStore from 'expo-secure-store';
import { apiBase, apiRequest, defaultApiUrl } from './src/services/api.js';
import LoginScreen from './src/screens/LoginScreen.js';
import DashboardScreen from './src/screens/DashboardScreen.js';
import PdvScreen from './src/screens/PdvScreen.js';
import StatementScreen from './src/screens/StatementScreen.js';
import PixScreen from './src/screens/PixScreen.js';
import MachinesScreen from './src/screens/MachinesScreen.js';
import { colors } from './src/theme.js';
import { Button, ErrorText, Txt, layout } from './src/ui.js';

const storageKey = 'soft-bank-session-v1';
const tabs = [
  ['home', 'Início', '⌂', DashboardScreen],
  ['pdv', 'PDV', '+', PdvScreen],
  ['statement', 'Extrato', '≡', StatementScreen],
  ['pix', 'Pix', '↗', PixScreen],
  ['machines', 'Máquinas', '▣', MachinesScreen]
];
const empty = { account: null, summary: null, transactions: [], machines: [] };

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  header: { paddingHorizontal: 18, paddingVertical: 8, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
  banner: { paddingHorizontal: 18, paddingVertical: 8, backgroundColor: colors.surface },
  tabs: { flexDirection: 'row', backgroundColor: colors.surface, borderTopWidth: 1, borderColor: colors.border, paddingHorizontal: 6 },
  tab: { flex: 1, minWidth: 0, minHeight: 54, paddingVertical: 6, alignItems: 'center', justifyContent: 'center',
    borderTopWidth: 2, borderColor: 'transparent' },
  tabActive: { borderColor: colors.accent, backgroundColor: colors.surfaceLight },
  tabLabel: { fontSize: 11, fontWeight: '700', textAlign: 'center' },
  tabIcon: { fontSize: 17, fontWeight: '700' }
});

function BankingApp() {
  const current = useRef(null);
  const revision = useRef(0);
  const storageQueue = useRef(Promise.resolve());
  const [base, setBase] = useState(() => defaultApiUrl(Platform.OS));
  const [session, setSession] = useState(null);
  const [ready, setReady] = useState(false);
  const [data, setData] = useState(empty);
  const [tab, setTab] = useState('home');
  const [hidden, setHidden] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [notice, setNotice] = useState('');
  const [loadError, setLoadError] = useState('');
  const [loginNotice, setLoginNotice] = useState('');

  function persist(value) {
    storageQueue.current = storageQueue.current.catch(() => {}).then(() =>
      SecureStore.setItemAsync(storageKey, JSON.stringify(value)));
    return storageQueue.current;
  }

  function endSession(message = '') {
    const previous = current.current;
    current.current = null;
    revision.current++;
    setSession(null);
    setData(empty);
    setHidden(false);
    setTab('home');
    setRefreshing(false);
    setNotice('');
    setLoadError('');
    setLoginNotice(message);
    if (previous) persist({ base: previous.base }).catch(() => {
      if (!current.current) setLoginNotice('Não foi possível limpar a sessão salva no dispositivo.');
    });
  }

  async function load(active = current.current, savedMovement = false) {
    if (!active || active !== current.current) return;
    const requestNumber = ++revision.current;
    const latest = () => active === current.current && requestNumber === revision.current;
    setRefreshing(true);
    setLoadError('');
    try {
      const options = { token: active.token };
      const [{ cliente }, { transacoes, resumo }, { pedidos }] = await Promise.all([
        apiRequest(active.base, '/auth/me', options),
        apiRequest(active.base, '/transacoes', options),
        apiRequest(active.base, '/pedidos', options)
      ]);
      if (latest()) setData({ account: cliente, transactions: transacoes, summary: resumo, machines: pedidos });
    } catch (failure) {
      if (!latest()) return;
      if (failure.status === 401) return endSession('Sua sessão expirou. Entre novamente.');
      setLoadError(savedMovement ? 'Operação salva, mas não foi possível atualizar o painel.' : failure.message);
    } finally {
      if (latest()) setRefreshing(false);
    }
  }

  useEffect(() => {
    let mounted = true;
    SecureStore.getItemAsync(storageKey).then((stored) => {
      if (!mounted || !stored) return;
      const saved = JSON.parse(stored);
      if (!saved.base) return;
      const address = apiBase(saved.base);
      setBase(address);
      if (!saved.token) return;
      const active = { base: address, token: saved.token };
      current.current = active;
      setSession(active);
      return load(active);
    }).catch(() => {
      if (mounted) setLoginNotice('Não foi possível restaurar a sessão neste dispositivo.');
    }).finally(() => {
      if (mounted) setReady(true);
    });
    return () => { mounted = false; };
  }, []);

  async function login(address, body) {
    const { token } = await apiRequest(address, '/auth/login', { method: 'POST', body });
    const active = { base: address, token };
    await persist(active);
    current.current = active;
    setBase(address);
    setSession(active);
    setLoginNotice('');
    await load(active);
  }

  async function mutate(path, body) {
    const active = current.current;
    if (!active) throw new Error('Entre novamente para continuar.');
    let result;
    try {
      result = await apiRequest(active.base, path, { method: 'POST', token: active.token, body });
    } catch (failure) {
      if (failure.status === 401 && current.current === active) endSession('Sua sessão expirou. Entre novamente.');
      throw failure;
    }
    await load(active, true);
    return result;
  }

  function refresh() {
    return load();
  }

  function navigate(to) {
    setNotice('');
    setTab(to);
  }

  const ActiveScreen = tabs.find(([id]) => id === tab)[3];
  return h(SafeAreaView, { style: styles.root },
    h(StatusBar, { barStyle: 'light-content' }),
    !ready ? h(View, { style: styles.center }, h(ActivityIndicator, { color: colors.accent }), h(Txt, null, 'Carregando a Soft Bank…'))
      : !session ? h(LoginScreen, { base, onLogin: login, notice: loginNotice })
        : h(View, { style: styles.root },
          h(View, { style: [layout.between, styles.header] },
            h(Txt, { kind: 'heading', style: layout.grow }, 'Soft Bank'),
            h(Button, { label: 'Sair', onPress: () => endSession() })),
          loadError && h(View, { style: [layout.wrap, styles.banner] },
            h(ErrorText, null, loadError), h(Button, { label: 'Tentar novamente', onPress: refresh })),
          notice && h(View, { style: [layout.between, styles.banner] },
            h(Txt, { kind: 'accent', style: layout.grow, accessibilityLiveRegion: 'polite' }, notice),
            h(Button, { label: 'OK', onPress: () => setNotice('') })),
          h(ActiveScreen, { ...data, navigate, mutate, refresh, refreshing, notify: (message) => {
            if (current.current === session) setNotice(message);
          }, hidden, toggleBalance: () => setHidden(!hidden) }),
          h(View, { style: styles.tabs, accessibilityRole: 'tablist' },
            tabs.map(([id, label, icon]) => h(Pressable, {
              key: id, onPress: () => navigate(id), accessibilityRole: 'tab', accessibilityState: { selected: id === tab },
              style: [styles.tab, id === tab && styles.tabActive]
            }, h(Txt, { kind: id === tab ? 'accent' : 'muted', style: styles.tabIcon, accessibilityElementsHidden: true }, icon),
            h(Txt, { kind: id === tab ? 'accent' : 'muted', style: styles.tabLabel }, label))))));
}

export default function App() {
  return h(SafeAreaProvider, null, h(BankingApp));
}
