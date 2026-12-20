import { moneyInput } from './api.js';
import qrcode from './vendor/qrcode.mjs';

const field = (id, value) => id + String(value.length).padStart(2, '0') + value;

function checksum(value) {
  let crc = 0xffff;
  for (const char of value) {
    crc ^= char.charCodeAt(0) << 8;
    for (let bit = 0; bit < 8; bit++) {
      crc = ((crc << 1) ^ (crc & 0x8000 ? 0x1021 : 0)) & 0xffff;
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

export function createPixCharge(value, description = '') {
  const amount = moneyInput(value);
  if (!amount) throw new Error('Informe um valor positivo com até duas casas decimais.');

  const text = description.normalize('NFD').replace(/\p{M}/gu, '')
    .replace(/[^\x20-\x7e]/g, ' ').trim().slice(0, 50);
  const account = field('00', 'br.gov.bcb.pix') + field('01', 'demo@softbank.invalid')
    + (text ? field('02', text) : '');
  const payload = field('00', '01') + field('26', account) + field('52', '0000')
    + field('53', '986') + field('54', Number(amount).toFixed(2)) + field('58', 'BR')
    + field('59', 'SOFT BANK DEMO') + field('60', 'SAO PAULO') + field('62', field('05', '***'))
    + '6304';
  return { amount, payload: payload + checksum(payload), descricao: description.trim() };
}

export function pixQrSvg(payload) {
  const qr = qrcode(0, 'M');
  qr.addData(payload);
  qr.make();
  return qr.createSvgTag({ cellSize: 4, margin: 16, scalable: true, title: 'QR Code Pix demonstrativo' });
}
