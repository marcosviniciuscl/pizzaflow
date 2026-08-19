import axios, { AxiosError } from 'axios';

export class ErroApi extends Error {
  status: number;
  constructor(mensagem: string, status: number) {
    super(mensagem);
    this.status = status;
  }
}

const http = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL ?? '/api',
  timeout: 20000,
});

http.interceptors.request.use((config) => {
  const token = localStorage.getItem('pizzaflow_token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

http.interceptors.response.use(
  (res) => res,
  (erro: AxiosError<{ erro?: string }>) => {
    const mensagem = erro.response?.data?.erro ?? 'Falha de comunicação com o servidor.';
    return Promise.reject(new ErroApi(mensagem, erro.response?.status ?? 0));
  },
);

export default http;
