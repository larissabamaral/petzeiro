import express from 'express';
import cors from 'cors';
import usuariosRoutes from './routes/usuarios.js';
import petsRoutes from './routes/pets.js';
import recursosRoutes from './routes/recursos.js';
import veterinariosRoutes from './routes/veterinarios.js';
import validacoesRoutes from './routes/validacoes.js';
import { autenticar } from './autenticacao.js';

const app=express();
const PORT=Number(process.env.PORT)||3000;
const extras=(process.env.CORS_ORIGIN||'').split(',').map(x=>x.trim()).filter(Boolean);
app.use(cors({origin:(origin,cb)=>{
  // Expo Go não envia Origin. Expo Web usa localhost em portas diferentes.
  if(!origin||/^http:\/\/(localhost|127\.0\.0\.1|192\.168\.\d+\.\d+|10\.\d+\.\d+\.\d+):\d+$/.test(origin)||extras.includes(origin))return cb(null,true);
  cb(new Error('Origem não autorizada pelo CORS. Configure CORS_ORIGIN no Render.'));
}}));
app.use(express.json({limit:'250kb'}));
app.get('/status',(_req,res)=>res.json({mensagem:'API do Petzeiro funcionando!'}));
app.use('/usuarios',usuariosRoutes);
app.use('/pets',petsRoutes);
app.use('/recursos',autenticar,recursosRoutes);
app.use('/veterinarios',autenticar,veterinariosRoutes);
app.use('/validacoes',autenticar,validacoesRoutes);
app.listen(PORT,()=>console.log(`Servidor rodando na porta ${PORT}`));
