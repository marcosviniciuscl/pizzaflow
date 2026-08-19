export function formatarPreco(centavos: number): string {
  return (centavos / 100).toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  });
}

export function tempoDecorrido(iso: string): string {
  const criado = new Date(iso.replace(' ', 'T') + 'Z').getTime();
  if (Number.isNaN(criado)) return '';
  const minutos = Math.max(0, Math.floor((Date.now() - criado) / 60_000));
  if (minutos < 1) return 'agora';
  if (minutos < 60) return `há ${minutos} min`;
  const horas = Math.floor(minutos / 60);
  if (horas < 24) return `há ${horas}h${minutos % 60 ? ` ${minutos % 60}min` : ''}`;
  return `há ${Math.floor(horas / 24)}d`;
}

export function formatarDataHora(iso: string): string {
  const d = new Date(iso.replace(' ', 'T') + 'Z');
  return d.toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export const STATUS_LABEL: Record<string, string> = {
  pendente: 'Pendente',
  aceito: 'Aceito',
  preparando: 'Preparando',
  pronto: 'Pronto',
  entregue: 'Entregue',
  cancelado: 'Cancelado',
};

export const STATUS_COR: Record<string, string> = {
  pendente: '#e11d48',
  aceito: '#f59e0b',
  preparando: '#ea580c',
  pronto: '#2563eb',
  entregue: '#16a34a',
  cancelado: '#78716c',
};
