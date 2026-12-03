
import { useState } from 'react';
import { StatusBar } from 'expo-status-bar';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  Image
} from 'react-native';

export default function App() {
  const [tela, setTela] = useState<'login' | 'cadastro'>('login');

  const [nome, setNome] = useState('');
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [confirmarSenha, setConfirmarSenha] = useState('');

  const [mostrarSenha, setMostrarSenha] = useState(false);
  const [erro, setErro] = useState('');
  const [sucesso, setSucesso] = useState('');
  const [carregando, setCarregando] = useState(false);

  const apiUrl = process.env.EXPO_PUBLIC_API_URL;

  // Alternar entre as telas de login e cadastro
  function alternarTela() {
    setTela(tela === 'login' ? 'cadastro' : 'login');
    setErro('');
    setSucesso('');
    setSenha('');
    setConfirmarSenha('');
  }

  // LOGIN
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

    if (!apiUrl) {
      setErro('Endereço da API não configurado.');
      return;
    }

    setCarregando(true);

    try {
      const resposta = await fetch(`${apiUrl}/usuarios/login`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          email: email.trim().toLowerCase(),
          senha
        })
      });

      const dados = await resposta.json();

      if (!resposta.ok) {
        setErro(dados.mensagem || 'Erro ao realizar login.');
        return;
      }

      if (!dados.token || !dados.usuario) {
        setErro('Resposta de login incompleta.');
        return;
      }

      setSucesso(`Bem-vindo(a), ${dados.usuario.nome}!`);
      setSenha('');

    } catch (erro) {
      console.error('Erro ao realizar cadastro:', erro);

      const mensagem = erro instanceof Error
        ? erro.message
        : String(erro);

      setErro(`Erro técnico no cadastro: ${mensagem}`);
    } finally {
      setCarregando(false);
    }
  }

  // CADASTRO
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

    if (!apiUrl) {
      setErro('Endereço da API não configurado.');
      return;
    }

    setCarregando(true);

    try {
      const resposta = await fetch(`${apiUrl}/usuarios`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          nome: nome.trim(),
          email: email.trim().toLowerCase(),
          senha
        })
      });

      const texto = await resposta.text();

      console.log('Status do cadastro:', resposta.status);
      console.log('Resposta do servidor:', texto.slice(0, 500));

      let dados;

      try {
        dados = JSON.parse(texto);
      } catch {
        setErro(
          `O servidor respondeu HTTP ${resposta.status}, ` +
          `mas não retornou JSON. Resposta: ${texto.slice(0, 150)}`
        );
        return;
      }
      // const dados = await resposta.json();

      if (!resposta.ok) {
        setErro(dados.mensagem || 'Erro ao realizar cadastro.');
        return;
      }

      // Cadastro realizado: voltar ao login
      setNome('');
      setSenha('');
      setConfirmarSenha('');
      setTela('login');

      setSucesso('Conta criada com sucesso! Faça seu login.');

    } catch (erro) {
      console.error('Erro ao realizar cadastro:', erro);
      setErro('Não foi possível conectar ao servidor.');
    } finally {
      setCarregando(false);
    }
  }

  return (
    <KeyboardAvoidingView
      style={styles.tela}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        contentContainerStyle={styles.container}
        keyboardShouldPersistTaps="handled"
      >
        <StatusBar style="dark" />

        <View style={styles.formulario}>

          <Image
            source={require('./assets/logotipo.png')}
            style={styles.logoHorizontal}
            resizeMode="contain"
          />

          <Text style={styles.slogan}>
            Cuidando de quem faz parte da família.
          </Text>

          {/* Cabeçalho */}
          <Text style={styles.titulo}>
            {tela === 'login'
              ? 'Bem-vindo de volta!'
              : 'Crie sua conta'}
          </Text>

          <Text style={styles.subtitulo}>
            {tela === 'login'
              ? 'Entre para acompanhar a saúde dos seus pets.'
              : 'Cadastre-se para começar a cuidar dos seus pets.'}
          </Text>

          {/* Nome: apenas no cadastro */}
          {tela === 'cadastro' && (
            <>
              <Text style={styles.label}>Nome completo</Text>

              <TextInput
                style={styles.input}
                placeholder="Digite seu nome"
                placeholderTextColor={cores.textoSecundario}
                value={nome}
                onChangeText={setNome}
                autoCapitalize="words"
                autoComplete="name"
              />
            </>
          )}

          {/* E-mail */}
          <Text style={styles.label}>E-mail</Text>

          <TextInput
            style={styles.input}
            placeholder="seuemail@exemplo.com"
            placeholderTextColor={cores.textoSecundario}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="email"
            value={email}
            onChangeText={setEmail}
          />

          {/* Senha */}
          <Text style={styles.label}>Senha</Text>

          <View style={styles.senhaContainer}>
            <TextInput
              style={styles.senhaInput}
              placeholder="Digite sua senha"
              placeholderTextColor={cores.textoSecundario}
              secureTextEntry={!mostrarSenha}
              autoComplete={
                tela === 'login'
                  ? 'current-password'
                  : 'new-password'
              }
              value={senha}
              onChangeText={setSenha}
            />

            <Pressable
              onPress={() => setMostrarSenha(!mostrarSenha)}
            >
              <Text style={styles.mostrarSenha}>
                {mostrarSenha ? 'Ocultar' : 'Mostrar'}
              </Text>
            </Pressable>
          </View>

          {/* Confirmar senha: apenas no cadastro */}
          {tela === 'cadastro' && (
            <>
              <Text style={[styles.label, { marginTop: 20 }]}>
                Confirmar senha
              </Text>

              <TextInput
                style={styles.input}
                placeholder="Digite sua senha novamente"
                placeholderTextColor={cores.textoSecundario}
                secureTextEntry={!mostrarSenha}
                autoComplete="new-password"
                value={confirmarSenha}
                onChangeText={setConfirmarSenha}
              />
            </>
          )}

          {/* Mensagens */}
          {erro !== '' && (
            <Text style={styles.erro}>{erro}</Text>
          )}

          {sucesso !== '' && (
            <Text style={styles.sucesso}>{sucesso}</Text>
          )}

          {/* Recuperação de senha: apenas no login */}
          {tela === 'login' && (
            <Pressable
              onPress={() =>
                Alert.alert(
                  'Recuperar senha',
                  'Funcionalidade em desenvolvimento.'
                )
              }
            >
              <Text style={styles.esqueceuSenha}>
                Esqueceu sua senha?
              </Text>
            </Pressable>
          )}

          {/* Botão principal */}
          <Pressable
            style={[
              styles.botaoEntrar,
              carregando && styles.botaoDesabilitado,
              tela === 'cadastro' && { marginTop: 24 }
            ]}
            onPress={tela === 'login' ? entrar : cadastrar}
            disabled={carregando}
          >
            <Text style={styles.textoBotao}>
              {carregando
                ? 'Aguarde...'
                : tela === 'login'
                  ? 'Entrar'
                  : 'Criar conta'}
            </Text>
          </Pressable>

          {/* Alternar telas */}
          <View style={styles.rodape}>
            <Text style={styles.textoRodape}>
              {tela === 'login'
                ? 'Ainda não tem conta?'
                : 'Já tem uma conta?'}
            </Text>

            <Pressable
              onPress={alternarTela}
              disabled={carregando}
            >
              <Text style={styles.linkCadastro}>
                {tela === 'login'
                  ? 'Cadastre-se'
                  : 'Entrar'}
              </Text>
            </Pressable>
          </View>

        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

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

const styles = StyleSheet.create({

  sucesso: {
    color: cores.primaria,
    fontSize: 14,
    fontWeight: '600',
    marginTop: 10,
  },

  tela: {
    flex: 1,
    backgroundColor: cores.fundo,
  },

  container: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },

  formulario: {
    width: '100%',
    maxWidth: 420,
  },

  logo: {
    fontSize: 38,
  },

  nomeApp: {
    fontSize: 36,
    fontWeight: 'bold',
    color: cores.primaria,
    textAlign: 'center',
  },

  slogan: {
    fontSize: 14,
    color: cores.textoSecundario,
    textAlign: 'center',
    marginTop: 8,
    marginBottom: 40,
  },

  titulo: {
    fontSize: 24,
    fontWeight: 'bold',
    color: cores.texto,
    marginBottom: 8,
  },

  subtitulo: {
    fontSize: 14,
    color: cores.textoSecundario,
    marginBottom: 28,
  },

  label: {
    fontSize: 15,
    fontWeight: '600',
    color: cores.texto,
    marginBottom: 8,
  },

  input: {
    backgroundColor: cores.branco,
    borderWidth: 1,
    borderColor: cores.borda,
    borderRadius: 12,
    padding: 15,
    fontSize: 16,
    color: cores.texto,
    marginBottom: 20,
  },

  senhaContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: cores.branco,
    borderWidth: 1,
    borderColor: cores.borda,
    borderRadius: 12,
  },

  senhaInput: {
    flex: 1,
    padding: 15,
    fontSize: 16,
    color: cores.texto,
  },

  mostrarSenha: {
    color: cores.primaria,
    fontWeight: '600',
    paddingHorizontal: 14,
  },

  erro: {
    color: cores.erro,
    fontSize: 13,
    marginTop: 10,
  },

  esqueceuSenha: {
    color: cores.primaria,
    fontSize: 14,
    fontWeight: '600',
    textAlign: 'right',
    marginTop: 14,
    marginBottom: 28,
  },

  botaoEntrar: {
    backgroundColor: cores.primaria,
    borderRadius: 12,
    padding: 17,
    alignItems: 'center',
  },

  textoBotao: {
    color: cores.branco,
    fontSize: 16,
    fontWeight: 'bold',
  },

  rodape: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 28,
    gap: 5,
  },

  textoRodape: {
    color: cores.textoSecundario,
    fontSize: 14,
  },

  linkCadastro: {
    color: cores.primaria,
    fontSize: 14,
    fontWeight: 'bold',
  },

  logoHorizontal: {
    width: 280,
    height: 100,
    alignSelf: 'center',
    marginBottom: 16,
  },

  botaoDesabilitado: {
    opacity: 0.6,
  }
});
