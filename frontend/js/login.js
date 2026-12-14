import { apiRequest, saveToken, showToast } from './api.js';

const form = document.querySelector('#login-form');
const submit = form.querySelector('[type="submit"]');
const errorMessage = document.querySelector('#login-error');
document.querySelector('#fill-demo').addEventListener('click', () => {
  form.elements.identificador.value = 'loja@softbank.com.br';
  form.elements.senha.value = '123456';
  errorMessage.textContent = '';
  submit.focus();
});

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  errorMessage.textContent = '';
  submit.disabled = true;
  try {
    const { token } = await apiRequest('/auth/login', {
      method: 'POST', auth: false, body: Object.fromEntries(new FormData(form))
    });
    saveToken(token);
    location.replace('/dashboard');
  } catch (error) {
    errorMessage.textContent = error.message;
    showToast(error.message, 'error');
  } finally {
    submit.disabled = false;
  }
});
