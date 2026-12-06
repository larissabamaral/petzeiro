import {Ionicons} from '@expo/vector-icons';
import {StyleSheet, Text, View} from 'react-native';
import {Cabecalho, cor, Linha, uistyle} from '../components/PetUI';

type Props = {
  nomePet?: string;
  onVoltar: () => void;
  onAbrirVacinas: () => void;
  onAbrirMedicamentos: () => void;
  onAbrirTratamentos: () => void;
};

export default function SaudeScreen({nomePet, onVoltar, onAbrirVacinas, onAbrirMedicamentos, onAbrirTratamentos}: Props) {
  return <View>
    <Cabecalho titulo="Saúde" onVoltar={onVoltar}/>
    <View style={styles.resumo}>
      <Ionicons name="heart-outline" size={30} color={cor.roxo}/>
      <View style={styles.textos}>
        <Text style={styles.titulo}>{nomePet ? `Cuidados de ${nomePet}` : 'Cuidados com seus pets'}</Text>
        <Text style={styles.subtitulo}>
          {nomePet ? 'Acompanhe os registros de saúde do seu animal.' : 'Selecione um animal em Meus pets para acessar suas vacinas.'}
        </Text>
      </View>
    </View>
    <Text style={[uistyle.subtitulo, styles.instrucao]}>Escolha o registro que deseja consultar.</Text>
    <Linha icone="bandage-outline" titulo="Vacinas" subtitulo="Histórico de vacinação e próximas doses." onPress={onAbrirVacinas}/>
    <Linha icone="medkit-outline" titulo="Medicamentos" subtitulo="Medicamentos, dosagens e frequência de uso." onPress={onAbrirMedicamentos}/>
    <Linha icone="document-text-outline" titulo="Tratamentos" subtitulo="Acompanhamento e histórico de tratamentos." onPress={onAbrirTratamentos}/>
  </View>;
}

const styles = StyleSheet.create({
  resumo: {flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16, borderRadius: 14, backgroundColor: cor.lilas},
  textos: {flex: 1},
  titulo: {fontSize: 16, fontWeight: '700', color: cor.texto},
  subtitulo: {fontSize: 12, lineHeight: 18, marginTop: 5, color: cor.muted},
  instrucao: {marginTop: 18, marginBottom: 14},
});
