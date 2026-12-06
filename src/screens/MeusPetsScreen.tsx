import { useEffect, useState } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';
import { DataCampo } from '../components/PetUI';
import DashboardScreen from './DashboardScreen';
import VacinasScreen from './VacinasScreen';
import PetDetalhesScreen from './PetDetalhesScreen';
import AgendaScreen from './AgendaScreen';
import SaudeScreen from './SaudeScreen';
import MedicamentosScreen from './MedicamentosScreen';
import TratamentosScreen from './TratamentosScreen';
import MaisScreen from './MaisScreen';
import VeterinariosScreen from './VeterinariosScreen';
import ValidacaoScreen, { type VacinaValidar } from './ValidacaoScreen';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

type Pet = {
  id_pet: number;
  nome: string;
  especie: string;
  raca: string | null;
  sexo: 'macho' | 'femea' | 'desconhecido';
  data_nascimento: string | null;
};

type Props = {
  token: string;
  apiUrl: string;
  usuarioNome: string;
  onSair: () => void | Promise<void>;
};

type AbaSaude = 'vacinas' | 'medicamentos' | 'tratamentos';
type Aba = 'lista' | 'dashboard' | 'cadastro' | 'mais' | 'perfil' | 'agenda' | 'saude' | 'veterinarios' | 'validacao' | 'solicitacoes' | AbaSaude;
const lilas = '#7566AF';
const lilasClaro = '#F1EDFA';
const texto = '#1C2340';
const cinza = '#62677D';

export default function MeusPetsScreen({ token, apiUrl, usuarioNome, onSair }: Props) {
  const [aba, setAba] = useState<Aba>('lista');
  const [criarRapido,setCriarRapido] = useState(0);
  const [vacinaValidar,setVacinaValidar] = useState<VacinaValidar|null>(null);
  const [mostrarNavVacinas, setMostrarNavVacinas] = useState(true);
  const [retornarParaSaude, setRetornarParaSaude] = useState(false);
  const [pets, setPets] = useState<Pet[]>([]);
  const [selecionado, setSelecionado] = useState<number | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState('');
  const [aviso, setAviso] = useState('');
  const [nome, setNome] = useState('');
  const [especie, setEspecie] = useState('Cachorro');
  const [outraEspecie, setOutraEspecie] = useState('');
  const [raca, setRaca] = useState('');
  const [sexo, setSexo] = useState<Pet['sexo']>('desconhecido');
  const [nascimento, setNascimento] = useState('');

  async function carregarPets() {
    if (!apiUrl) {
      setErro('Endereço da API não configurado.');
      setCarregando(false);
      return;
    }
    setCarregando(true);
    setErro('');
    try {
      const resposta = await fetch(`${apiUrl}/pets`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      
      const dados = await resposta.json();
      
      if (!resposta.ok) {
        setErro(
          dados.mensagem ??
          `Erro ao buscar pets (HTTP ${resposta.status}).`
        );
        return;
      }

      setPets(Array.isArray(dados.pets) ? dados.pets : []);
 
    } catch (falha) {
      console.error('Erro ao buscar pets:', falha);
      setErro('Não foi possível carregar seus pets. Verifique a API no Render.');
    } finally {
      setCarregando(false);
    }
  }

  useEffect(() => {
    void carregarPets();
  }, [apiUrl, token]);

  function dataISO(valor: string): string | null | false {
    if (!valor.trim()) return null;
    const partes = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(valor.trim());
    if (!partes) return false;
    const dia = Number(partes[1]);
    const mes = Number(partes[2]);
    const ano = Number(partes[3]);
    const data = new Date(Date.UTC(ano, mes - 1, dia));
    if (data.getUTCFullYear() !== ano || data.getUTCMonth() !== mes - 1 || data.getUTCDate() !== dia) {
      return false;
    }
    const iso = `${ano.toString().padStart(4, '0')}-${String(mes).padStart(2, '0')}-${String(dia).padStart(2, '0')}`;
    if (iso > new Date().toISOString().slice(0, 10)) return false;
    return iso;
  }

  async function cadastrarPet() {
    setErro('');
    setAviso('');
    const especieFinal = especie === 'Outro' ? outraEspecie.trim() : especie;
    if (!nome.trim() || !especieFinal) {
      setErro('Informe o nome e a espécie do animal.');
      return;
    }
    if (nome.trim().length > 100 || especieFinal.length > 30 || raca.trim().length > 100) {
      setErro('Um dos campos ultrapassou o tamanho permitido.');
      return;
    }
    const nascimentoISO = dataISO(nascimento);
    if (nascimentoISO === false) {
      setErro('Informe a data no formato DD/MM/AAAA ou deixe em branco.');
      return;
    }
    setSalvando(true);
    try {
      const resposta = await fetch(`${apiUrl}/pets`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          nome: nome.trim(),
          especie: especieFinal,
          raca: raca.trim() || null,
          sexo,
          data_nascimento: nascimentoISO,
        }),
      });
      const corpo = await resposta.text();
      let dados: { mensagem?: string; pet?: Pet } = {};
      try { dados = JSON.parse(corpo); } catch { /* Resposta HTTP não JSON */ }
      if (!resposta.ok) {
        setErro(dados.mensagem ?? `Erro ao cadastrar pet (HTTP ${resposta.status}).`);
        return;
      }
      setNome('');
      setEspecie('Cachorro');
      setOutraEspecie('');
      setRaca('');
      setSexo('desconhecido');
      setNascimento('');
      setAba('lista');
      setAviso('Pet cadastrado com sucesso!');
      await carregarPets();
    } catch (falha) {
      console.error('Erro ao cadastrar pet:', falha);
      setErro('Não foi possível conectar à API para cadastrar o pet.');
    } finally {
      setSalvando(false);
    }
  }

  const petSelecionado = pets.find(pet => pet.id_pet === selecionado);

  function mudarAba(destino: Aba) {
    setErro('');
    setAviso('');
    setCriarRapido(0);
    setAba(destino);
  }

  function adicionarRapido() {
    if (['agenda','medicamentos'].includes(aba)) {
      setCriarRapido(n=>n+1);
    } else {
      mudarAba('cadastro');
    }
  }

  function abrirCuidado(destino: AbaSaude, pelaSaude = false) {
    if (destino === 'vacinas' && !petSelecionado) {
      mudarAba('lista');
      setAviso('Selecione um animal em Meus pets para acessar as vacinas.');
      return;
    }
    setRetornarParaSaude(pelaSaude);
    if (destino === 'vacinas') setMostrarNavVacinas(true);
    mudarAba(destino);
  }

  const saudeAtiva = aba === 'saude' || aba === 'vacinas' || aba === 'medicamentos' || aba === 'tratamentos';

  return (
    <KeyboardAvoidingView style={styles.tela} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <StatusBar style="dark" />
      <ScrollView style={styles.rolagem} contentContainerStyle={styles.conteudo} keyboardShouldPersistTaps="handled">
        {aba === 'lista' ? (
          <>
            <View style={styles.topo}>
              <View>
                <Text style={styles.titulo}>Meus pets</Text>
                <Text style={styles.subtitulo}>Selecione um animal para acompanhar sua saúde.</Text>
              </View>
              <Pressable accessibilityLabel="Adicionar pet" onPress={() => mudarAba('cadastro')} style={styles.adicionarCircular}>
                <Ionicons name="add" size={23} color="#FFFFFF" />
              </Pressable>
            </View>

            <View style={styles.resumo}>
              <Text style={styles.resumoTitulo}>Animais cadastrados</Text>
              <Text style={styles.resumoNumero}>{pets.length}</Text>
            </View>

            {carregando ? (
              <Text style={styles.mensagem}>Carregando seus pets...</Text>
            ) : pets.length === 0 && !erro ? (
              <View style={styles.vazio}>
                <Ionicons name="paw-outline" size={45} color={lilas} />
                <Text style={styles.vazioTitulo}>Nenhum pet cadastrado</Text>
                <Text style={styles.mensagem}>Cadastre seu primeiro companheiro para começar.</Text>
              </View>
            ) : (
              pets.map(pet => (
                <Pressable
                  key={pet.id_pet}
                  style={[styles.petCard, selecionado === pet.id_pet && styles.petCardAtivo]}
                  onPress={() => {
                    setSelecionado(pet.id_pet);
                    mudarAba('dashboard');
                  }}
                >
                  <View style={styles.avatar}><Ionicons name="paw" size={27} color={lilas} /></View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.petNome}>{pet.nome}</Text>
                    <Text style={styles.petDescricao}>{pet.especie}{pet.raca ? ` • ${pet.raca}` : ''}</Text>
                  </View>
                  <Ionicons name="chevron-forward" size={19} color={cinza} />
                </Pressable>
              ))
            )}
            {!!aviso && <Text style={styles.sucesso}>{aviso}</Text>}
            {!!erro && <Text style={styles.erro}>{erro}</Text>}
            {!!erro && <Pressable onPress={() => void carregarPets()} style={styles.link}><Text style={styles.linkTexto}>Tentar novamente</Text></Pressable>}
            <Pressable onPress={() => mudarAba('cadastro')} style={styles.botaoRoxo}>
              <Text style={styles.botaoRoxoTexto}>+ Adicionar pet</Text>
            </Pressable>
          </>
        ) : aba === 'dashboard' && petSelecionado ? (
          <DashboardScreen
            pet={petSelecionado}
            usuarioNome={usuarioNome}
            apiUrl={apiUrl}
            token={token}
            onVerPerfil={() => mudarAba('perfil')}
            onAbrirVacinas={() => abrirCuidado('vacinas')}
            onAbrirMedicamentos={() => abrirCuidado('medicamentos')}
            onAbrirAgenda={() => mudarAba('agenda')}
            onTrocarPet={() => mudarAba('lista')}
          />
        ) : aba === 'vacinas' && petSelecionado ? (
          <VacinasScreen
            idPet={petSelecionado.id_pet}
            nomePet={petSelecionado.nome}
            token={token}
            apiUrl={apiUrl}
            onVoltar={() => mudarAba(retornarParaSaude ? 'saude' : 'dashboard')}
            onMostrarNavegacao={setMostrarNavVacinas}
            onValidacao={(vacina) => {setVacinaValidar(vacina);mudarAba('validacao');}}
          />
        ) : aba === 'perfil' && petSelecionado ? (
          <PetDetalhesScreen
            pet={petSelecionado} token={token} apiUrl={apiUrl}
            onVoltar={() => mudarAba('dashboard')}
            onAtualizado={(atualizado) => setPets(atual => atual.map(p => p.id_pet === atualizado.id_pet ? atualizado : p))}
            onAbrirVacinas={() => abrirCuidado('vacinas')}
            onAbrirMedicamentos={() => abrirCuidado('medicamentos')}
            onAbrirTratamentos={() => abrirCuidado('tratamentos')}
          />
        ) : aba === 'agenda' ? (
          <AgendaScreen token={token} apiUrl={apiUrl} onVoltar={() => mudarAba(petSelecionado ? 'dashboard' : 'lista')}
            pets={pets} petInicial={petSelecionado?.id_pet} abrirNovo={criarRapido}/>
        ) : aba === 'saude' ? (
          <SaudeScreen nomePet={petSelecionado?.nome}
            onVoltar={() => mudarAba(petSelecionado ? 'dashboard' : 'lista')}
            onAbrirVacinas={() => abrirCuidado('vacinas', true)}
            onAbrirMedicamentos={() => abrirCuidado('medicamentos', true)}
            onAbrirTratamentos={() => abrirCuidado('tratamentos', true)}/>
        ) : aba === 'medicamentos' ? (
          <MedicamentosScreen token={token} apiUrl={apiUrl} onVoltar={() => mudarAba(retornarParaSaude ? 'saude' : petSelecionado ? 'dashboard' : 'lista')}
            pets={pets} petInicial={petSelecionado?.id_pet} abrirNovo={criarRapido}/>
        ) : aba === 'tratamentos' ? (
          <TratamentosScreen token={token} apiUrl={apiUrl} onVoltar={() => mudarAba(retornarParaSaude ? 'saude' : 'mais')} pets={pets} petInicial={petSelecionado?.id_pet}/>
        ) : aba === 'veterinarios' ? (
          <VeterinariosScreen token={token} apiUrl={apiUrl} onVoltar={() => mudarAba('mais')}
            onAbrirSolicitacoes={() => mudarAba('solicitacoes')}/>
        ) : aba === 'solicitacoes' ? (
          <ValidacaoScreen token={token} apiUrl={apiUrl} onVoltar={() => mudarAba('veterinarios')} recebidas/>
        ) : aba === 'validacao' && petSelecionado && vacinaValidar ? (
          <ValidacaoScreen token={token} apiUrl={apiUrl} onVoltar={() => mudarAba('vacinas')}
            pet={{id_pet:petSelecionado.id_pet,nome:petSelecionado.nome}} vacina={vacinaValidar}/>
        ) : aba === 'cadastro' ? (
          <>
            <View style={styles.cabecalhoVoltar}>
              <Pressable onPress={() => mudarAba('lista')} accessibilityLabel="Voltar aos meus pets">
                <Ionicons name="chevron-back" size={27} color={texto} />
              </Pressable>
              <Text style={styles.titulo}>Cadastrar Pet</Text>
            </View>
            <Text style={styles.subtitulo}>Preencha os dados do seu novo companheiro.</Text>
            <Text style={styles.label}>Nome *</Text>
            <TextInput style={styles.campo} value={nome} onChangeText={setNome} placeholder="Ex.: Luna" />
            <Text style={styles.label}>Espécie *</Text>
            <View style={styles.opcoes}>
              {['Cachorro', 'Gato', 'Outro'].map(opcao => (
                <Pressable key={opcao} onPress={() => setEspecie(opcao)} style={[styles.opcao, especie === opcao && styles.opcaoAtiva]}>
                  <Text style={[styles.opcaoTexto, especie === opcao && styles.opcaoTextoAtivo]}>{opcao}</Text>
                </Pressable>
              ))}
            </View>
            {especie === 'Outro' && <TextInput style={styles.campo} value={outraEspecie} onChangeText={setOutraEspecie} placeholder="Qual espécie?" />}
            <Text style={styles.label}>Raça</Text>
            <TextInput style={styles.campo} value={raca} onChangeText={setRaca} placeholder="Ex.: Shih Tzu (opcional)" />
            <Text style={styles.label}>Sexo</Text>
            <View style={styles.opcoes}>
              {([['macho', 'Macho'], ['femea', 'Fêmea'], ['desconhecido', 'Não sei']] as const).map(([valor, rotulo]) => (
                <Pressable key={valor} onPress={() => setSexo(valor)} style={[styles.opcao, sexo === valor && styles.opcaoAtiva]}>
                  <Text style={[styles.opcaoTexto, sexo === valor && styles.opcaoTextoAtivo]}>{rotulo}</Text>
                </Pressable>
              ))}
            </View>
            <DataCampo rotulo="Data de nascimento (opcional)" valor={nascimento} onChange={setNascimento} maxima={new Date()} />
            <View style={styles.dica}><Text style={styles.dicaTexto}>Você poderá acompanhar vacinas, medicamentos e consultas desse pet.</Text></View>
            {!!erro && <Text style={styles.erro}>{erro}</Text>}
            <Pressable style={[styles.botaoRoxo, salvando && { opacity: 0.6 }]} onPress={() => void cadastrarPet()} disabled={salvando}>
              <Text style={styles.botaoRoxoTexto}>{salvando ? 'Salvando...' : 'Salvar pet'}</Text>
            </Pressable>
          </>
        ) : (
          <MaisScreen apiUrl={apiUrl} token={token} usuarioNome={usuarioNome} onSair={onSair}
            onVoltar={() => mudarAba(petSelecionado ? 'dashboard' : 'lista')}
            onMeusPets={() => mudarAba('lista')}
            onVeterinarios={() => mudarAba('veterinarios')}
            onTratamentos={() => abrirCuidado('tratamentos')}
            onMedicamentos={() => abrirCuidado('medicamentos')}/>
        )}
      </ScrollView>

      {(aba !== 'vacinas' || mostrarNavVacinas) && !['perfil','validacao','solicitacoes','veterinarios'].includes(aba) && (
      <View style={styles.navegacao} testID="navegacao-inferior">
        <Pressable style={styles.navItem} accessibilityRole="button" accessibilityLabel="Início"
          aria-selected={aba === 'lista' || aba === 'dashboard'} onPress={() => mudarAba(petSelecionado ? 'dashboard' : 'lista')}>
          <Ionicons name="home" size={22} color={aba === 'lista' || aba === 'dashboard' ? lilas : cinza} />
          <Text style={[styles.navTexto, (aba === 'lista' || aba === 'dashboard') && styles.navAtivo]}>Início</Text>
        </Pressable>
        <Pressable style={styles.navItem} accessibilityRole="button" accessibilityLabel="Agenda"
          aria-selected={aba === 'agenda'} onPress={() => mudarAba('agenda')}>
          <Ionicons name="calendar-outline" size={22} color={aba === 'agenda' ? lilas : cinza} />
          <Text style={[styles.navTexto,aba === 'agenda' && styles.navAtivo]}>Agenda</Text>
        </Pressable>
        <View style={styles.navItem}>
          <Pressable style={styles.navMais} accessibilityRole="button" accessibilityLabel={aba === 'agenda' ? 'Adicionar à agenda' : aba === 'medicamentos' ? 'Adicionar medicamento' : 'Adicionar pet'} onPress={adicionarRapido}>
            <Ionicons name="add" size={28} color="#FFFFFF" />
          </Pressable>
        </View>
        <Pressable style={styles.navItem} accessibilityRole="button" accessibilityLabel="Saúde"
          aria-selected={saudeAtiva} onPress={() => mudarAba('saude')}>
          <Ionicons name="heart-outline" size={22} color={saudeAtiva ? lilas : cinza} />
          <Text style={[styles.navTexto, saudeAtiva && styles.navAtivo]}>Saúde</Text>
        </Pressable>
        <Pressable style={styles.navItem} accessibilityRole="button" accessibilityLabel="Mais"
          aria-selected={aba === 'mais'} onPress={() => mudarAba('mais')}>
          <Ionicons name="menu-outline" size={22} color={aba === 'mais' ? lilas : cinza} />
          <Text style={[styles.navTexto, aba === 'mais' && styles.navAtivo]}>Mais</Text>
        </Pressable>
      </View>
      )}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  tela: { flex: 1, backgroundColor: '#FFFFFF' },
  rolagem: { flex: 1 },
  conteudo: { paddingHorizontal: 22, paddingTop: 42, paddingBottom: 35 },
  topo: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 },
  titulo: { color: texto, fontSize: 24, fontWeight: '700' },
  subtitulo: { color: cinza, fontSize: 13, marginTop: 7, marginBottom: 22 },
  adicionarCircular: { backgroundColor: lilas, width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },
  resumo: { backgroundColor: lilasClaro, borderRadius: 12, padding: 16, marginBottom: 17 },
  resumoTitulo: { color: cinza, fontSize: 12 },
  resumoNumero: { color: lilas, fontWeight: '700', fontSize: 30, marginTop: 4 },
  vazio: { alignItems: 'center', gap: 9, paddingVertical: 28 },
  vazioTitulo: { color: texto, fontWeight: '700', fontSize: 16 },
  mensagem: { color: cinza, fontSize: 13, lineHeight: 19, marginTop: 8 },
  petCard: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E6E2EF', borderRadius: 12, padding: 13, marginBottom: 11 },
  petCardAtivo: { borderColor: lilas, borderWidth: 1.5 },
  avatar: { width: 47, height: 47, borderRadius: 24, backgroundColor: lilasClaro, justifyContent: 'center', alignItems: 'center' },
  petNome: { color: texto, fontWeight: '700', fontSize: 15 },
  petDescricao: { color: cinza, fontSize: 12, marginTop: 4 },
  sucesso: { color: lilas, fontSize: 13, marginVertical: 9 },
  erro: { color: '#C65F6A', fontSize: 13, marginVertical: 9 },
  link: { marginVertical: 6 },
  linkTexto: { color: lilas, fontWeight: '700' },
  botaoRoxo: { backgroundColor: lilas, borderRadius: 11, minHeight: 48, justifyContent: 'center', alignItems: 'center', marginTop: 15, paddingHorizontal: 18 },
  botaoRoxoTexto: { color: '#FFFFFF', fontWeight: '700', fontSize: 14 },
  cabecalhoVoltar: { flexDirection: 'row', alignItems: 'center', gap: 9, marginBottom: 12 },
  label: { color: texto, fontWeight: '600', fontSize: 13, marginTop: 16, marginBottom: 9 },
  campo: { borderWidth: 1, borderColor: '#D8D3EC', borderRadius: 11, minHeight: 50, paddingHorizontal: 13, fontSize: 15, color: texto, backgroundColor: '#FFFFFF' },
  opcoes: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  opcao: { borderWidth: 1, borderColor: '#D8D3EC', borderRadius: 20, paddingHorizontal: 12, paddingVertical: 9 },
  opcaoAtiva: { borderColor: lilas, backgroundColor: lilasClaro },
  opcaoTexto: { fontSize: 12, color: cinza },
  opcaoTextoAtivo: { fontWeight: '700', color: lilas },
  dica: { backgroundColor: lilasClaro, borderRadius: 12, padding: 14, marginTop: 18 },
  dicaTexto: { color: cinza, fontSize: 12, lineHeight: 18 },
  navegacao: { flexDirection: 'row', alignItems: 'center', borderTopColor: '#EAE6F0', borderTopWidth: 1, backgroundColor: '#FFFFFF', paddingVertical: 10, paddingBottom: Platform.OS === 'ios' ? 25 : 12 },
  navItem: { flex: 1, flexBasis: 0, minWidth: 0, minHeight: 48, alignItems: 'center', justifyContent: 'center', gap: 5 },
  navTexto: { fontSize: 11, color: cinza },
  navAtivo: { color: lilas, fontWeight: '700' },
  navMais: { width: 48, height: 48, borderRadius: 24, backgroundColor: lilas, justifyContent: 'center', alignItems: 'center', marginTop: -18 },
});
