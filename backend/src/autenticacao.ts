import type { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { jwtSecret } from './config.js';

// É o mesmo formato de token usado pelas rotas /pets.
export function autenticar(req:Request,res:Response,next:NextFunction) {
  const header=req.headers.authorization;
  if(!header?.startsWith('Bearer ')) { res.status(401).json({mensagem:'Você precisa estar autenticado.'});return; }
  try {
    const payload=jwt.verify(header.slice(7),jwtSecret,{algorithms:['HS256']});
    const id=typeof payload==='string' ? NaN : Number(payload.id_usuario);
    if(!Number.isSafeInteger(id)||id<=0){res.status(401).json({mensagem:'Token sem identificação válida.'});return;}
    res.locals.idUsuario=id;
    next();
  }catch {res.status(401).json({mensagem:'Sessão inválida ou expirada.'});}
}
