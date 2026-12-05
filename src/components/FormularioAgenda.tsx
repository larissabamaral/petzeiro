import {useState} from 'react';
import {Text, View} from 'react-native';
import {Botao, Campo, DataCampo, Escolha, HoraCampo, SeletorPet, uistyle} from './PetUI';
import {brParaISO, horaValida, isoParaBR} from '../utils/datas';
import {requisicao, type Pet} from '../utils/requisicoes';
import type {OrigemAgenda} from '../utils/agenda';

type Props = {
  origem: OrigemAgenda;
  pets: Pet[];
  petInicial?: number | null;
  dataInicial: string;
  apiUrl: string;
  token: string;
  onSalvo: (data: string) => void;
};

export default function FormularioAgenda({origem, pets, petInicial, dataInicial, apiUrl, token, onSalvo}: Props) {
  const lembrete = origem === 'lembrete';
  const [idPet, setIdPet] = useState<number | null>(petInicial ?? pets[0]?.id_pet ?? null);
  const [titulo, setTitulo] = useState('');
  const [tipo, setTipo] = useState(lembrete ? 'Medicamento' : 'Consulta veterinária');
  const [data, setData] = useState(isoParaBR(dataInicial));
  const [hora, setHora] = useState(lembrete ? '09:00' : '10:00');
  const [observacoes, setObservacoes] = useState('');
  const [erro, setErro] = useState('');
  const [salvando, setSalvando] = useState(false);

  async function salvar() {
    const iso = brParaISO(data);
    if (!idPet || !titulo.trim() || titulo.trim().length > 150 || !iso || !horaValida(hora)) {
      setErro('Escolha pet, título (até 150 caracteres), data e horário válidos.');
      return;
    }
    if (observacoes.length > 2000) {
      setErro('As observações devem ter até 2.000 caracteres.');
      return;
    }
    setSalvando(true);
    setErro('');
    try {
      await requisicao(apiUrl, token, lembrete ? '/recursos/lembretes' : '/recursos/agenda', {
        method: 'POST',
        body: {
          id_pet: idPet, titulo: titulo.trim(), data: iso, hora, observacoes,
          ...(lembrete ? {tipo_lembrete: tipo} : {tipo_evento: tipo}),
        },
      });
      onSalvo(iso);
    } catch (falha) {
      setErro(falha instanceof Error ? falha.message : 'Não foi possível salvar.');
    } finally {
      setSalvando(false);
    }
  }

  return <View>
    <SeletorPet pets={pets} idPet={idPet} onChange={setIdPet}/>
    {!pets.length && <Text style={uistyle.info}>Cadastre um pet para adicionar itens à agenda.</Text>}
    <Campo rotulo={lembrete ? 'Título do lembrete' : 'Título do compromisso'} valor={titulo} onChange={setTitulo}
      placeholder={lembrete ? 'Ex.: Dar comprimido' : 'Ex.: Consulta veterinária'}/>
    <Escolha rotulo="Tipo" valor={tipo} onChange={setTipo} opcoes={lembrete ? [
      {valor: 'Medicamento', texto: 'Medicamento'}, {valor: 'Vacina', texto: 'Vacina'},
      {valor: 'Consulta', texto: 'Consulta'}, {valor: 'Cuidado', texto: 'Cuidado'},
    ] : [
      {valor: 'Consulta veterinária', texto: 'Consulta'}, {valor: 'Vacina', texto: 'Vacina'},
      {valor: 'Medicamento', texto: 'Medicamento'}, {valor: 'Outros', texto: 'Outros'},
    ]}/>
    <DataCampo rotulo="Data" valor={data} onChange={setData}/>
    <HoraCampo valor={hora} onChange={setHora}/>
    <Campo rotulo="Observações" valor={observacoes} onChange={setObservacoes} multiline placeholder="Detalhes (opcional)"/>
    {lembrete && <Text style={uistyle.info}>O lembrete aparecerá no calendário e poderá ser marcado como concluído. Notificações automáticas ainda não estão ativadas.</Text>}
    {!!erro && <Text style={uistyle.erro}>{erro}</Text>}
    <Botao titulo={salvando ? 'Salvando...' : lembrete ? 'Salvar lembrete' : 'Salvar compromisso'}
      desabilitado={salvando || !pets.length} onPress={() => void salvar()}/>
  </View>;
}
