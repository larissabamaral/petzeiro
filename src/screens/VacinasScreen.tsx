import { useEffect, useState } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { CalendarioWeb } from '../components/PetUI';
import DateTimePicker from '@react-native-community/datetimepicker';
import {
  Alert, Platform, Pressable, StyleSheet, Switch,
  Text, TextInput, View,
} from 'react-native';

type Vacina = {
  id_vacina: number;
  nome_vacina: string;
  data_aplicacao: string;
  dose: string | null;
  data_proxima_dose: string | null;
  observacoes: string | null;
};

type Props = {
  idPet: number;
  nomePet: string;
  token: string;
  apiUrl: string;
  onVoltar: () => void;
  onMostrarNavegacao: (mostrar: boolean) => void;
  onValidacao?: (vacina: { id_vacina: number; nome_vacina: string; data_aplicacao: string }) => void;
};

type TelaVacina = 'historico' | 'nova' | 'detalhes' | 'editar';
const roxo = '#7566AF';
const lilas = '#ECE9FC';
const texto = '#1C2340';
const secundario = '#62677D';
const borda = '#E9E6F1';

function paraBR(valor: string | null): string {
  if (!valor) return 'Não informada';
  const [ano, mes, dia] = valor.split('-');
  return `${dia}/${mes}/${ano}`;
}

// Aplica a máscara enquanto a pessoa digita, inclusive ao colar uma data.
function mascararData(valor: string): string {
  const numeros = valor.replace(/\D/g, '').slice(0, 8);
  if (numeros.length <= 2) return numeros;
  if (numeros.length <= 4) return `${numeros.slice(0, 2)}/${numeros.slice(2)}`;
  return `${numeros.slice(0, 2)}/${numeros.slice(2, 4)}/${numeros.slice(4)}`;
}

// Evita deslocamentos de dia por fuso horário ao abrir o calendário.
function dataDoCampo(valor: string): Date {
  const iso = paraISO(valor);
  if (!iso) return new Date();
  const [ano, mes, dia] = iso.split('-').map(Number);
  return new Date(ano, mes - 1, dia, 12);
}

function dataEmBR(data: Date): string {
  return `${String(data.getDate()).padStart(2, '0')}/${String(data.getMonth() + 1).padStart(2, '0')}/${data.getFullYear()}`;
}

function paraISO(valor: string): string | null | false {
  if (!valor.trim()) return null;
  const correspondencia = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(valor.trim());
  if (!correspondencia) return false;
  const dia = Number(correspondencia[1]);
  const mes = Number(correspondencia[2]);
  const ano = Number(correspondencia[3]);
  const data = new Date(Date.UTC(ano, mes - 1, dia));
  if (ano < 1900 || data.getUTCFullYear() !== ano ||
      data.getUTCMonth() + 1 !== mes || data.getUTCDate() !== dia) return false;
  return `${ano}-${String(mes).padStart(2, '0')}-${String(dia).padStart(2, '0')}`;
}

export default function VacinasScreen({ idPet, nomePet, token, apiUrl, onVoltar, onMostrarNavegacao, onValidacao }: Props) {
  const [tela, setTela] = useState<TelaVacina>('historico');
  const [vacinas, setVacinas] = useState<Vacina[]>([]);
  const [atual, setAtual] = useState<Vacina | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState('');
  const [aviso, setAviso] = useState('');
  const [nomeVacina, setNomeVacina] = useState('');
  const [aplicacao, setAplicacao] = useState('');
  const [dose, setDose] = useState('');
  const [proximaDose, setProximaDose] = useState('');
  const [observacoes, setObservacoes] = useState('');
  const [calendarioAberto, setCalendarioAberto] = useState<'aplicacao' | 'proxima' | null>(null);
  const rota = `${apiUrl}/pets/${idPet}/vacinas`;

  useEffect(() => {
    onMostrarNavegacao(tela === 'historico');
  }, [tela, onMostrarNavegacao]);

  async function carregarVacinas() {
    if (!apiUrl) {
      setErro('Endereço da API não configurado.');
      setCarregando(false);
      return;
    }
    setCarregando(true);
    setErro('');
    try {
      const resposta = await fetch(rota, { headers: { Authorization: `Bearer ${token}` } });
      const dados = (await resposta.json()) as { mensagem?: string; vacinas?: Vacina[] };
      if (!resposta.ok) {
        setErro(dados.mensagem ?? `Erro ao buscar vacinas (HTTP ${resposta.status}).`);
        return;
      }
      setVacinas(Array.isArray(dados.vacinas) ? dados.vacinas : []);
    } catch (falha) {
      console.error('Erro ao buscar vacinas:', falha);
      setErro('Não foi possível buscar vacinas. Confira se a rota já foi publicada no Render.');
    } finally {
      setCarregando(false);
    }
  }

  useEffect(() => {
    void carregarVacinas();
  }, [idPet, token, apiUrl]);

  function mostrarHistorico() {
    setCalendarioAberto(null);
    setErro('');
    setTela('historico');
  }

  function abrirNova() {
    setCalendarioAberto(null);
    setAtual(null);
    setNomeVacina('');
    setAplicacao('');
    setDose('');
    setProximaDose('');
    setObservacoes('');
    setErro('');
    setAviso('');
    setTela('nova');
  }

  function abrirDetalhes(vacina: Vacina) {
    setAtual(vacina);
    setErro('');
    setTela('detalhes');
  }

  function abrirEdicao() {
    if (!atual) return;
    setCalendarioAberto(null);
    setNomeVacina(atual.nome_vacina);
    setAplicacao(paraBR(atual.data_aplicacao));
    setDose(atual.dose ?? '');
    setProximaDose(atual.data_proxima_dose ? paraBR(atual.data_proxima_dose) : '');
    setObservacoes(atual.observacoes ?? '');
    setErro('');
    setTela('editar');
  }

  function abrirCalendario(campo: 'aplicacao' | 'proxima') {
    setCalendarioAberto(campo);
  }

  function selecionarData(data?: Date) {
    if (!data || !calendarioAberto) return;
    const textoData = dataEmBR(data);
    if (calendarioAberto === 'aplicacao') {
      setAplicacao(textoData);
    } else {
      setProximaDose(textoData);
    }
  }

  async function salvar() {
    setErro('');
    const dataAplicacao = paraISO(aplicacao);
    const dataProxima = paraISO(proximaDose);
    if (!nomeVacina.trim() || nomeVacina.trim().length > 100) {
      setErro('Informe o nome da vacina (até 100 caracteres).');
      return;
    }
    if (!dataAplicacao) {
      setErro('Informe a data da aplicação no formato DD/MM/AAAA.');
      return;
    }
    if (dataAplicacao > new Date().toISOString().slice(0, 10)) {
      setErro('A data da aplicação não pode estar no futuro.');
      return;
    }
    if (dataProxima === false || (dataProxima && dataProxima < dataAplicacao)) {
      setErro('Informe uma data válida para a próxima dose, posterior à aplicação.');
      return;
    }
    if (dose.trim().length > 30 || observacoes.length > 5000) {
      setErro('Dose ou observações ultrapassam o tamanho permitido.');
      return;
    }
    setSalvando(true);
    try {
      const editando = tela === 'editar' && atual !== null;
      const resposta = await fetch(editando ? `${rota}/${atual.id_vacina}` : rota, {
        method: editando ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          nome_vacina: nomeVacina.trim(),
          data_aplicacao: dataAplicacao,
          dose: dose.trim() || null,
          data_proxima_dose: dataProxima || null,
          observacoes: observacoes.trim() || null,
        }),
      });
      const dados = (await resposta.json()) as { mensagem?: string };
      if (!resposta.ok) {
        setErro(dados.mensagem ?? `Erro ao salvar (HTTP ${resposta.status}).`);
        return;
      }
      setAviso(editando ? 'Vacina atualizada!' : 'Vacina registrada com sucesso!');
      setTela('historico');
      setAtual(null);
      await carregarVacinas();
    } catch (falha) {
      console.error('Erro ao salvar vacina:', falha);
      setErro('Não foi possível conectar à API para salvar a vacina.');
    } finally {
      setSalvando(false);
    }
  }

  async function excluirVacina(vacina: Vacina) {
    setErro('');
    try {
      const resposta = await fetch(`${rota}/${vacina.id_vacina}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      const dados = (await resposta.json()) as { mensagem?: string };
      if (!resposta.ok) {
        setErro(dados.mensagem ?? `Erro ao excluir (HTTP ${resposta.status}).`);
        return;
      }
      setAtual(null);
      setTela('historico');
      setAviso('Vacina excluída.');
      await carregarVacinas();
    } catch (falha) {
      console.error('Erro ao excluir vacina:', falha);
      setErro('Não foi possível excluir a vacina.');
    }
  }

  function confirmarExclusao() {
    if (!atual) return;
    // Confirmamos antes de apagar um registro de saúde.
    if (Platform.OS === 'web') {
      setErro('Para excluir, confirme a operação no aplicativo Android/iOS.');
      return;
    }
    const vacina = atual;
    Alert.alert('Excluir vacina?', `Excluir o registro de ${vacina.nome_vacina}?`, [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Excluir', style: 'destructive', onPress: () => void excluirVacina(vacina) },
    ]);
  }

  const titulo = tela === 'historico' ? 'Vacinas' : tela === 'detalhes' ? 'Detalhes da vacina' :
    tela === 'editar' ? 'Editar vacina' : 'Nova vacina';

  return (
    <View style={styles.pagina}>
      <View style={styles.cabecalho}>
        <Pressable onPress={tela === 'historico' ? onVoltar : tela === 'detalhes' ? mostrarHistorico : tela === 'editar' && atual ? () => abrirDetalhes(atual) : mostrarHistorico} accessibilityLabel="Voltar">
          <Ionicons name="chevron-back" size={26} color={texto} />
        </Pressable>
        <Text style={styles.titulo}>{titulo}</Text>
        {tela === 'historico' ? (
          <Pressable onPress={abrirNova} style={styles.botaoMais} accessibilityLabel="Registrar nova vacina">
            <Ionicons name="add" size={23} color="#FFFFFF" />
          </Pressable>
        ) : <View style={{ width: 36 }} />}
      </View>

      {tela === 'historico' ? (
        <View>
          {!!aviso && <Text style={styles.aviso}>{aviso}</Text>}
          {!!erro && <Text style={styles.erro}>{erro}</Text>}
          {carregando ? <Text style={styles.vazio}>Carregando vacinas de {nomePet}...</Text> :
            vacinas.length === 0 ? (
              <View style={styles.vazioCartao}>
                <Ionicons name="medical-outline" size={36} color={roxo} />
                <Text style={styles.vazio}>Nenhuma vacina registrada para {nomePet}.</Text>
                <Pressable onPress={abrirNova}><Text style={styles.link}>+ Registrar primeira vacina</Text></Pressable>
              </View>
            ) : (
              vacinas.map(vacina => (
                <Pressable key={vacina.id_vacina} style={styles.cartaoHistorico} onPress={() => abrirDetalhes(vacina)}>
                  <View style={styles.circuloIcone}><Ionicons name="medical-outline" size={23} color={roxo} /></View>
                  <View style={styles.dadosHistorico}>
                    <Text style={styles.nomeVacina}>{vacina.nome_vacina}</Text>
                    <Text style={styles.textoMenor}>Aplicada em {paraBR(vacina.data_aplicacao)}</Text>
                    <Text style={styles.textoMenor}>Próxima dose: {paraBR(vacina.data_proxima_dose)}</Text>
                  </View>
                  <Ionicons name="chevron-forward" size={18} color={secundario} />
                </Pressable>
              ))
            )}
          {!!erro && <Pressable onPress={() => void carregarVacinas()}><Text style={styles.link}>Tentar novamente</Text></Pressable>}
        </View>
      ) : tela === 'detalhes' && atual ? (
        <View>
          <View style={styles.cartaoDetalhes}>
            <View style={styles.nomeDetalhes}>
              <View style={styles.iconeDetalhes}><Ionicons name="medical-outline" size={27} color={roxo} /></View>
              <Text style={styles.nomeVacinaGrande}>{atual.nome_vacina}</Text>
            </View>
            {([
              ['calendar-outline', 'Aplicada em', paraBR(atual.data_aplicacao)],
              ['water-outline', 'Dose', atual.dose || 'Não informada'],
              ['calendar-outline', 'Próxima dose', paraBR(atual.data_proxima_dose)],
              ['document-text-outline', 'Observações', atual.observacoes || 'Sem observações'],
            ] as const).map(([icone, rotulo, valor]) => (
              <View key={rotulo} style={styles.linhaDetalhe}>
                <View style={styles.circuloIcone}><Ionicons name={icone} size={22} color={roxo} /></View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.detalheRotulo}>{rotulo}</Text>
                  <Text style={styles.detalheValor}>{valor}</Text>
                </View>
              </View>
            ))}
          </View>
          <View style={styles.validaAviso}>
            <Text style={styles.validaTexto}>O status de validação depende de uma solicitação respondida por veterinário verificado.</Text>
          </View>
          {onValidacao && (
            <Pressable style={styles.botaoSalvar} onPress={() => onValidacao({ id_vacina: atual.id_vacina, nome_vacina: atual.nome_vacina, data_aplicacao: atual.data_aplicacao })}>
              <Text style={styles.botaoSalvarTexto}>Ver solicitação de validação</Text>
            </Pressable>
          )}
          {!!erro && <Text style={styles.erro}>{erro}</Text>}
          <View style={styles.acoes}>
            <Pressable style={styles.botaoContorno} onPress={abrirEdicao}><Text style={styles.textoContorno}>Editar</Text></Pressable>
            <Pressable style={[styles.botaoContorno, styles.botaoExcluir]} onPress={confirmarExclusao}><Text style={styles.textoExcluir}>Excluir</Text></Pressable>
          </View>
        </View>
      ) : (
        <View>
          <Text style={styles.label}>Nome da vacina</Text>
          <TextInput style={styles.campo} placeholder="Ex.: Antirrábica" value={nomeVacina} onChangeText={setNomeVacina} maxLength={100} />
          <Text style={styles.label}>Data de aplicação</Text>
          <View style={styles.campoData}>
            <TextInput
              style={styles.inputData}
              placeholder="DD/MM/AAAA"
              placeholderTextColor={secundario}
              value={aplicacao}
              onChangeText={(valor) => setAplicacao(mascararData(valor))}
              keyboardType="number-pad"
              maxLength={10}
              accessibilityLabel="Data de aplicação"
            />
            <Pressable
              onPress={() => abrirCalendario('aplicacao')}
              accessibilityLabel="Escolher data de aplicação no calendário"
              hitSlop={10}
            >
              <Ionicons name="calendar-outline" size={22} color={secundario} />
            </Pressable>
          </View>
          <Text style={styles.label}>Dose</Text>
          <TextInput style={styles.campo} placeholder="Ex.: 1ª dose" value={dose} onChangeText={setDose} maxLength={30} />
          <Text style={styles.label}>Data da próxima dose</Text>
          <View style={styles.campoData}>
            <TextInput
              style={styles.inputData}
              placeholder="DD/MM/AAAA (opcional)"
              placeholderTextColor={secundario}
              value={proximaDose}
              onChangeText={(valor) => setProximaDose(mascararData(valor))}
              keyboardType="number-pad"
              maxLength={10}
              accessibilityLabel="Data da próxima dose"
            />
            <Pressable
              onPress={() => abrirCalendario('proxima')}
              accessibilityLabel="Escolher data da próxima dose no calendário"
              hitSlop={10}
            >
              <Ionicons name="calendar-outline" size={22} color={secundario} />
            </Pressable>
          </View>
          {calendarioAberto !== null && Platform.OS !== 'web' && (
            <View style={styles.areaCalendario}>
              <DateTimePicker
                value={dataDoCampo(calendarioAberto === 'aplicacao' ? aplicacao : proximaDose)}
                mode="date"
                display={Platform.OS === 'ios' ? 'inline' : 'calendar'}
                locale="pt-BR"
                maximumDate={calendarioAberto === 'aplicacao' ? new Date() : undefined}
                minimumDate={calendarioAberto === 'proxima' && paraISO(aplicacao)
                  ? dataDoCampo(aplicacao)
                  : undefined}
                onChange={(evento, dataEscolhida) => {
                  if (evento.type === 'set') selecionarData(dataEscolhida);
                  if (Platform.OS === 'android') setCalendarioAberto(null);
                }}
              />
              {Platform.OS === 'ios' && (
                <Pressable style={styles.fecharCalendario} onPress={() => setCalendarioAberto(null)}>
                  <Text style={styles.textoFecharCalendario}>Concluir</Text>
                </Pressable>
              )}
            </View>
          )}
          {Platform.OS === 'web' && calendarioAberto !== null && (
            <CalendarioWeb data={dataDoCampo(calendarioAberto === 'aplicacao' ? aplicacao : proximaDose)}
              maxima={calendarioAberto === 'aplicacao' ? new Date() : undefined}
              minima={calendarioAberto === 'proxima' && paraISO(aplicacao) ? dataDoCampo(aplicacao) : undefined}
              onSelecionar={d => {selecionarData(d);setCalendarioAberto(null);}}/>
          )}
          <Text style={styles.label}>Observações</Text>
          <TextInput style={[styles.campo, styles.campoObs]} placeholder="Informações adicionais" value={observacoes} onChangeText={setObservacoes} multiline maxLength={5000} textAlignVertical="top" />
          <View style={styles.linhaValidacao}>
            <View style={{ flex: 1 }}>
              <Text style={styles.textoValidacao}>Enviar para validação de um veterinário</Text>
              <Text style={styles.validaLegenda}>A solicitação pode ser feita após salvar a vacina.</Text>
            </View>
            <Switch value={false} disabled trackColor={{ false: '#D8D3EC', true: roxo }} />
          </View>
          {!!erro && <Text style={styles.erro}>{erro}</Text>}
          <Pressable style={[styles.botaoSalvar, salvando && { opacity: 0.5 }]} disabled={salvando} onPress={() => void salvar()}>
            <Text style={styles.botaoSalvarTexto}>{salvando ? 'Salvando...' : 'Salvar'}</Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  pagina: { flex: 1, backgroundColor: '#FFFFFF' },
  cabecalho: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 25 },
  titulo: { color: texto, fontWeight: '700', fontSize: 18, textAlign: 'center', flex: 1 },
  botaoMais: { width: 36, height: 36, borderRadius: 19, backgroundColor: roxo, justifyContent: 'center', alignItems: 'center' },
  cartaoHistorico: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 13, borderWidth: 1, borderColor: '#F1EFF4', borderRadius: 14, marginBottom: 11, backgroundColor: '#FFFFFF' },
  circuloIcone: { width: 43, height: 43, borderRadius: 24, backgroundColor: lilas, alignItems: 'center', justifyContent: 'center' },
  dadosHistorico: { flex: 1, gap: 4 },
  nomeVacina: { color: texto, fontSize: 15, fontWeight: '700' },
  textoMenor: { color: secundario, fontSize: 12 },
  vazioCartao: { alignItems: 'center', paddingVertical: 35, gap: 12 },
  vazio: { color: secundario, textAlign: 'center', lineHeight: 20 },
  aviso: { color: roxo, marginBottom: 15, fontSize: 13 },
  erro: { color: '#C65F6A', marginVertical: 12, fontSize: 13 },
  link: { color: roxo, fontWeight: '700', textAlign: 'center', marginVertical: 12 },
  cartaoDetalhes: { backgroundColor: '#FFFFFF', borderRadius: 14, padding: 15, borderWidth: 1, borderColor: borda },
  nomeDetalhes: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingBottom: 20, borderBottomWidth: 1, borderBottomColor: borda, marginBottom: 14 },
  iconeDetalhes: { width: 53, height: 53, borderRadius: 27, backgroundColor: lilas, justifyContent: 'center', alignItems: 'center' },
  nomeVacinaGrande: { color: texto, fontWeight: '700', fontSize: 20, flex: 1 },
  linhaDetalhe: { flexDirection: 'row', alignItems: 'center', gap: 15, paddingVertical: 10 },
  detalheRotulo: { color: secundario, fontSize: 13, marginBottom: 4 },
  detalheValor: { color: texto, fontSize: 14 },
  validaAviso: { padding: 13, backgroundColor: '#F4F1FB', borderRadius: 12, marginVertical: 13 },
  validaTexto: { fontSize: 12, lineHeight: 18, color: secundario },
  acoes: { flexDirection: 'row', gap: 12, marginTop: 10 },
  botaoContorno: { flex: 1, borderWidth: 1.5, borderColor: roxo, borderRadius: 12, alignItems: 'center', justifyContent: 'center', minHeight: 48 },
  botaoExcluir: { borderColor: '#DF5A64' },
  textoContorno: { fontSize: 15, fontWeight: '600', color: roxo },
  textoExcluir: { fontSize: 15, fontWeight: '600', color: '#D84D59' },
  label: { color: texto, fontSize: 13, fontWeight: '600', marginBottom: 8, marginTop: 17 },
  campo: { backgroundColor: '#FFFFFF', minHeight: 49, borderWidth: 1, borderColor: '#DDDDE6', borderRadius: 11, color: texto, paddingHorizontal: 13, fontSize: 14 },
  campoData: { minHeight: 49, flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: '#DDDDE6', borderRadius: 11, paddingRight: 15 },
  inputData: { flex: 1, minHeight: 48, paddingHorizontal: 13, fontSize: 14, color: texto },
  campoObs: { minHeight: 77, paddingTop: 12 },
  areaCalendario: { paddingTop: 8, backgroundColor: '#FFFFFF' },
  fecharCalendario: { alignSelf: 'flex-end', paddingHorizontal: 12, paddingVertical: 8 },
  textoFecharCalendario: { color: roxo, fontWeight: '700' },
  textoApoioData: { color: secundario, fontSize: 12, marginTop: 8 },
  linhaValidacao: { flexDirection: 'row', alignItems: 'center', gap: 9, marginTop: 25, marginBottom: 17 },
  textoValidacao: { color: texto, fontWeight: '600', fontSize: 13 },
  validaLegenda: { color: secundario, fontSize: 11, marginTop: 4 },
  botaoSalvar: { backgroundColor: roxo, borderRadius: 15, minHeight: 51, justifyContent: 'center', alignItems: 'center', marginTop: 8, marginBottom: 22 },
  botaoSalvarTexto: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
});
