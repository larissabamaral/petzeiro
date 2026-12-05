import {useEffect,useState} from 'react';
import {Ionicons} from '@expo/vector-icons';
import {Pressable,StyleSheet,Text,View} from 'react-native';
import {cor} from '../components/PetUI';
import {dataLocalISO,isoParaBR} from '../utils/datas';
import {requisicao,type Pet} from '../utils/requisicoes';
import type {Compromisso} from '../utils/compromissos';
export type PetDashboard=Pet;
type Proximo={titulo:string;subtitulo:string;icone:'calendar-outline'|'medkit-outline'|'medical-outline'|'notifications-outline'};
type Props={pet:Pet;usuarioNome:string;apiUrl:string;token:string;onVerPerfil?:()=>void;onAbrirVacinas?:()=>void;onAbrirMedicamentos?:()=>void;onAbrirAgenda?:()=>void;onTrocarPet?:()=>void};
function idade(data:string|null){if(!data)return 'Idade não informada';const [y,m,d]=data.split('-').map(Number);const now=new Date();let n=now.getFullYear()-y;if(now.getMonth()+1<m||(now.getMonth()+1===m&&now.getDate()<d))n--;return n<0?'Idade não informada':n===0?'Menos de 1 ano':`${n} ${n===1?'ano':'anos'}`;}
export default function DashboardScreen({pet,usuarioNome,apiUrl,token,onVerPerfil,onAbrirVacinas,onAbrirMedicamentos,onAbrirAgenda,onTrocarPet}:Props){
 const [num,setNum]=useState<{vacinas:number|null;medicamentos:number|null;consultas:number|null}>({vacinas:null,medicamentos:null,consultas:null});
 const [eventos,setEventos]=useState<Proximo[]>([]);
 useEffect(()=>{let ativo=true;const agora=new Date(),today=dataLocalISO(agora);
  void Promise.allSettled([
   requisicao<{vacinas:{id_vacina:number;nome_vacina:string;data_proxima_dose:string|null}[]}>(apiUrl,token,`/pets/${pet.id_pet}/vacinas`),
   requisicao<{medicamentos:{id_pet:number}[]}>(apiUrl,token,'/recursos/medicamentos'),
   requisicao<{compromissos:Compromisso[]}>(apiUrl,token,'/recursos/compromissos'),
  ]).then(rs=>{if(!ativo)return;
    const v=rs[0].status==='fulfilled'?rs[0].value.vacinas:null,
      m=rs[1].status==='fulfilled'?rs[1].value.medicamentos.filter(x=>x.id_pet===pet.id_pet):null,
      a=rs[2].status==='fulfilled'?rs[2].value.compromissos.filter(x=>x.id_pet===pet.id_pet):null;
    setNum({vacinas:v?.length??null,medicamentos:m?.length??null,consultas:a?.filter(x=>x.tipo_lembrete.toLowerCase().includes('consulta')).length??null});
    const proximos: {titulo:string;subtitulo:string;icone:Proximo['icone'];data:string;hora:string}[]=[];
    // Um único cadastro: todos os compromissos vêm da tabela lembrete.
    const horaAtual = `${String(agora.getHours()).padStart(2,'0')}:${String(agora.getMinutes()).padStart(2,'0')}`;
    a?.filter(x => x.status !== 'concluido' &&
      (x.data > today || (x.data === today && x.hora >= horaAtual))
    ).forEach(x => proximos.push({
      titulo: x.titulo,
      subtitulo: `${isoParaBR(x.data)} • ${x.hora}`,
      icone: x.tipo_lembrete.toLowerCase().includes('consulta') ? 'calendar-outline' : 'medkit-outline',
      data: x.data, hora: x.hora,
    }));
    v?.filter(x=>x.data_proxima_dose&&x.data_proxima_dose>=today).forEach(x=>proximos.push({titulo:`Vacina - ${x.nome_vacina}`,subtitulo:`Próxima dose: ${isoParaBR(x.data_proxima_dose)}`,icone:'medical-outline',data:x.data_proxima_dose!,hora:'23:59'}));
    proximos.sort((x,y)=>x.data.localeCompare(y.data)||x.hora.localeCompare(y.hora));setEventos(proximos.slice(0,5));
  });return()=>{ativo=false;};
 },[pet.id_pet,apiUrl,token]);
 const cards=[{titulo:'Vacinas',icone:'bandage-outline',valor:num.vacinas,onPress:onAbrirVacinas},
 {titulo:'Medicamentos',icone:'medkit-outline',valor:num.medicamentos,onPress:onAbrirMedicamentos},
 {titulo:'Consultas',icone:'calendar-outline',valor:num.consultas,onPress:onAbrirAgenda}] as const;
 return <View style={styles.pagina}>
  <View style={styles.cabecalho}><View style={{flex:1}}><Text style={styles.saudacao}>Olá, {usuarioNome.trim().split(/\s+/)[0]||'Tutor'}!</Text><Text style={styles.subtitulo}>Veja os cuidados de {pet.nome} hoje.</Text></View><Ionicons name="notifications-outline" size={24} color={cor.texto}/></View>
  <Pressable style={styles.cartaoPet} onPress={onVerPerfil} disabled={!onVerPerfil}>
   <View style={styles.avatar}><Ionicons name="paw" size={28} color={cor.roxo}/></View><View style={{flex:1}}><Text style={styles.nomePet}>{pet.nome}</Text><Text style={styles.descricaoPet}>{pet.raca||pet.especie} • {idade(pet.data_nascimento)}</Text><Text style={styles.perfil}>Ver perfil ›</Text></View>
  </Pressable>
  <View style={styles.grade}>{cards.map(item=><Pressable onPress={item.onPress} disabled={!item.onPress} style={styles.cardIndicador} key={item.titulo}><View style={styles.iconeIndicador}><Ionicons name={item.icone} size={21} color={cor.roxo}/></View><Text style={{fontSize:10,color:cor.texto}}>{item.titulo}</Text><Text style={{fontWeight:'700',fontSize:18,color:cor.texto,marginTop:2}}>{item.valor===null?'—':item.valor}</Text></Pressable>)}</View>
  <View style={{flexDirection:'row',justifyContent:'space-between',marginBottom:13}}><Text style={{fontSize:16,color:cor.texto,fontWeight:'700'}}>Próximos eventos</Text><Pressable onPress={onAbrirAgenda}><Text style={{fontSize:11,color:cor.roxo}}>Ver todos ›</Text></Pressable></View>
  {eventos.length?eventos.map((e,i)=><View key={i} style={styles.evento}><View style={styles.iconeEvento}><Ionicons name={e.icone} size={20} color={cor.roxo}/></View><View style={{flex:1}}><Text style={{fontSize:12,color:cor.texto,fontWeight:'700'}}>{e.titulo}</Text><Text style={{fontSize:11,color:cor.muted,marginTop:3}}>{e.subtitulo}</Text></View></View>):<Text style={{color:cor.muted,fontSize:12,lineHeight:18}}>Nenhum próximo evento registrado para {pet.nome}.</Text>}
  <Pressable onPress={onTrocarPet} style={{paddingVertical:16,alignSelf:'center'}}><Text style={{fontSize:11,color:cor.roxo}}>Trocar pet</Text></Pressable>
 </View>;
}
const styles=StyleSheet.create({
 pagina:{flex:1,backgroundColor:'#FFF'},cabecalho:{flexDirection:'row',alignItems:'flex-start',justifyContent:'space-between',marginBottom:19},saudacao:{color:cor.texto,fontWeight:'700',fontSize:20},subtitulo:{color:cor.muted,fontSize:12,marginTop:4},
 cartaoPet:{flexDirection:'row',alignItems:'center',backgroundColor:cor.lilas,borderRadius:14,minHeight:84,padding:12,marginBottom:11},avatar:{width:55,height:55,borderRadius:28,backgroundColor:'#FFF',alignItems:'center',justifyContent:'center',marginRight:10},nomePet:{fontSize:15,fontWeight:'700',color:cor.texto},descricaoPet:{fontSize:11,color:cor.muted,marginTop:3},perfil:{fontSize:11,color:cor.texto,marginTop:6},
 grade:{flexDirection:'row',gap:8,marginBottom:23},cardIndicador:{flex:1,minWidth:0,backgroundColor:cor.suave,borderRadius:13,alignItems:'center',justifyContent:'center',paddingTop:11,paddingBottom:10,paddingHorizontal:3},iconeIndicador:{width:36,height:36,borderRadius:18,backgroundColor:'#E3DBFA',justifyContent:'center',alignItems:'center',marginBottom:8},evento:{flexDirection:'row',alignItems:'center',borderColor:cor.borda,borderWidth:1,borderRadius:12,padding:12,marginBottom:8,gap:11},iconeEvento:{width:36,height:36,borderRadius:19,backgroundColor:cor.suave,alignItems:'center',justifyContent:'center'},
});
