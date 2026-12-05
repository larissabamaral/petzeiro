import {useEffect, useState} from 'react';
import {Ionicons} from '@expo/vector-icons';
import {Alert, Platform, Pressable, Text, View} from 'react-native';
import {Botao, Cabecalho, cor, Escolha, Selo, uistyle} from '../components/PetUI';
import FormularioAgenda from '../components/FormularioAgenda';
import {dataLocalISO, isoParaBR} from '../utils/datas';
import {requisicao, type Pet, type PropsBase} from '../utils/requisicoes';
import {
  chaveItemAgenda, compararDataHora, filtrarAgenda, rotaItemAgenda,
  type FiltroAgenda, type ItemAgenda, type OrigemAgenda,
} from '../utils/agenda';

type Props = PropsBase & {pets: Pet[]; petInicial?: number | null; abrirNovo?: number};
type Pagina = 'calendario' | 'escolher' | OrigemAgenda;
const meses = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
const dias = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];
const filtros: {valor: FiltroAgenda; texto: string}[] = [
  {valor: 'todos', texto: 'Todos'}, {valor: 'agenda', texto: 'Compromissos'},
  {valor: 'lembrete', texto: 'Lembretes'}, {valor: 'pendente', texto: 'Pendentes'},
  {valor: 'concluido', texto: 'Concluídos'},
];

export default function AgendaScreen({token, apiUrl, onVoltar, pets, petInicial, abrirNovo = 0}: Props) {
  const [pagina, setPagina] = useState<Pagina>(abrirNovo > 0 ? 'escolher' : 'calendario');
  const [ultimoPedido, setUltimoPedido] = useState(abrirNovo);
  const [base, setBase] = useState(new Date());
  const [selecionado, setSelecionado] = useState(dataLocalISO(new Date()));
  const [eventos, setEventos] = useState<ItemAgenda[]>([]);
  const [filtro, setFiltro] = useState<FiltroAgenda>('todos');
  const [erro, setErro] = useState('');
  const [aviso, setAviso] = useState('');
  const [carregando, setCarregando] = useState(true);
  const [revisao, setRevisao] = useState(0);
  const [ocupado, setOcupado] = useState<string | null>(null);

  // O botão + da barra inferior envia um novo pedido de abertura.
  if (abrirNovo !== ultimoPedido) {
    setUltimoPedido(abrirNovo);
    if (abrirNovo > 0) setPagina('escolher');
  }

  useEffect(() => {
    let ativo = true;
    void requisicao<{eventos: ItemAgenda[]}>(apiUrl, token, '/recursos/agenda')
      .then(dados => {
        if (ativo) setEventos([...dados.eventos].sort(compararDataHora));
      })
      .catch(falha => {
        if (ativo) setErro(falha instanceof Error ? falha.message : 'Erro ao carregar agenda.');
      })
      .finally(() => {if (ativo) setCarregando(false);});
    return () => {ativo = false;};
  }, [apiUrl, token, revisao]);

  function recarregar() {
    setCarregando(true);
    setErro('');
    setRevisao(valor => valor + 1);
  }

  function abrir(origem: OrigemAgenda | 'escolher') {
    setErro('');
    setAviso('');
    setPagina(origem);
  }

  function aoSalvar(data: string, origem: OrigemAgenda) {
    setSelecionado(data);
    setBase(new Date(Number(data.slice(0, 4)), Number(data.slice(5, 7)) - 1, 1));
    setFiltro('todos');
    setPagina('calendario');
    setAviso(origem === 'lembrete' ? 'Lembrete salvo na agenda!' : 'Compromisso salvo!');
    recarregar();
  }

  async function alternar(item: ItemAgenda) {
    if (item.origem !== 'lembrete' || ocupado) return;
    const status = item.status === 'concluido' ? 'pendente' : 'concluido';
    setOcupado(chaveItemAgenda(item));
    setErro('');
    setAviso('');
    try {
      await requisicao(apiUrl, token, rotaItemAgenda(item), {method: 'PATCH', body: {status}});
      setAviso(status === 'concluido' ? 'Lembrete concluído!' : 'Lembrete marcado como pendente.');
      recarregar();
    } catch (falha) {
      setErro(falha instanceof Error ? falha.message : 'Erro ao atualizar lembrete.');
    } finally {
      setOcupado(null);
    }
  }

  async function apagar(item: ItemAgenda) {
    if (ocupado) return;
    setOcupado(chaveItemAgenda(item));
    setErro('');
    setAviso('');
    try {
      await requisicao(apiUrl, token, rotaItemAgenda(item), {method: 'DELETE'});
      setAviso(item.origem === 'lembrete' ? 'Lembrete excluído.' : 'Compromisso excluído.');
      recarregar();
    } catch (falha) {
      setErro(falha instanceof Error ? falha.message : 'Erro ao excluir item.');
    } finally {
      setOcupado(null);
    }
  }

  function confirmar(item: ItemAgenda) {
    if (Platform.OS === 'web') {
      setErro('Para excluir este item, utilize a versão Android/iOS.');
      return;
    }
    Alert.alert(item.origem === 'lembrete' ? 'Excluir lembrete?' : 'Excluir compromisso?', item.titulo, [
      {text: 'Cancelar', style: 'cancel'},
      {text: 'Excluir', style: 'destructive', onPress: () => void apagar(item)},
    ]);
  }

  const ano = base.getFullYear(), mes = base.getMonth();
  const offset = new Date(ano, mes, 1).getDay(), ultimo = new Date(ano, mes + 1, 0).getDate();
  const quadrados: (number | null)[] = [...Array(offset).fill(null), ...Array.from({length: ultimo}, (_, i) => i + 1)];
  const mostrados = filtrarAgenda(eventos, filtro);
  const eventosDia = mostrados.filter(item => item.data === selecionado);
  const titulo = pagina === 'calendario' ? 'Agenda' : pagina === 'escolher' ? 'Adicionar à agenda' :
    pagina === 'lembrete' ? 'Novo lembrete' : 'Novo compromisso';

  return <View>
    <Cabecalho titulo={titulo} onVoltar={pagina === 'calendario' ? onVoltar : () => {setPagina('calendario'); setErro('');}}
      onAdd={pagina === 'calendario' ? () => abrir('escolher') : undefined}/>
    {pagina === 'calendario' ? <>
      <Escolha rotulo="Exibir" opcoes={filtros} valor={filtro} onChange={valor => setFiltro(valor as FiltroAgenda)}/>
      <View style={[uistyle.card, {padding: 10, marginTop: 14}]}>
        <View style={{flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14}}>
          <Pressable accessibilityLabel="Mês anterior" onPress={() => setBase(new Date(ano, mes - 1, 1))}>
            <Ionicons name="chevron-back" size={20} color={cor.muted}/>
          </Pressable>
          <Text style={{color: cor.texto, fontWeight: '700'}}>{meses[mes]} de {ano}</Text>
          <Pressable accessibilityLabel="Próximo mês" onPress={() => setBase(new Date(ano, mes + 1, 1))}>
            <Ionicons name="chevron-forward" size={20} color={cor.muted}/>
          </Pressable>
        </View>
        <View style={{flexDirection: 'row', flexWrap: 'wrap'}}>
          {dias.map((dia, i) => <View key={i} style={{width: '14.285%', alignItems: 'center', paddingVertical: 5}}>
            <Text style={{fontSize: 11, color: cor.muted}}>{dia}</Text>
          </View>)}
          {quadrados.map((dia, i) => {
            const iso = dia ? `${ano}-${String(mes + 1).padStart(2, '0')}-${String(dia).padStart(2, '0')}` : '';
            const ativo = iso === selecionado;
            return <Pressable key={i} disabled={!dia} accessibilityLabel={dia ? isoParaBR(iso) : undefined}
              accessibilityState={{selected: ativo}} onPress={() => setSelecionado(iso)}
              style={{width: '14.285%', height: 38, alignItems: 'center', justifyContent: 'center'}}>
              <View style={{backgroundColor: ativo ? cor.roxo : 'transparent', width: 32, height: 32, borderRadius: 17, alignItems: 'center', justifyContent: 'center'}}>
                <Text style={{fontSize: 12, color: ativo ? '#FFF' : cor.texto, fontWeight: ativo ? '700' : '400'}}>{dia || ''}</Text>
                {!!dia && mostrados.some(item => item.data === iso) &&
                  <View style={{height: 3, width: 3, borderRadius: 2, backgroundColor: ativo ? '#FFF' : cor.roxo}}/>}
              </View>
            </Pressable>;
          })}
        </View>
      </View>
      <Text style={[uistyle.titulo, {fontSize: 14, marginTop: 13, marginBottom: 11}]}>{isoParaBR(selecionado)}</Text>
      {!!aviso && <Text accessibilityLiveRegion="polite" style={{color: cor.roxo, marginBottom: 8}}>{aviso}</Text>}
      {!!erro && <><Text style={uistyle.erro}>{erro}</Text><Botao titulo="Tentar novamente" secundario onPress={recarregar}/></>}
      {carregando ? <Text style={uistyle.info}>Carregando agenda...</Text> : eventosDia.length ? eventosDia.map(item => {
        const lembrete = item.origem === 'lembrete';
        const concluido = item.status === 'concluido';
        return <View key={chaveItemAgenda(item)} style={uistyle.card}>
          <View style={{flexDirection: 'row', alignItems: 'center', gap: 10}}>
            <Ionicons name={lembrete ? 'notifications-outline' : 'calendar-outline'} size={24} color={lembrete ? cor.amarelo : cor.roxo}/>
            <View style={{flex: 1}}>
              <Text style={{color: cor.texto, fontWeight: '700', fontSize: 14, textDecorationLine: concluido ? 'line-through' : 'none'}}>{item.titulo}</Text>
              <Text style={{color: cor.muted, fontSize: 11, marginTop: 4}}>{item.hora} • {item.nome_pet} • {item.tipo_evento}</Text>
            </View>
            {lembrete && <Pressable accessibilityRole="checkbox" accessibilityState={{checked: concluido, disabled: !!ocupado || carregando}}
              accessibilityLabel={`${concluido ? 'Marcar como pendente' : 'Concluir'}: ${item.titulo}`}
              disabled={!!ocupado || carregando} onPress={() => void alternar(item)} hitSlop={8}>
              <Ionicons name={concluido ? 'checkbox-outline' : 'square-outline'} size={26} color={concluido ? cor.verde : cor.muted}/>
            </Pressable>}
          </View>
          <View style={{flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 10}}>
            <Selo texto={lembrete ? concluido ? 'Lembrete concluído' : 'Lembrete pendente' : 'Compromisso'}
              ativo={concluido ? 'positivo' : lembrete ? 'alerta' : 'neutro'}/>
            <Pressable disabled={!!ocupado || carregando} accessibilityLabel={`Excluir ${item.titulo}`} onPress={() => confirmar(item)} hitSlop={8}>
              <Text style={{color: cor.erro, fontSize: 11}}>Excluir</Text>
            </Pressable>
          </View>
          {!!item.observacoes && <Text style={{color: cor.muted, fontSize: 12, marginTop: 8}}>{item.observacoes}</Text>}
        </View>;
      }) : !erro && <Text style={uistyle.info}>Nenhum item neste filtro para a data selecionada.</Text>}
      <Botao titulo="Novo compromisso" onPress={() => abrir('agenda')}/>
      <Botao titulo="Novo lembrete" secundario onPress={() => abrir('lembrete')}/>
    </> : pagina === 'escolher' ? <>
      <Text style={uistyle.info}>Escolha o que deseja registrar em {isoParaBR(selecionado)}.</Text>
      <Botao titulo="Novo compromisso" onPress={() => abrir('agenda')}/>
      <Botao titulo="Novo lembrete" secundario onPress={() => abrir('lembrete')}/>
    </> : <FormularioAgenda key={pagina} origem={pagina} pets={pets} petInicial={petInicial} dataInicial={selecionado}
      apiUrl={apiUrl} token={token} onSalvo={data => aoSalvar(data, pagina)}/>}
  </View>;
}
