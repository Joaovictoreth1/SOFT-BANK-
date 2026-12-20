import { createElement as h, useState } from 'react';
import { View } from 'react-native';
import { apiBase, DEMO } from '../services/api.js';
import { Button, ErrorText, Field, Panel, Screen, Title, Txt, layout, useAction } from '../ui.js';

export default function LoginScreen({ base, onLogin, notice }) {
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [url, setUrl] = useState(base);
  const [showSettings, setShowSettings] = useState(false);
  const { busy, error, run } = useAction();

  function login() {
    run(async () => {
      if (!identifier.trim() || !password) throw new Error('Informe seu CPF/CNPJ ou e-mail e sua senha.');
      await onLogin(apiBase(url), { identificador: identifier.trim(), senha: password });
    });
  }

  return h(Screen, null,
    h(Panel, { style: { paddingVertical: 24 } },
      h(Title, { eyebrow: 'SOFT BANK  /  CONTA DIGITAL' }, 'Seu negócio, no controle.'),
      h(Txt, { kind: 'muted' }, 'Acompanhe vendas, recebimentos e maquininhas de onde estiver.')),
    h(Panel, null,
      h(Title, null, 'Entrar na conta'),
      h(Field, { label: 'CPF/CNPJ ou e-mail', autoCapitalize: 'none', autoCorrect: false, autoComplete: 'username', value: identifier, onChangeText: setIdentifier }),
      h(Field, { label: 'Senha', autoComplete: 'current-password', secureTextEntry: true, value: password, onChangeText: setPassword, onSubmitEditing: login }),
      h(ErrorText, null, error || notice),
      h(Button, { label: busy ? 'Entrando…' : 'Entrar', onPress: login, primary: true, disabled: busy }),
      h(Button, { label: 'Preencher conta demo', disabled: busy, onPress: () => {
        setIdentifier(DEMO.identificador);
        setPassword(DEMO.senha);
      } })),
    h(Panel, null,
      h(View, { style: layout.stack },
        h(Button, { label: showSettings ? 'Ocultar configuração da API' : 'Configurar endereço da API', onPress: () => setShowSettings(!showSettings) }),
        showSettings && h(Field, { label: 'URL da API', keyboardType: 'url', autoCapitalize: 'none', autoCorrect: false, value: url, onChangeText: setUrl, editable: !busy }),
        h(Txt, { kind: 'muted' }, showSettings ? 'No celular, use o IP do computador na mesma rede Wi-Fi. O HTTP local é apenas para demonstração.' : 'Ambiente demonstrativo · não use dados financeiros reais.'))));
}
