import { createElement as h, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { colors } from '../theme.js';
import { Button, Choices, ErrorText, Field, Panel, Screen, Sheet, Title, Txt, layout, useAction } from '../ui.js';

const models = ['Soft Bank Pro', 'Soft Bank Mini'].map((model) => [model, model]);
const badge = StyleSheet.create({
  base: { backgroundColor: colors.surfaceLight, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 12, alignSelf: 'flex-start' },
  delivered: { backgroundColor: '#233724' }
});

export default function MachinesScreen({ machines, refresh, refreshing, mutate, notify, account }) {
  const [open, setOpen] = useState(false);
  const [model, setModel] = useState(models[0][0]);
  const [address, setAddress] = useState('');
  const { busy, error, clear, run } = useAction();

  function showOrder() {
    setModel(models[0][0]);
    setAddress('');
    clear();
    setOpen(true);
  }

  function order() {
    run(async () => {
      const trimmed = address.trim();
      if (trimmed && trimmed.length < 5) throw new Error('Informe um endereço de pelo menos 5 caracteres.');
      const { protocolo } = await mutate('/pedidos/adicional', {
        modelo: model, ...(trimmed ? { endereco_entrega: trimmed } : {})
      });
      setOpen(false);
      notify(`Pedido confirmado: ${protocolo}`);
    });
  }

  return h(View, { style: { flex: 1 } },
    h(Screen, { onRefresh: refresh, refreshing },
      h(Title, { eyebrow: 'MEUS EQUIPAMENTOS' }, 'Maquininhas'),
      h(Button, { label: '+ Pedir maquininha', primary: true, onPress: showOrder }),
      machines.length ? machines.map((machine) => h(Panel, { key: machine.id },
        h(Txt, { kind: 'heading' }, machine.modelo),
        h(Txt, { kind: 'accent' }, machine.protocolo),
        h(Txt, { kind: 'muted' }, machine.endereco_entrega),
        h(Txt, { style: [badge.base, machine.status === 'Entregue' && badge.delivered] }, machine.status)))
        : h(Panel, null, h(Txt, { kind: 'muted' }, 'Nenhuma maquininha vinculada.'))),
    h(Sheet, { visible: open, onClose: () => { if (!busy) setOpen(false); } },
      h(Title, { eyebrow: 'NOVO PEDIDO' }, 'Pedir maquininha'),
      h(Panel, null,
        h(Choices, { label: 'Modelo', value: model, options: models, onChange: setModel }),
        h(Field, { label: 'Endereço de entrega (opcional)', maxLength: 250, autoComplete: 'street-address',
          value: address, onChangeText: setAddress, editable: !busy }),
        h(Txt, { kind: 'muted' }, account?.endereco ?
          `Em branco, usaremos o endereço cadastrado: ${account.endereco}.` : 'Em branco, usaremos seu endereço cadastrado.'),
        h(ErrorText, null, error),
        h(View, { style: layout.wrap },
          h(Button, { label: busy ? 'Enviando…' : 'Confirmar pedido', onPress: order, primary: true, disabled: busy }),
          h(Button, { label: 'Cancelar', onPress: () => setOpen(false), disabled: busy })))));
}
