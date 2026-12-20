export const DEMO = { identificador: 'loja@softbank.com.br', senha: '123456' };

export function defaultApiUrl(platform) {
  return process.env.EXPO_PUBLIC_API_URL ||
    (platform === 'android' ? 'http://10.0.2.2:3000' : 'http://localhost:3000');
}

export function apiBase(value) {
  const base = value.trim().replace(/\/+$/, '').replace(/\/api$/, '');
  const match = /^(https?):\/\/([a-z\d.-]+)(?::(\d{1,5}))?$/i.exec(base);
  if (!match || (match[3] && (Number(match[3]) < 1 || Number(match[3]) > 65535))) {
    throw new Error('Informe a URL do servidor, por exemplo http://192.168.1.10:3000.');
  }
  const [, protocol, host] = match;
  const local = /^(localhost|127\.\d+\.\d+\.\d+|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+|[\w.-]+\.local)$/i.test(host);
  if (protocol.toLowerCase() === 'http' && !local) {
    throw new Error('Use HTTPS fora da rede local.');
  }
  return base;
}

export async function apiRequest(base, path, { token, body, method = 'GET' } = {}) {
  const headers = { Accept: 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  let response;
  try {
    response = await fetch(`${base}/api${path}`, {
      method, headers, body: body === undefined ? undefined : JSON.stringify(body)
    });
  } catch {
    throw new Error('Não foi possível conectar à API. Confira a URL e a rede.');
  }
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    throw Object.assign(new Error(data?.mensagem || 'Não foi possível concluir a solicitação.'), { status: response.status });
  }
  if (!data) throw new Error('O servidor não retornou dados da API Soft Bank.');
  return data;
}
