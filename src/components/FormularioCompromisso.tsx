import {View} from 'react-native';
import {Botao,Campo,DataCampo,Escolha,HoraCampo,SeletorPet} from './PetUI';
import type {Pet} from '../utils/requisicoes';
import {TIPOS_COMPROMISSO,type CamposCompromisso} from '../utils/compromissos';

type Props={
  pets:Pet[];
  campos:CamposCompromisso;
  onChange:(campos:CamposCompromisso)=>void;
  onSalvar:()=>void;
  salvando:boolean;
  editando:boolean;
};
export default function FormularioCompromisso({pets,campos,onChange,onSalvar,salvando,editando}:Props){
  const mudar=<K extends keyof CamposCompromisso>(chave:K,valor:CamposCompromisso[K])=>onChange({...campos,[chave]:valor});
  const tipos=TIPOS_COMPROMISSO.some(op=>op.valor===campos.tipo)
    ? TIPOS_COMPROMISSO
    : [...TIPOS_COMPROMISSO,{valor:campos.tipo,texto:campos.tipo}];
  return <View>
    <SeletorPet pets={pets} idPet={campos.id_pet} onChange={v=>mudar('id_pet',v)}/>
    <Campo rotulo="Título" valor={campos.titulo} onChange={v=>mudar('titulo',v)} placeholder="Ex.: Consulta veterinária"/>
    <Escolha rotulo="Tipo de compromisso" opcoes={tipos} valor={campos.tipo} onChange={v=>mudar('tipo',v)}/>
    <DataCampo rotulo="Data" valor={campos.data} onChange={v=>mudar('data',v)}/>
    <HoraCampo valor={campos.hora} onChange={v=>mudar('hora',v)}/>
    <Campo rotulo="Observações" valor={campos.observacoes} onChange={v=>mudar('observacoes',v)} multiline placeholder="Informações adicionais (opcional)"/>
    <Botao titulo={salvando?'Salvando...':editando?'Salvar alterações':'Salvar compromisso'} desabilitado={salvando} onPress={onSalvar}/>
  </View>;
}
