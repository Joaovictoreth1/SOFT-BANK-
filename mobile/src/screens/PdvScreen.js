import { createElement as h, useState } from 'react';
import { formatBRL, formatPercent, modes, salePreview } from '../services/money.js';
import { Button, Choices, Detail, ErrorText, Field, Panel, Screen, Title, Txt, useAction } from '../ui.js';

const cardBrands = ['Visa', 'Mastercard', 'Elo'].map((name) => [name, name]);
const installments = Array.from({ length: 11 }, (_, index) => [index + 2, `${index + 2}x`]);

export default function PdvScreen({ mutate, notify }) {
  const [amount, setAmount] = useState('');
  const [mode, setMode] = useState('debito');
  const [brand, setBrand] = useState('Visa');
  const [parts, setParts] = useState(2);
  const { busy, error, run } = useAction();
  const count = mode === 'credito_parcelado' ? parts : 1;
  const preview = salePreview(amount, mode, count);

  function submit() {
    run(async () => {
      if (!preview) throw new Error('Informe um valor positivo com até duas casas decimais.');
      await mutate('/transacoes', {
        valor_bruto: preview.amount, modalidade: mode, bandeira: mode === 'pix' ? 'Pix' : brand, parcelas: count
      });
      setAmount('');
      notify('Venda simulada registrada.');
    });
  }

  return h(Screen, null,
    h(Title, { eyebrow: 'NOVA VENDA' }, 'PDV Virtual'),
    h(Panel, null,
      h(Txt, { kind: 'muted' }, 'Nenhum cartão real será cobrado.'),
      h(Field, { label: 'Valor da venda (R$)', keyboardType: 'decimal-pad', placeholder: '1.000,00', value: amount, onChangeText: setAmount, editable: !busy }),
      h(Choices, { label: 'Modalidade', options: modes, value: mode, onChange: setMode }),
      mode === 'credito_parcelado' && h(Choices, { label: 'Parcelas', options: installments, value: parts, onChange: setParts }),
      mode === 'pix' ? h(Detail, { label: 'Bandeira', value: 'Pix' })
        : h(Choices, { label: 'Bandeira', options: cardBrands, value: brand, onChange: setBrand })),
    h(Panel, null,
      h(Txt, { kind: 'heading' }, 'Prévia do recebimento'),
      h(Detail, { label: 'Taxa', value: preview ? `${formatPercent(preview.rate)} · ${formatBRL(preview.fee)}` : '—' }),
      h(Detail, { label: 'Valor líquido', value: preview ? formatBRL(preview.net) : '—' }),
      h(ErrorText, null, error),
      h(Button, { label: busy ? 'Registrando…' : 'Confirmar venda', onPress: submit, primary: true, disabled: busy })));
}
