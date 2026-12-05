import {dataLocalISO} from './datas';

export type OrigemAgenda = 'agenda' | 'lembrete';
export type FiltroAgenda = 'todos' | 'agenda' | 'lembrete' | 'pendente' | 'concluido';

type DadosAgenda = {
  id: number;
  id_pet: number;
  nome_pet: string;
  titulo: string;
  tipo_evento: string;
  data: string;
  hora: string;
  observacoes: string | null;
};

export type ItemAgenda = DadosAgenda & (
  {origem: 'agenda'; status: null} |
  {origem: 'lembrete'; status: 'pendente' | 'concluido'}
);

export function chaveItemAgenda(item: ItemAgenda): string {
  return `${item.origem}-${item.id_pet}-${item.id}`;
}

export function rotaItemAgenda(item: ItemAgenda): string {
  return `/recursos/${item.origem === 'lembrete' ? 'lembretes' : 'agenda'}/${item.id}`;
}

export function compararDataHora(a: {data: string; hora: string}, b: {data: string; hora: string}): number {
  return a.data.localeCompare(b.data) || a.hora.localeCompare(b.hora);
}

export function filtrarAgenda(itens: ItemAgenda[], filtro: FiltroAgenda): ItemAgenda[] {
  return itens.filter(item => filtro === 'todos' ||
    (filtro === 'agenda' || filtro === 'lembrete' ? item.origem === filtro : item.status === filtro));
}

export function proximosDaAgenda(itens: ItemAgenda[], idPet: number, agora = new Date()): ItemAgenda[] {
  const hoje = dataLocalISO(agora);
  const hora = `${String(agora.getHours()).padStart(2, '0')}:${String(agora.getMinutes()).padStart(2, '0')}`;
  return itens.filter(item => item.id_pet === idPet && item.status !== 'concluido' &&
    (item.data > hoje || (item.data === hoje && item.hora >= hora))).sort(compararDataHora);
}
