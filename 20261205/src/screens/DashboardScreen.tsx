import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

export type PetDashboard = {
  id_pet: number;
  nome: string;
  especie: string;
  raca: string | null;
  sexo: 'macho' | 'femea' | 'desconhecido';
  data_nascimento: string | null;
};

type Props = {
  pet: PetDashboard;
  usuarioNome: string;
  onVerPerfil?: () => void;
  onAbrirVacinas?: () => void;
};

const cor = {
  primaria: '#7566AF',
  lilas: '#ECE9FC',
  lilasSuave: '#F4F1FB',
  texto: '#1C2340',
  secundario: '#62677D',
  borda: '#F0EDF5',
  branco: '#FFFFFF',
};

function idadePorData(iso: string | null): string {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return 'Idade não informada';
  const [ano, mes, dia] = iso.split('-').map(Number);
  const agora = new Date();
  let anos = agora.getFullYear() - ano;
  if (agora.getMonth() + 1 < mes ||
      (agora.getMonth() + 1 === mes && agora.getDate() < dia)) anos--;
  if (anos < 0) return 'Idade não informada';
  if (anos === 0) return 'Menos de 1 ano';
  return `${anos} ${anos === 1 ? 'ano' : 'anos'}`;
}

const indicadores = [
  { titulo: 'Vacinas', icone: 'bandage-outline' },
  { titulo: 'Medicamentos', icone: 'medkit-outline' },
  { titulo: 'Consultas', icone: 'calendar-outline' },
] as const;

export default function DashboardScreen({ pet, usuarioNome, onVerPerfil, onAbrirVacinas }: Props) {
  const primeiroNome = usuarioNome.trim().split(/\s+/)[0] || 'Tutor';
  const descricaoPet = `${pet.raca || pet.especie} • ${idadePorData(pet.data_nascimento)}`;

  return (
    <View style={styles.pagina}>
      {/* Cabeçalho igual à composição da tela 5 do protótipo. */}
      <View style={styles.cabecalho}>
        <View style={styles.cabecalhoTexto}>
          <Text style={styles.saudacao}>Olá, {primeiroNome}!</Text>
          <Text style={styles.subtitulo}>Veja os cuidados de {pet.nome} hoje.</Text>
        </View>
        <Ionicons name="notifications-outline" size={24} color={cor.texto} />
      </View>

      {/* O protótipo usa foto. Enquanto não houver fotos no banco,
          usamos um ícone no mesmo espaço circular. */}
      <View style={styles.cartaoPet}>
        <View style={styles.avatar}>
          <Ionicons name="paw" size={28} color={cor.primaria} />
        </View>
        <View style={styles.infoPet}>
          <Text style={styles.nomePet}>{pet.nome}</Text>
          <Text style={styles.descricaoPet} numberOfLines={1}>{descricaoPet}</Text>
          <Pressable
            disabled={!onVerPerfil}
            onPress={onVerPerfil}
            accessibilityRole="button"
            accessibilityLabel={`Ver perfil de ${pet.nome}`}
          >
            <Text style={styles.verPerfil}>Ver perfil ›</Text>
          </Pressable>
        </View>
      </View>

      {/* Os totais só serão exibidos quando integrarmos vacinas,
          medicamentos e consultas às rotas do backend. */}
      <View style={styles.gradeIndicadores}>
        {indicadores.map(item => (
          <Pressable
            key={item.titulo}
            style={styles.indicador}
            onPress={item.titulo === 'Vacinas' ? onAbrirVacinas : undefined}
            disabled={item.titulo !== 'Vacinas' || !onAbrirVacinas}
            accessibilityRole="button"
            accessibilityLabel={`Abrir ${item.titulo}`}
          >
            <View style={styles.circuloIndicador}>
              <Ionicons name={item.icone} size={22} color={cor.primaria} />
            </View>
            <Text style={styles.indicadorTitulo}>{item.titulo}</Text>
            <Text style={styles.indicadorValor}>—</Text>
          </Pressable>
        ))}
      </View>

      <View style={styles.tituloEventosLinha}>
        <Text style={styles.tituloEventos}>Próximos eventos</Text>
        <Text style={styles.verTodos}>Ver todos ›</Text>
      </View>

      {/* Não inventamos compromissos: a agenda ainda não foi integrada. */}
      <View style={styles.cartaoEventoVazio}>
        <View style={styles.iconeEvento}>
          <Ionicons name="calendar-outline" size={21} color={cor.primaria} />
        </View>
        <View style={styles.eventoTexto}>
          <Text style={styles.eventoVazioTitulo}>Seus próximos cuidados</Text>
          <Text style={styles.eventoVazioDescricao}>
            Vacinas, medicamentos e consultas aparecerão aqui quando integrarmos a agenda.
          </Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  pagina: { flex: 1, backgroundColor: cor.branco },
  cabecalho: {
    flexDirection: 'row', alignItems: 'flex-start',
    justifyContent: 'space-between', marginBottom: 19,
  },
  cabecalhoTexto: { flex: 1, marginRight: 10 },
  saudacao: { fontWeight: '700', fontSize: 20, color: cor.texto },
  subtitulo: { fontSize: 12, color: cor.secundario, marginTop: 4 },
  cartaoPet: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: cor.lilas,
    borderRadius: 14, minHeight: 84, padding: 12, marginBottom: 10,
  },
  avatar: {
    width: 55, height: 55, borderRadius: 30, backgroundColor: cor.branco,
    alignItems: 'center', justifyContent: 'center', marginRight: 10,
  },
  infoPet: { flex: 1 },
  nomePet: { fontWeight: '700', fontSize: 15, color: cor.texto },
  descricaoPet: { fontSize: 11, color: cor.secundario, marginTop: 3 },
  verPerfil: { fontSize: 11, color: cor.texto, marginTop: 6 },
  gradeIndicadores: { flexDirection: 'row', gap: 8, marginBottom: 23 },
  indicador: {
    flex: 1, minWidth: 0, backgroundColor: cor.lilasSuave,
    borderRadius: 13, alignItems: 'center', justifyContent: 'center',
    paddingTop: 11, paddingBottom: 10, paddingHorizontal: 3,
  },
  circuloIndicador: {
    width: 36, height: 36, borderRadius: 18, backgroundColor: '#E3DBFA',
    alignItems: 'center', justifyContent: 'center', marginBottom: 8,
  },
  indicadorTitulo: { color: cor.texto, fontSize: 10, textAlign: 'center' },
  indicadorValor: { color: cor.texto, fontSize: 18, fontWeight: '700', marginTop: 3 },
  tituloEventosLinha: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    marginBottom: 13,
  },
  tituloEventos: { color: cor.texto, fontSize: 15, fontWeight: '700' },
  verTodos: { color: cor.primaria, fontSize: 11 },
  cartaoEventoVazio: {
    flexDirection: 'row', alignItems: 'center', padding: 12,
    backgroundColor: cor.branco, borderColor: cor.borda,
    borderWidth: 1, borderRadius: 12,
  },
  iconeEvento: {
    backgroundColor: cor.lilasSuave, borderRadius: 20,
    width: 38, height: 38, justifyContent: 'center', alignItems: 'center', marginRight: 10,
  },
  eventoTexto: { flex: 1 },
  eventoVazioTitulo: { fontSize: 12, fontWeight: '600', color: cor.texto },
  eventoVazioDescricao: { fontSize: 11, lineHeight: 16, color: cor.secundario, marginTop: 4 },
});
