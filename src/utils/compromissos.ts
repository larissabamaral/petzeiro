import {brParaISO,dataLocalISO,horaValida,isoParaBR} from './datas';

export type Compromisso = {
  id_compromisso: number;
  id_pet: number;
  nome_pet: string;
  titulo: string;
  tipo_lembrete: string;
  data: string;
  hora: string;
  status: 'pendente'|'concluido';
  observacoes: string|null;
};

export type CamposCompromisso = {
  id_pet: number|null;
  titulo: string;
  tipo: string;
  data: string; // DD/MM/AAAA
  hora: string; // HH:MM
  observacoes: string;
};

export const TIPOS_COMPROMISSO = [
  {valor:'Consulta',texto:'Consulta'},
  {valor:'Vacina',texto:'Vacina'},
  {valor:'Medicamento',texto:'Medicamento'},
  {valor:'Cuidado',texto:'Cuidado'},
  {valor:'Outro',texto:'Outro'},
];

export function camposNovos(idPet:number|null, dataISO:string=dataLocalISO(new Date())):CamposCompromisso {
  return {id_pet:idPet,titulo:'',tipo:'Consulta',data:isoParaBR(dataISO),hora:'09:00',observacoes:''};
}

export function camposExistentes(c:Compromisso):CamposCompromisso {
  return {id_pet:c.id_pet,titulo:c.titulo,tipo:c.tipo_lembrete,
    data:isoParaBR(c.data),hora:c.hora,observacoes:c.observacoes??''};
}

export function corpoValidado(c:CamposCompromisso):{id_pet:number;titulo:string;tipo:string;data:string;hora:string;observacoes:string}|string {
  const iso=brParaISO(c.data);
  if(!c.id_pet||!c.titulo.trim()||c.titulo.trim().length>150||!c.tipo.trim()||c.tipo.length>50||!iso||!horaValida(c.hora)||c.observacoes.length>2000)
    return 'Informe pet, título, tipo, data e horário válidos.';
  return {id_pet:c.id_pet,titulo:c.titulo.trim(),tipo:c.tipo,data:iso,hora:c.hora,observacoes:c.observacoes.trim()};
}
