import {Ionicons} from '@expo/vector-icons';
import DateTimePicker from '@react-native-community/datetimepicker';
import {useState} from 'react';
import {Platform,Pressable,StyleSheet,Text,TextInput,View} from 'react-native';
import {brParaISO,dataDoCampo,dataLocalBR,mascaraData,mascaraHora} from '../utils/datas';
import type {Pet} from '../utils/requisicoes';
export const cor={roxo:'#7566AF',lilas:'#ECE9FC',suave:'#F5F2FB',texto:'#1C2340',muted:'#6D7182',borda:'#EAE7F1',branco:'#FFFFFF',erro:'#C65F6A',verde:'#4F9B75',amarelo:'#E2AA32'};
export const uistyle=StyleSheet.create({
  titulo:{fontSize:20,fontWeight:'700',color:cor.texto},subtitulo:{fontSize:12,color:cor.muted,marginTop:5},
  label:{fontSize:13,fontWeight:'600',color:cor.texto,marginTop:15,marginBottom:8},
  input:{minHeight:49,borderWidth:1,borderColor:'#DDDCE8',borderRadius:11,paddingHorizontal:13,color:cor.texto,fontSize:14,backgroundColor:'#FFFFFF'},
  card:{borderRadius:13,borderWidth:1,borderColor:cor.borda,backgroundColor:cor.branco,padding:14,marginBottom:10},
  primary:{minHeight:49,backgroundColor:cor.roxo,alignItems:'center',justifyContent:'center',borderRadius:13,paddingHorizontal:14,marginTop:15},
  primaryText:{color:cor.branco,fontWeight:'700',fontSize:14},
  second:{minHeight:46,borderWidth:1.4,borderColor:cor.roxo,borderRadius:12,alignItems:'center',justifyContent:'center',marginTop:10},
  secondText:{color:cor.roxo,fontSize:14,fontWeight:'700'},
  erro:{color:cor.erro,fontSize:12,lineHeight:18,marginVertical:9},
  info:{backgroundColor:cor.suave,padding:13,borderRadius:12,marginVertical:9,color:cor.muted,fontSize:12,lineHeight:18},
});
export function Cabecalho({titulo,onVoltar,onAdd}:{titulo:string;onVoltar:()=>void;onAdd?:()=>void}){
 return <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',marginBottom:19}}>
  <Pressable onPress={onVoltar} accessibilityLabel="Voltar" style={{width:34}}><Ionicons name="chevron-back" size={26} color={cor.texto}/></Pressable>
  <Text style={[uistyle.titulo,{fontSize:17,textAlign:'center',flex:1}]}>{titulo}</Text>
  {onAdd?<Pressable onPress={onAdd} accessibilityLabel="Adicionar" style={{backgroundColor:cor.roxo,width:36,height:36,borderRadius:20,alignItems:'center',justifyContent:'center'}}><Ionicons name="add" size={23} color="#FFF"/></Pressable>:<View style={{width:34}}/>}
 </View>;
}
export function Botao({titulo,onPress,secundario,desabilitado,perigo}:{titulo:string;onPress:()=>void;secundario?:boolean;desabilitado?:boolean;perigo?:boolean}){
 return <Pressable disabled={desabilitado} onPress={onPress} style={[secundario?uistyle.second:uistyle.primary,desabilitado&&{opacity:0.55},perigo&&{borderColor:cor.erro,backgroundColor:secundario?'white':cor.erro}]}>
  <Text style={secundario?[uistyle.secondText,perigo&&{color:cor.erro}]:uistyle.primaryText}>{titulo}</Text></Pressable>;
}
export function Campo({rotulo,valor,onChange,placeholder,multiline,keyboardType}:{rotulo:string;valor:string;onChange:(v:string)=>void;placeholder?:string;multiline?:boolean;keyboardType?:'default'|'number-pad'}){
 return <><Text style={uistyle.label}>{rotulo}</Text><TextInput style={[uistyle.input,multiline&&{minHeight:86,paddingTop:12,textAlignVertical:'top'}]} value={valor} onChangeText={onChange} placeholder={placeholder} placeholderTextColor="#9695A3" multiline={multiline} keyboardType={keyboardType||'default'}/></>;
}
export function DataCampo({rotulo,valor,onChange,minima,maxima}:{rotulo:string;valor:string;onChange:(v:string)=>void;minima?:Date;maxima?:Date}){
 const [aberto,setAberto]=useState(false);
 return <><Text style={uistyle.label}>{rotulo}</Text><View style={[uistyle.input,{flexDirection:'row',alignItems:'center',paddingRight:13}]}>
   <TextInput keyboardType="number-pad" placeholder="DD/MM/AAAA" placeholderTextColor="#9695A3" value={valor} onChangeText={v=>onChange(mascaraData(v))} maxLength={10} style={{flex:1,height:47,color:cor.texto}}/>
   <Pressable accessibilityLabel="Abrir calendário" hitSlop={10} onPress={()=>setAberto(!aberto)}><Ionicons name="calendar-outline" size={21} color={cor.muted}/></Pressable>
  </View>{aberto&&Platform.OS!=='web'&&<View><DateTimePicker value={dataDoCampo(valor)} mode="date" display={Platform.OS==='ios'?'inline':'calendar'} locale="pt-BR" minimumDate={minima} maximumDate={maxima} onChange={(e,d)=>{
   if(e.type==='set'&&d)onChange(dataLocalBR(d));if(Platform.OS==='android')setAberto(false);
  }}/>{Platform.OS==='ios'&&<Pressable onPress={()=>setAberto(false)} style={{alignSelf:'flex-end',padding:8}}><Text style={{color:cor.roxo}}>Concluir</Text></Pressable>}</View>}
  {aberto&&Platform.OS==='web'&&<CalendarioWeb data={dataDoCampo(valor)} onSelecionar={d=>{onChange(dataLocalBR(d));setAberto(false);}} minima={minima} maxima={maxima}/>}
 </>;
}
export function HoraCampo({valor,onChange}:{valor:string;onChange:(v:string)=>void}){
 return <><Text style={uistyle.label}>Horário</Text><View style={[uistyle.input,{flexDirection:'row',alignItems:'center'}]}><TextInput placeholder="HH:MM" placeholderTextColor="#9695A3" value={valor} onChangeText={v=>onChange(mascaraHora(v))} maxLength={5} keyboardType="number-pad" style={{flex:1,height:47,color:cor.texto}}/><Ionicons name="time-outline" color={cor.muted} size={20}/></View></>;
}
export function Escolha({rotulo,opcoes,valor,onChange}:{rotulo:string;opcoes:{valor:string;texto:string}[];valor:string;onChange:(v:string)=>void}){
 return <><Text style={uistyle.label}>{rotulo}</Text><View style={{flexDirection:'row',flexWrap:'wrap',gap:7}}>{opcoes.map(x=><Pressable key={x.valor} onPress={()=>onChange(x.valor)} style={{paddingVertical:9,paddingHorizontal:12,borderWidth:1,borderRadius:20,borderColor:valor===x.valor?cor.roxo:cor.borda,backgroundColor:valor===x.valor?cor.lilas:'white'}}><Text style={{fontSize:12,color:valor===x.valor?cor.roxo:cor.muted,fontWeight:valor===x.valor?'700':'400'}}>{x.texto}</Text></Pressable>)}</View></>;
}
export function SeletorPet({pets,idPet,onChange}:{pets:Pet[];idPet:number|null;onChange:(id:number)=>void}){
 return <><Text style={uistyle.label}>Pet</Text><View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}>{pets.map(p=><Pressable key={p.id_pet} onPress={()=>onChange(p.id_pet)} style={{borderWidth:1,borderColor:idPet===p.id_pet?cor.roxo:cor.borda,backgroundColor:idPet===p.id_pet?cor.lilas:'white',borderRadius:11,paddingVertical:10,paddingHorizontal:14}}><Text style={{color:idPet===p.id_pet?cor.roxo:cor.texto,fontWeight:idPet===p.id_pet?'700':'400'}}>{p.nome}</Text></Pressable>)}</View></>;
}
export function Linha({icone,titulo,subtitulo,onPress,extra}:{icone:keyof typeof Ionicons.glyphMap;titulo:string;subtitulo?:string;onPress?:()=>void;extra?:string}){
 return <Pressable onPress={onPress} disabled={!onPress} style={[uistyle.card,{flexDirection:'row',alignItems:'center',gap:11}]}>
  <View style={{width:42,height:42,borderRadius:23,backgroundColor:cor.suave,justifyContent:'center',alignItems:'center'}}><Ionicons name={icone} size={22} color={cor.roxo}/></View>
  <View style={{flex:1}}><Text style={{fontSize:14,color:cor.texto,fontWeight:'700'}}>{titulo}</Text>{subtitulo&&<Text style={{fontSize:11,lineHeight:17,marginTop:4,color:cor.muted}}>{subtitulo}</Text>}</View>{extra&&<Text style={{color:cor.muted,fontSize:11}}>{extra}</Text>}{onPress&&<Ionicons name="chevron-forward" size={17} color={cor.muted}/>}</Pressable>;
}
export function Selo({texto,ativo}:{texto:string;ativo?:'positivo'|'alerta'|'neutro'}){
 const bg=ativo==='positivo'?'#DDF4E9':ativo==='alerta'?'#FFF0C4':cor.lilas,
  fg=ativo==='positivo'?'#39795A':ativo==='alerta'?'#9A7524':cor.roxo;
 return <View style={{backgroundColor:bg,borderRadius:10,paddingHorizontal:9,paddingVertical:4}}><Text style={{color:fg,fontSize:10,fontWeight:'700'}}>{texto}</Text></View>;
}

// Calendário nativo em Android/iOS; este calendário React Native também funciona no Expo Web.
export function CalendarioWeb({data,onSelecionar,minima,maxima}:{data:Date;onSelecionar:(data:Date)=>void;minima?:Date;maxima?:Date}){
 const [mes,setMes]=useState(new Date(data.getFullYear(),data.getMonth(),1));
 const ano=mes.getFullYear(),m=mes.getMonth(),primeiro=new Date(ano,m,1).getDay(),total=new Date(ano,m+1,0).getDate();
 const nomes=['Janeiro','Fevereiro','Março','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro'];
 return <View style={{borderWidth:1,borderColor:cor.borda,borderRadius:12,padding:10,marginTop:8,backgroundColor:'#FFF'}}>
  <View style={{flexDirection:'row',justifyContent:'space-between',alignItems:'center',marginBottom:9}}>
   <Pressable onPress={()=>setMes(new Date(ano,m-1,1))}><Ionicons name="chevron-back" size={20} color={cor.roxo}/></Pressable>
   <Text style={{fontWeight:'700',color:cor.texto}}>{nomes[m]} de {ano}</Text>
   <Pressable onPress={()=>setMes(new Date(ano,m+1,1))}><Ionicons name="chevron-forward" size={20} color={cor.roxo}/></Pressable>
  </View><View style={{flexDirection:'row',flexWrap:'wrap'}}>
   {['D','S','T','Q','Q','S','S'].map((x,i)=><View key={'s'+i} style={{width:'14.285%',alignItems:'center',paddingVertical:5}}><Text style={{color:cor.muted,fontSize:10}}>{x}</Text></View>)}
   {[...Array(primeiro).fill(null),...Array.from({length:total},(_,i)=>i+1)].map((d,i)=>{
     const valor=d?new Date(ano,m,d,12):null;
     const habilitado=!!valor&&(!minima||valor>=new Date(minima.getFullYear(),minima.getMonth(),minima.getDate()))&&(!maxima||valor<=new Date(maxima.getFullYear(),maxima.getMonth(),maxima.getDate(),23,59));
     const ativo=!!valor&&data.getFullYear()===ano&&data.getMonth()===m&&data.getDate()===d;
     return <Pressable key={'d'+i} disabled={!habilitado} onPress={()=>{if(valor)onSelecionar(valor);}} style={{width:'14.285%',height:34,alignItems:'center',justifyContent:'center',backgroundColor:ativo?cor.lilas:'white',borderRadius:9}}><Text style={{fontSize:12,color:habilitado?(ativo?cor.roxo:cor.texto):'#CFCDD6'}}>{d||''}</Text></Pressable>;
   })}
  </View>
 </View>;
}
