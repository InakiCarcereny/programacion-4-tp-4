import fs from 'fs';
import path from 'path';
import crypto from 'crypto';

import config from '../config';
import type { Request, Response, NextFunction } from 'express';

const MAX_BYTES = 2 * 1024 * 1024;

const FIRMAS: Record<string, (b: Buffer) => boolean> = {
  '.png': (b) =>
    b.subarray(0, 8).equals(
      Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    ),
  '.jpg': (b) => b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff,
  '.jpeg': (b) =>
    b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff,
};

/**
 * Handler para POST /api/admin/imagenes
 *
 * Se mantiene en REST (no GraphQL) por decisión de diseño del TP:
 * la subida de archivos por GraphQL agrega riesgos que no valen la pena.
 *
 * Validaciones (correcciones de la falla 10 del TP4):
 * - extensión contra lista blanca (.png/.jpg/.jpeg)
 * - firma real del contenido (magic bytes)
 * - tamaño máximo 2 MB
 * - nombre aleatorio con crypto.randomUUID()
 * - escritura forzada dentro de uploads/
 */
export function subirArchivo(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  try {
    const { nombre, contenidoBase64 } = req.body || {};

    if (
      typeof nombre !== 'string' ||
      typeof contenidoBase64 !== 'string' ||
      !nombre ||
      !contenidoBase64
    ) {
      res.status(400).json({ error: 'Falta el archivo.' });
      return;
    }

    const ext = path.extname(nombre).toLowerCase();
    const verificar = FIRMAS[ext];
    if (!verificar) {
      res
        .status(400)
        .json({ error: 'Tipo de archivo no permitido (solo png, jpg, jpeg).' });
      return;
    }

    const buffer = Buffer.from(contenidoBase64, 'base64');
    if (buffer.length === 0 || buffer.length > MAX_BYTES) {
      res
        .status(413)
        .json({ error: 'El archivo está vacío o supera los 2 MB.' });
      return;
    }
    if (!verificar(buffer)) {
      res
        .status(400)
        .json({ error: 'El contenido no coincide con la extensión.' });
      return;
    }

    const nombreSeguro = `${crypto.randomUUID()}${ext}`;
    const carpeta = path.resolve(config.uploadsDir);
    fs.mkdirSync(carpeta, { recursive: true });

    const destino = path.resolve(carpeta, nombreSeguro);
    if (path.dirname(destino) !== carpeta) {
      res.status(400).json({ error: 'Ruta de destino inválida.' });
      return;
    }
    fs.writeFileSync(destino, buffer, { flag: 'wx' });

    res.json({
      mensaje: 'Archivo subido.',
      url: `/uploads/${nombreSeguro}`,
      bytes: buffer.length,
    });
  } catch (err) {
    next(err);
  }
}