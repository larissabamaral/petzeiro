import { useEffect, useState } from 'react';
import { StatusBar } from 'expo-status-bar';
import * as SecureStore from 'expo-secure-store';
import { Ionicons } from '@expo/vector-icons';
import MeusPetsScreen from './src/screens/MeusPetsScreen';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  Image,
} from 'react-native';

type Usuario = {
  id_usuario: number;
  nome: string;
  email: string;
};

type Sessao = {
  usuario: Usuario;
  token: string;
};

type Tela = 'login' | 'cadastro';

const CHAVE_TOKEN = 'petzeiro_token';
const API_URL = process.env.EXPO_PUBLIC_API_URL?.replace(/\/$/, '');

const cores = {
  primaria: '#7566AF',
  secundaria: '#A89CD6',
  lilasClaro: '#ECE9FC',
  fundo: '#F9F9FA',
  branco: '#FFFFFF',
  texto: '#1C2340',
  textoSecundario: '#62677D',
  borda: '#D8D3EC',
  erro: '#C65F6A',
};

export default function App() {
  const [tela, setTela] = useState<Tela>('login');
  const [nome, setNome] = useState('');
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [confirmarSenha, setConfirmarSenha] = useState('');
  const [mostrarSenha, setMostrarSenha] = useState(false);
  const [erro, setErro] = useState('');
  const [sucesso, setSucesso] = useState('');
  const [carregando, setCarregando] = useState(false);
  const [sessao, setSessao] = useState<Sessao | null>(null);
  const [verificandoSessao, setVerificandoSessao] = useState(true);

  useEffect(() => {
    let ativo = true;

    async function restaurarSessao() {
      try {
        // Na web a sessão fica apenas em memória nesta versão.
        if (Platform.OS === 'web') return;

        const token = await SecureStore.getItemAsync(CHAVE_TOKEN);
        if (!token) return;
        if (!API_URL) throw new Error('Endereço da API não configurado.');

        const resposta = await fetch(`${API_URL}/usuarios/me`, {
          headers: { Authorization: `Bearer ${token}` },
        });

        if (resposta.status === 401) {
          await SecureStore.deleteItemAsync(CHAVE_TOKEN);
          return;
        }
        if (!resposta.ok) throw new Error(`HTTP ${resposta.status}`);

        const dados = (await resposta.json()) as { usuario?: Usuario };
        if (!dados.usuario) throw new Error('Resposta sem dados de usuário.');

        if (ativo) setSessao({ token, usuario: dados.usuario });
      } catch (falha) {
        console.error('Falha ao restaurar a sessão:', falha);
        if (ativo) setErro('Não foi possível restaurar a sessão. Entre novamente.');
      } finally {
        if (ativo) setVerificandoSessao(false);
      }
    }

    void restaurarSessao();
    return () => { ativo = false; };
  }, []);

  function trocarTela(destino: Tela) {
    setTela(destino);
    setErro('');
    setSucesso('');
    setSenha('');
    setConfirmarSenha('');
    setMostrarSenha(false);
  }

  async function entrar() {
    setErro('');
    setSucesso('');

    if (!email.trim() || !senha) {
      setErro('Preencha seu e-mail e sua senha.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setErro('Informe um e-mail válido.');
      return;
    }
    if (!API_URL) {
      setErro('Endereço da API não configurado.');
      return;
    }

    setCarregando(true);
    try {
      const resposta = await fetch(`${API_URL}/usuarios/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim().toLowerCase(), senha }),
      });
      const dados = (await resposta.json()) as {
        mensagem?: string;
        token?: string;
        usuario?: Usuario;
      };
      if (!resposta.ok) {
        setErro(dados.mensagem ?? 'Não foi possível realizar o login.');
        return;
      }
      if (!dados.token || !dados.usuario) {
        setErro('Resposta de login incompleta.');
        return;
      }

      if (Platform.OS !== 'web') {
        await SecureStore.setItemAsync(CHAVE_TOKEN, dados.token);
      }
      setSessao({ usuario: dados.usuario, token: dados.token });
      setSenha('');
    } catch (falha) {
      console.error('Erro ao realizar login:', falha);
      setErro('Não foi possível conectar ao servidor.');
    } finally {
      setCarregando(false);
    }
  }

  async function cadastrar() {
    setErro('');
    setSucesso('');

    if (!nome.trim() || !email.trim() || !senha || !confirmarSenha) {
      setErro('Preencha todos os campos.');
      return;
    }
    if (nome.trim().length < 2 || nome.trim().length > 150) {
      setErro('O nome deve ter entre 2 e 150 caracteres.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setErro('Informe um e-mail válido.');
      return;
    }
    if (senha.length < 8) {
      setErro('A senha deve ter pelo menos 8 caracteres.');
      return;
    }
    if (senha !== confirmarSenha) {
      setErro('As senhas não coincidem.');
      return;
    }
    if (!API_URL) {
      setErro('Endereço da API não configurado.');
      return;
    }

    setCarregando(true);
    try {
      const resposta = await fetch(`${API_URL}/usuarios`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          nome: nome.trim(),
          email: email.trim().toLowerCase(),
          senha,
        }),
      });

      const dados = (await resposta.json()) as { mensagem?: string };
      if (!resposta.ok) {
        setErro(dados.mensagem ?? 'Não foi possível realizar o cadastro.');
        return;
      }

      setNome('');
      setSenha('');
      setConfirmarSenha('');
      setTela('login');
      setSucesso('Conta criada com sucesso! Faça seu login.');
    } catch (falha) {
      console.error('Erro ao realizar cadastro:', falha);
      setErro('Não foi possível conectar ao servidor.');
    } finally {
      setCarregando(false);
    }
  }

  async function sair() {
    try {
      if (Platform.OS !== 'web') {
        await SecureStore.deleteItemAsync(CHAVE_TOKEN);
      }
      setSessao(null);
      setEmail('');
      setSenha('');
      setNome('');
      setConfirmarSenha('');
      setTela('login');
      setErro('');
      setSucesso('');
    } catch (falha) {
      console.error('Erro ao sair:', falha);
      setErro('Não foi possível sair da conta.');
    }
  }

  if (verificandoSessao) {
    return (
      <View style={[styles.tela, styles.centralizado]}>
        <StatusBar style="dark" />
        <Text style={styles.subtitulo}>Verificando sua sessão...</Text>
      </View>
    );
  }

  // Tela inicial ainda provisória: substituiremos pelas telas 4 e 5 do protótipo.
  if (sessao) {
    return (
      <MeusPetsScreen
        token={sessao.token}
        apiUrl={API_URL ?? ''}
        usuarioNome={sessao.usuario.nome}
        onSair={sair}
      />
    );
  }

  return (
    <KeyboardAvoidingView
      style={styles.tela}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <StatusBar style="dark" />
      {tela === 'login' ? (
        <View style={styles.tela}>
          {/* Formas decorativas do protótipo de login */}
          <View pointerEvents="none" style={styles.circuloSuperior} />
          <View pointerEvents="none" style={styles.circuloInferior} />
          <Ionicons name="paw" size={56} color="#EFE2E3" style={styles.pataDecorativa} />

          <ScrollView contentContainerStyle={styles.conteudoLogin} keyboardShouldPersistTaps="handled">
            <View style={styles.formulario}>
              <Image
                source={require('./assets/logotipo.png')}
                style={styles.logoLogin}
                resizeMode="contain"
              />
              <Text style={styles.sloganLogin}>Todos os cuidados do seu pet em um só lugar</Text>

              <View style={styles.grupoCampos}>
                <View style={styles.campoComIcone}>
                  <Ionicons name="person-outline" size={20} color={cores.textoSecundario} />
                  <TextInput
                    style={styles.textoCampo}
                    placeholder="E-mail"
                    placeholderTextColor={cores.textoSecundario}
                    keyboardType="email-address"
                    autoCapitalize="none"
                    autoCorrect={false}
                    autoComplete="email"
                    value={email}
                    onChangeText={setEmail}
                  />
                </View>
                <View style={styles.campoComIcone}>
                  <Ionicons name="lock-closed-outline" size={20} color={cores.textoSecundario} />
                  <TextInput
                    style={styles.textoCampo}
                    placeholder="Senha"
                    placeholderTextColor={cores.textoSecundario}
                    secureTextEntry={!mostrarSenha}
                    autoComplete="current-password"
                    value={senha}
                    onChangeText={setSenha}
                  />
                  <Pressable onPress={() => setMostrarSenha(!mostrarSenha)} accessibilityLabel={mostrarSenha ? 'Ocultar senha' : 'Mostrar senha'}>
                    <Ionicons name={mostrarSenha ? 'eye-off-outline' : 'eye-outline'} size={22} color={cores.textoSecundario} />
                  </Pressable>
                </View>
              </View>

              {erro !== '' && <Text style={styles.textoErro}>{erro}</Text>}
              {sucesso !== '' && <Text style={styles.textoSucesso}>{sucesso}</Text>}

              <Pressable
                style={[styles.botaoPrincipal, carregando && styles.botaoDesabilitado]}
                onPress={entrar}
                disabled={carregando}
              >
                <Text style={styles.textoBotaoPrincipal}>{carregando ? 'Entrando...' : 'Entrar'}</Text>
              </Pressable>

              <Pressable onPress={() => setErro('Recuperação de senha ainda não disponível.')}>
                <Text style={styles.linkEsqueceu}>Esqueceu sua senha?</Text>
              </Pressable>

              <View style={styles.divisor}>
                <View style={styles.linhaDivisor} />
                <Text style={styles.textoDivisor}>ou</Text>
                <View style={styles.linhaDivisor} />
              </View>

              <Pressable style={styles.botaoSecundario} onPress={() => trocarTela('cadastro')}>
                <Text style={styles.textoBotaoSecundario}>Criar conta</Text>
              </Pressable>
            </View>
          </ScrollView>
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.conteudoCadastro} keyboardShouldPersistTaps="handled">
          <View style={styles.formulario}>
            <View style={styles.topoCadastro}>
              <Pressable onPress={() => trocarTela('login')} accessibilityLabel="Voltar ao login">
                <Ionicons name="chevron-back" size={28} color={cores.texto} />
              </Pressable>
              <View style={styles.etapas}>
                <View style={[styles.etapa, styles.etapaAtiva]} />
                <View style={styles.etapa} />
                <View style={styles.etapa} />
              </View>
              <View style={{ width: 28 }} />
            </View>

            <Text style={styles.tituloCadastro}>Criar conta</Text>
            <Text style={styles.subtituloCadastro}>Preencha seus dados para começar</Text>

            <View style={styles.grupoCamposCadastro}>
              <View style={styles.campoComIcone}>
                <Ionicons name="person-outline" size={20} color={cores.textoSecundario} />
                <TextInput
                  style={styles.textoCampo}
                  placeholder="Nome completo"
                  placeholderTextColor={cores.textoSecundario}
                  value={nome}
                  onChangeText={setNome}
                  autoCapitalize="words"
                  autoComplete="name"
                />
              </View>
              <View style={styles.campoComIcone}>
                <Ionicons name="mail-outline" size={20} color={cores.textoSecundario} />
                <TextInput
                  style={styles.textoCampo}
                  placeholder="E-mail"
                  placeholderTextColor={cores.textoSecundario}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoCorrect={false}
                  autoComplete="email"
                  value={email}
                  onChangeText={setEmail}
                />
              </View>
              <View style={styles.campoComIcone}>
                <Ionicons name="lock-closed-outline" size={20} color={cores.textoSecundario} />
                <TextInput
                  style={styles.textoCampo}
                  placeholder="Senha"
                  placeholderTextColor={cores.textoSecundario}
                  secureTextEntry={!mostrarSenha}
                  autoComplete="new-password"
                  value={senha}
                  onChangeText={setSenha}
                />
                <Pressable onPress={() => setMostrarSenha(!mostrarSenha)} accessibilityLabel={mostrarSenha ? 'Ocultar senha' : 'Mostrar senha'}>
                  <Ionicons name={mostrarSenha ? 'eye-off-outline' : 'eye-outline'} size={22} color={cores.textoSecundario} />
                </Pressable>
              </View>
              <View style={styles.campoComIcone}>
                <Ionicons name="lock-closed-outline" size={20} color={cores.textoSecundario} />
                <TextInput
                  style={styles.textoCampo}
                  placeholder="Confirmar senha"
                  placeholderTextColor={cores.textoSecundario}
                  secureTextEntry={!mostrarSenha}
                  autoComplete="new-password"
                  value={confirmarSenha}
                  onChangeText={setConfirmarSenha}
                />
                <Pressable onPress={() => setMostrarSenha(!mostrarSenha)} accessibilityLabel={mostrarSenha ? 'Ocultar senha' : 'Mostrar senha'}>
                  <Ionicons name={mostrarSenha ? 'eye-off-outline' : 'eye-outline'} size={22} color={cores.textoSecundario} />
                </Pressable>
              </View>
            </View>

            {/* Informação sobre a conta */}
            <View style={styles.avisoConta}>
              <Ionicons
                name="information-circle-outline"
                size={24}
                color={cores.primaria}
              />

              <Text style={styles.textoAvisoConta}>
                Uma única conta permite gerenciar seus pets.
                Profissionais veterinários poderão solicitar
                verificação pelo perfil.
              </Text>
            </View>

            {erro !== '' && <Text style={styles.textoErro}>{erro}</Text>}
            {sucesso !== '' && <Text style={styles.textoSucesso}>{sucesso}</Text>}

            <Pressable
              style={[styles.botaoPrincipal, styles.botaoContinuar, carregando && styles.botaoDesabilitado]}
              onPress={cadastrar}
              disabled={carregando}
            >
              <Text style={styles.textoBotaoPrincipal}>{carregando ? 'Aguarde...' : 'Continuar'}</Text>
            </Pressable>
          </View>
        </ScrollView>
      )}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  tela: { flex: 1, backgroundColor: cores.fundo },
  centralizado: { justifyContent: 'center', alignItems: 'center' },
  conteudoLogin: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 28,
    paddingVertical: 56,
  },
  conteudoCadastro: {
    flexGrow: 1,
    alignItems: 'center',
    paddingHorizontal: 26,
    paddingTop: Platform.OS === 'android' ? 42 : 28,
    paddingBottom: 36,
    backgroundColor: cores.branco,
  },
  conteudoInicial: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  formulario: { width: '100%', maxWidth: 420 },
  logoLogin: { width: 270, height: 132, alignSelf: 'center' },
  sloganLogin: {
    maxWidth: 215,
    alignSelf: 'center',
    textAlign: 'center',
    fontSize: 14,
    lineHeight: 21,
    color: cores.texto,
    marginTop: 4,
    marginBottom: 46,
  },
  grupoCampos: { gap: 12 },
  grupoCamposCadastro: { gap: 12, marginTop: 28 },
  campoComIcone: {
    height: 52,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    paddingHorizontal: 15,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: cores.borda,
    backgroundColor: cores.branco,
  },
  textoCampo: {
    flex: 1,
    height: '100%',
    fontSize: 15,
    color: cores.texto,
    paddingVertical: 0,
  },
  botaoPrincipal: {
    backgroundColor: cores.primaria,
    borderRadius: 12,
    minHeight: 49,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
    marginTop: 15,
  },
  textoBotaoPrincipal: { color: cores.branco, fontWeight: '600', fontSize: 15 },
  botaoDesabilitado: { opacity: 0.6 },
  linkEsqueceu: {
    color: cores.primaria,
    textAlign: 'center',
    fontSize: 13,
    marginTop: 25,
  },
  divisor: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 36, marginBottom: 24 },
  linhaDivisor: { flex: 1, height: 1, backgroundColor: '#DADADA' },
  textoDivisor: { color: cores.textoSecundario, fontSize: 13 },
  botaoSecundario: {
    borderWidth: 1.5,
    borderColor: cores.primaria,
    backgroundColor: cores.branco,
    minHeight: 50,
    borderRadius: 13,
    justifyContent: 'center',
    alignItems: 'center',
  },
  textoBotaoSecundario: { color: cores.primaria, fontSize: 15, fontWeight: '600' },
  circuloSuperior: {
    position: 'absolute',
    top: -130,
    right: -115,
    width: 240,
    height: 240,
    borderRadius: 120,
    backgroundColor: '#CDC5E8',
  },
  circuloInferior: {
    position: 'absolute',
    bottom: -110,
    right: -65,
    width: 220,
    height: 220,
    borderRadius: 110,
    backgroundColor: '#BDB2E0',
  },
  
  pataDecorativa: {
    position: 'absolute', bottom: 4, left: 14, opacity: 0.38
  },
  
  topoCadastro: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 41,
  },

  etapas: {
    flexDirection: 'row', gap: 15, alignItems: 'center'
  },
  
  etapa: {
    height: 7, width: 7, borderRadius: 4, backgroundColor: '#DEDCE9'
  },
  
  etapaAtiva: {
    backgroundColor: cores.primaria
  },
  
  tituloCadastro: {
    fontSize: 25, fontWeight: '700', color: cores.texto, textAlign: 'center'
  },
  
  subtituloCadastro: {
    color: cores.textoSecundario, textAlign: 'center', fontSize: 13, marginTop: 8
  },
  
  tituloTipo: {
    marginTop: 30, marginBottom: 12, fontSize: 15, fontWeight: '700', color: cores.texto
  },
  
  opcaoPerfil: {
    flexDirection: 'row', alignItems: 'center', gap: 9, minHeight: 34
  },
  
  textoOpcaoPerfil: {
    color: cores.texto, fontSize: 15
  },
  
  botaoContinuar: {
    marginTop: 31
  },
  
  textoErro: {
    color: cores.erro, fontSize: 13, marginTop: 12, lineHeight: 19
  },
  
  textoSucesso: {
    color: cores.primaria, fontSize: 13, marginTop: 12, fontWeight: '600'
  },
  
  titulo: {
    fontSize: 24, fontWeight: '700', color: cores.texto
  },
  
  subtitulo: {
    fontSize: 14, color: cores.textoSecundario, marginTop: 8, marginBottom: 25
  },
  
  cartao: {
    backgroundColor: cores.branco, padding: 20, borderRadius: 13, borderWidth: 1, borderColor: cores.borda
  },
  
  textoCartao: {
    fontSize: 16, fontWeight: '700', color: cores.texto, marginBottom: 10
  },
  
  textoAuxiliar: {
    fontSize: 14, lineHeight: 20, color: cores.textoSecundario
  },
  
  avisoConta: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: cores.lilasClaro,
    borderRadius: 12,
    padding: 16,
    marginTop: 24,
    gap: 12,
  },

  textoAvisoConta: {
    flex: 1,
    color: cores.texto,
    fontSize: 13,
    lineHeight: 20,
  },
});
