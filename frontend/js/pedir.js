import { apiRequest, maskDocument, maskPhone, saveToken, showToast, validDocument } from './api.js';

const form = document.querySelector('#order-form');
const { documento, telefone } = form.elements;
const documentError = document.querySelector('#document-error');
const errorMessage = document.querySelector('#order-error');
const submit = form.querySelector('[type="submit"]');
const requestedModel = new URLSearchParams(location.search).get('modelo');
for (const option of form.elements.modelo) {
  if (option.value === requestedModel) option.checked = true;
}

function checkDocument() {
  const invalid = Boolean(documento.value) && !validDocument(documento.value);
  documentError.textContent = invalid ? 'Informe um CPF ou CNPJ válido.' : '';
  documento.setCustomValidity(documentError.textContent);
  if (invalid) documento.setAttribute('aria-invalid', 'true');
  else documento.removeAttribute('aria-invalid');
}

documento.addEventListener('input', () => {
  documento.value = maskDocument(documento.value);
  if (documentError.textContent) checkDocument();
});
documento.addEventListener('blur', checkDocument);
documento.addEventListener('invalid', checkDocument);
telefone.addEventListener('input', () => { telefone.value = maskPhone(telefone.value); });

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  checkDocument();
  if (!form.reportValidity()) return;
  errorMessage.textContent = '';
  submit.disabled = true;
  try {
    const { protocolo, token } = await apiRequest('/pedidos', {
      method: 'POST', auth: false, body: Object.fromEntries(new FormData(form))
    });
    saveToken(token);
    document.querySelector('#order-protocol').textContent = protocolo;
    document.querySelector('#order-panel').hidden = true;
    const success = document.querySelector('#order-success');
    success.hidden = false;
    success.querySelector('h2').focus();
    form.reset();
    showToast('Pedido confirmado!');
  } catch (error) {
    errorMessage.textContent = error.message;
    showToast(error.message, 'error');
  } finally {
    submit.disabled = false;
  }
});
