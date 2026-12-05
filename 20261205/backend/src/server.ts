import express from 'express';
import usuariosRoutes from './routes/usuarios.js';
import cors from 'cors';
import petsRoutes from './routes/pets.js';

const app = express();

const PORT = Number(process.env.PORT) || 3000;

app.use(cors({origin: ['http://localhost:8081']}));
app.use(express.json());

app.use('/pets', petsRoutes);

app.get('/status', (req, res) => {
  res.json({
    mensagem: 'API do Petzeiro funcionando!'
  });
});

app.use('/usuarios', usuariosRoutes);

app.listen(PORT, () => {
  console.log(`Servidor rodando na porta ${PORT}`);
});