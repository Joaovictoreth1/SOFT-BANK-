import { createElement as h, useState } from 'react';
import { formatBRL, moneyInput } from '../services/money.js';
import { Button, Choices, ErrorText, Field, Panel, Screen, Title, Txt, useAction } from '../ui.js';

const keyTypes = [['email', 'E-mail'], ['cpf', 'CPF'], ['cnpj', 'CNPJ'], ['telefone', 'Telefone'], ['aleatoria', 'Aleatória']];

export default function PixScreen({ mutate, notify, summary }) {
  const [type, setType] = useState('email');
  const [key, setKey] = useState('');
  const [value, setValue] = useState('');
  const [description, setDescription] = useState('');
  const { busy, error, run } = useAction();

  function submit() {
    run(async () => {
      const valor = moneyInput(value);
      if (!valor) throw new Error('Informe um valor positivo com até duas casas decimais.');
      if (!key.trim()) throw new Error('Informe uma chave Pix fictícia.');
      await mutate('/saques', { tipo_chave: type, chave_pix: key.trim(), valor, descricao: description.trim() });
      setKey('');
      setValue('');
      setDescription('');
      notify('Transferência Pix simulada concluída.');
    });
  }

  return h(Screen, null,
    h(Title, { eyebrow: 'TRANSFERÊNCIA' }, 'Pix / Saque'),
    h(Panel, null,
      h(Txt, { kind: 'muted' }, 'Este saque é simulado. Não informe chaves Pix reais.'),
      summary && h(Txt, { kind: 'accent' }, `Saldo disponível: ${formatBRL(summary.saldo_atual)}`),
      h(Choices, { label: 'Tipo de chave', options: keyTypes, value: type, onChange: setType }),
      h(Field, { label: 'Chave Pix', autoCapitalize: 'none', autoCorrect: false, keyboardType: type === 'email' ? 'email-address' : 'default',
        maxLength: 254, value: key, onChangeText: setKey, editable: !busy }),
      h(Field, { label: 'Valor (R$)', keyboardType: 'decimal-pad', placeholder: '10,00', value, onChangeText: setValue, editable: !busy }),
      h(Field, { label: 'Descrição (opcional)', maxLength: 140, value: description, onChangeText: setDescription, editable: !busy }),
      h(ErrorText, null, error),
      h(Button, { label: busy ? 'Transferindo…' : 'Simular transferência', onPress: submit, primary: true, disabled: busy })));
}
