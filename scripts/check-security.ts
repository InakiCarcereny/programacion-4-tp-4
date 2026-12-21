/**
 * =============================================================================
 * CHECKLIST DE SEGURIDAD EN CÓDIGO WEB — Cafetería Origen
 * =============================================================================
 *
 * Recorre el código del proyecto y evalúa, punto por punto, los ítems de las
 * planillas de seguridad del apunte "Redes y Seguridad" (OWASP Top 10).
 * Actualizado para la arquitectura GraphQL: los controles apuntan a los
 * resolvers y services en lugar de a las rutas REST eliminadas.
 *
 *   npm run check:security
 *
 * Salida:
 *   ✔ PASA   el control está cubierto
 *   ✘ FALLA  el control se está violando
 *   ○ AVISO  control recomendado (no afecta la aprobación)
 *
 * El código de salida del proceso es 1 si falla algún control crítico.
 * =============================================================================
 */

import fs from 'fs';
import path from 'path';

const RAIZ = path.join(__dirname, '..');

interface Control {
  id: string;
  categoria: string;
  titulo: string;
  detalle: string;
  tipo: 'ausente' | 'presente';
  archivos: string[];
  patron: RegExp;
  excepcion?: RegExp;
  critico: boolean;
}

interface Hallazgo {
  archivo: string;
  linea: number;
  frase: string;
}

interface Resultado {
  ok: boolean;
  resumen: string;
  ejemplos: string[];
}

/* ============================== utilidades ============================== */

function enmascararComentarios(texto: string): string {
  let salida = texto.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' '));
  salida = salida.replace(/(?<![:'"\w\/])\/\/[^\n]*/g, (m) => m.replace(/[^\n]/g, ' '));
  return salida;
}

function listarArchivos(rel: string): string[] {
  const absoluto = path.join(RAIZ, rel);
  if (!fs.existsSync(absoluto)) return [];
  if (fs.statSync(absoluto).isFile()) return [absoluto];

  const salida: string[] = [];
  (function recorrer(dir: string) {
    for (const entrada of fs.readdirSync(dir, { withFileTypes: true })) {
      const completo = path.join(dir, entrada.name);
      if (entrada.isDirectory()) {
        if (entrada.name === 'node_modules') continue;
        recorrer(completo);
      } else if (/\.(ts|js|html|sql|yml|yaml)$/.test(entrada.name)) {
        salida.push(completo);
      }
    }
  })(absoluto);
  return salida;
}

function buscarEnArchivo(rutaAbsoluta: string, patron: RegExp): Hallazgo | null {
  const texto = enmascararComentarios(fs.readFileSync(rutaAbsoluta, 'utf8'));
  const m = patron.exec(texto);
  if (!m) return null;
  const linea = texto.slice(0, m.index).split(/\r?\n/).length;
  return {
    archivo: path.relative(RAIZ, rutaAbsoluta),
    linea,
    frase: m[0].replace(/\s+/g, ' ').trim().slice(0, 90),
  };
}

/* ============================== controles ============================== */

const CONTROLES: Control[] = [
  // -------------------------------------------------------------------------
  // 1. INYECCIÓN SQL
  // -------------------------------------------------------------------------
  {
    id: 'SQLI-01',
    categoria: 'Inyección SQL',
    titulo: 'Ninguna consulta SQL interpola la entrada del usuario',
    detalle:
      'No debe aparecer SQL con ${...} dentro. Usar consultas parametrizadas ($1, $2, ...).',
    tipo: 'ausente',
    archivos: ['src/services', 'src/routes'],
    patron:
      /`[^`]*(?:\bSELECT|\bINSERT|\bUPDATE|\bDELETE|\bFROM|\bWHERE|\bVALUES|\bSET|\bAND|\bOR|\bLIKE|\bORDER BY|\bGROUP BY|\bLIMIT)[^`]*?(?<!\$)\$\{(?![^}]*\.join\()/i,
    critico: true,
  },
  {
    id: 'SQLI-02',
    categoria: 'Inyección SQL',
    titulo: 'La capa de servicios usa consultas parametrizadas',
    detalle: 'Deben existir consultas con marcadores posicionales ($1, $2, ...).',
    tipo: 'presente',
    archivos: ['src/services'],
    patron: /\$\d/,
    critico: true,
  },
  {
    id: 'SQLI-03',
    categoria: 'Inyección SQL',
    titulo: 'La base de datos no acepta conexiones sin contraseña',
    detalle: 'POSTGRES_HOST_AUTH_METHOD: trust no debe aparecer.',
    tipo: 'ausente',
    archivos: ['docker-compose.yml'],
    patron: /POSTGRES_HOST_AUTH_METHOD\s*:\s*trust/i,
    critico: true,
  },
  {
    id: 'SQLI-04',
    categoria: 'Inyección SQL',
    titulo: 'El puerto de la base de datos no está publicado al host',
    detalle: 'La base sólo debe ser accesible desde la red interna de Docker.',
    tipo: 'ausente',
    archivos: ['docker-compose.yml'],
    patron: /["']?\d{2,5}:5432["']?/,
    critico: true,
  },
  {
    id: 'SQLI-05',
    categoria: 'Inyección SQL',
    titulo: 'La aplicación no se conecta con el superusuario',
    detalle: 'DB_USER no debe ser "postgres".',
    tipo: 'ausente',
    archivos: ['docker-compose.yml', 'src/config.ts'],
    patron: /DB_USER\s*[:=]\s*["']?postgres\b/i,
    critico: true,
  },

  // -------------------------------------------------------------------------
  // 2. CROSS-SITE SCRIPTING (XSS)
  // -------------------------------------------------------------------------
  {
    id: 'XSS-01',
    categoria: 'XSS',
    titulo: 'El cliente no inyecta datos con innerHTML',
    detalle: 'Usar textContent / document.createElement.',
    tipo: 'ausente',
    archivos: ['src/public/js'],
    patron: /\binnerHTML\b/,
    excepcion: /DOMPurify/i,
    critico: true,
  },
  {
    id: 'XSS-02',
    categoria: 'XSS',
    titulo: 'Los mensajes de error del servidor no reflejan la entrada',
    detalle: 'Un mensaje de error que incluye lo que mandó el cliente es vector de XSS.',
    tipo: 'ausente',
    archivos: ['src/graphql/resolvers', 'src/middleware'],
    patron: /error\s*:\s*`[^`]*\$\{/,
    critico: true,
  },
  {
    id: 'XSS-03',
    categoria: 'XSS',
    titulo: 'Hay una Content Security Policy configurada',
    detalle: 'helmet con contentSecurityPolicy.',
    tipo: 'presente',
    archivos: ['src/app.ts'],
    patron: /contentSecurityPolicy/i,
    critico: true,
  },
  {
    id: 'XSS-04',
    categoria: 'XSS',
    titulo: 'El contenido enviado por el usuario se acota en el servidor',
    detalle: 'El texto de las reseñas debe tener límite de longitud.',
    tipo: 'presente',
    archivos: ['src/graphql/resolvers/review.ts', 'src/graphql/validation/review-validation.ts', 'src/services/comentarios.service.ts'],
    patron: /longitud|maxlength|\.length|trim\s*\(|sanitiz|escap|max\s*\(/i,
    critico: false,
  },

  // -------------------------------------------------------------------------
  // 3. CSRF
  // -------------------------------------------------------------------------
  {
    id: 'CSRF-01',
    categoria: 'CSRF',
    titulo: 'Existe un token anti-CSRF',
    detalle: 'Apollo Server con csrfPrevention activo.',
    tipo: 'presente',
    archivos: ['src'],
    patron: /csrf/i,
    critico: true,
  },
  {
    id: 'CSRF-02',
    categoria: 'CSRF',
    titulo: 'La cookie de sesión usa SameSite',
    detalle: 'sameSite: "lax" en la cookie de sesión.',
    tipo: 'presente',
    archivos: ['src/middleware/sesion.ts', 'src/app.ts'],
    patron: /sameSite/i,
    critico: true,
  },
  {
    id: 'CSRF-03',
    categoria: 'CSRF',
    titulo: 'Se verifica el origen de las peticiones que cambian estado',
    detalle: 'Comprobar Origin o Referer en operaciones que cambian estado.',
    tipo: 'presente',
    archivos: ['src'],
    patron: /['"]origin['"]|headers\.origin|referer|csrfPrevention/i,
    critico: false,
  },
  {
    id: 'CSRF-04',
    categoria: 'CSRF',
    titulo: 'Las operaciones que cambian estado no se hacen con GET',
    detalle: 'En GraphQL: mutations (no queries) cambian estado. En REST: POST/PUT/PATCH/DELETE.',
    tipo: 'presente',
    archivos: ['src/app.ts', 'src/routes/admin.routes.ts'],
    patron: /app\.post\s*\(|mutation\s*[\s\S]*?\{/i,
    critico: true,
  },

  // -------------------------------------------------------------------------
  // 4. VALIDACIÓN DE ENTRADA
  // -------------------------------------------------------------------------
  {
    id: 'VAL-01',
    categoria: 'Validación de entrada',
    titulo: 'Los ids se validan como enteros positivos',
    detalle: 'Convertir y validar los ids (Number.isInteger, z.coerce.number) antes de usarlos.',
    tipo: 'presente',
    archivos: ['src/graphql'],
    patron: /Number\.isInteger|parseInt|z\.coerce\.number|enteroEntre|idPositivo/,
    critico: true,
  },
  {
    id: 'VAL-02',
    categoria: 'Validación de entrada',
    titulo: 'Se validan tipo, longitud y rango de las entradas',
    detalle: 'Zod valida las entradas en los resolvers de mutación.',
    tipo: 'presente',
    archivos: ['src/graphql'],
    patron: /validar|validac|sanitiz/i,
    critico: true,
  },
  {
    id: 'VAL-03',
    categoria: 'Validación de entrada',
    titulo: 'Se usan listas blancas de valores permitidos',
    detalle: 'Definir exactamente qué valores se aceptan.',
    tipo: 'presente',
    archivos: ['src/graphql', 'src/services'],
    patron: /whitelist|lista blanca|permitidos|valoresValidos|ALLOWED|ENUM|FIRMAS|HOSTS/i,
    critico: true,
  },
  {
    id: 'VAL-04',
    categoria: 'Validación de entrada',
    titulo: 'La carga de archivos valida la extensión',
    detalle: 'Validar extensión contra lista blanca y comprobar el tipo real.',
    tipo: 'presente',
    archivos: ['src/routes/admin.routes.ts'],
    patron: /extname|mime|extension|extensiones|FIRMAS/i,
    critico: true,
  },
  {
    id: 'VAL-05',
    categoria: 'Validación de entrada',
    titulo: 'La carga de archivos limita el tamaño',
    detalle: 'Verificar el tamaño del archivo antes de escribirlo.',
    tipo: 'presente',
    archivos: ['src/routes/admin.routes.ts'],
    patron: /statSync|\.size\s*[<>=]|\.length\s*[<>]|MAX_BYTES|MAX_SIZE|TAMANO_MAX/i,
    critico: true,
  },
  {
    id: 'VAL-06',
    categoria: 'Validación de entrada',
    titulo: 'No se filtran stack traces al cliente',
    detalle: 'formatError enmascara los errores internos.',
    tipo: 'ausente',
    archivos: ['src/middleware/errores.ts', 'src/graphql/security.ts', 'src/app.ts'],
    patron: /stack\s*:\s*(err|error)\.stack/,
    critico: true,
  },

  // -------------------------------------------------------------------------
  // 5. AUTENTICACIÓN Y GESTIÓN DE SESIONES
  // -------------------------------------------------------------------------
  {
    id: 'AUTH-01',
    categoria: 'Autenticación y sesiones',
    titulo: 'Las contraseñas se hashean con bcrypt y salt',
    detalle: 'bcryptjs para hashear y comparar.',
    tipo: 'presente',
    archivos: ['src'],
    patron: /from\s+['"]bcryptjs['"]|bcrypt\./,
    critico: true,
  },
  {
    id: 'AUTH-02',
    categoria: 'Autenticación y sesiones',
    titulo: 'La carga inicial de usuarios hashea las contraseñas',
    detalle: 'bcrypt.hash en inicializar.',
    tipo: 'presente',
    archivos: ['src/inicializar.ts'],
    patron: /bcrypt\.hash|hashSync/i,
    critico: true,
  },
  {
    id: 'AUTH-03',
    categoria: 'Autenticación y sesiones',
    titulo: 'El login compara la contraseña con bcrypt',
    detalle: 'bcrypt.compare.',
    tipo: 'presente',
    archivos: ['src/services/usuarios.service.ts'],
    patron: /compare\s*\(/,
    critico: true,
  },
  {
    id: 'AUTH-04',
    categoria: 'Autenticación y sesiones',
    titulo: 'Hay protección contra fuerza bruta',
    detalle: 'Rate limiting por intento de login (middleware limite-login + aliasLimitRule).',
    tipo: 'presente',
    archivos: ['src'],
    patron: /rateLimit|rate_limit|limite-login|intentosAgotados|registrarFallo/i,
    critico: true,
  },
  {
    id: 'AUTH-05',
    categoria: 'Autenticación y sesiones',
    titulo: 'La cookie de sesión es HttpOnly',
    detalle: 'httpOnly: true en res.cookie.',
    tipo: 'presente',
    archivos: ['src/middleware/sesion.ts'],
    patron: /httpOnly/i,
    critico: true,
  },
  {
    id: 'AUTH-06',
    categoria: 'Autenticación y sesiones',
    titulo: 'La cookie de sesión es Secure y SameSite',
    detalle: 'secure y sameSite en la cookie.',
    tipo: 'presente',
    archivos: ['src/middleware/sesion.ts'],
    patron: /secure\s*:/i,
    critico: true,
  },
  {
    id: 'AUTH-07',
    categoria: 'Autenticación y sesiones',
    titulo: 'El identificador de sesión no es un contador',
    detalle: 'Usar crypto.randomUUID().',
    tipo: 'ausente',
    archivos: ['src/middleware/sesion.ts'],
    patron: /sesion_\$\{|contadorSesiones|session_\$\{/,
    critico: true,
  },
  {
    id: 'AUTH-08',
    categoria: 'Autenticación y sesiones',
    titulo: 'El identificador de sesión es aleatorio',
    detalle: 'crypto.randomUUID() o crypto.randomBytes().',
    tipo: 'presente',
    archivos: ['src/middleware/sesion.ts'],
    patron: /randomUUID|randomBytes/i,
    critico: true,
  },
  {
    id: 'AUTH-09',
    categoria: 'Autenticación y sesiones',
    titulo: 'Las sesiones tienen fecha de vencimiento',
    detalle: 'No dejar expiración en null.',
    tipo: 'ausente',
    archivos: ['src/middleware/sesion.ts'],
    patron: /expiraEn\s*[:=]\s*null/i,
    critico: true,
  },
  {
    id: 'AUTH-10',
    categoria: 'Autenticación y sesiones',
    titulo: 'La expiración de la sesión está calculada',
    detalle: 'Date.now() + TTL y rechazar sesiones vencidas.',
    tipo: 'presente',
    archivos: ['src/middleware/sesion.ts'],
    patron: /Date\.now\(\)\s*\+|TTL|TIEMPO_SESION|MAX_VIDA|maxAge/i,
    critico: true,
  },
  {
    id: 'AUTH-11',
    categoria: 'Autenticación y sesiones',
    titulo: 'El logout invalida la sesión en el servidor',
    detalle: 'destruirSesion borra la sesión del almacén del servidor.',
    tipo: 'presente',
    archivos: ['src/graphql/resolvers/auth.ts'],
    patron: /destruirSesion\s*\(|sesiones\.delete\s*\(/,
    critico: true,
  },
  {
    id: 'AUTH-12',
    categoria: 'Autenticación y sesiones',
    titulo: 'Los mensajes de login son genéricos',
    detalle: 'No distinguir "usuario inexistente" de "contraseña incorrecta".',
    tipo: 'ausente',
    archivos: ['src/graphql/resolvers/auth.ts'],
    patron: /no existe en el sistema|La contraseña es incorrecta|contraseña incorrecta/i,
    critico: true,
  },
  {
    id: 'AUTH-13',
    categoria: 'Autenticación y sesiones',
    titulo: 'No hay credenciales triviales de fábrica',
    detalle: 'Sin admin/admin hardcodeado en el código.',
    tipo: 'ausente',
    archivos: ['src/inicializar.ts', 'src/config.ts'],
    patron: /password\s*:\s*['"](admin|cliente|barista|mozo|password|123456)['"]/i,
    critico: false,
  },
  {
    id: 'AUTH-14',
    categoria: 'Autenticación y sesiones',
    titulo: 'Las operaciones de administración exigen el rol admin',
    detalle: 'requireRole("admin") en los resolvers de administración.',
    tipo: 'presente',
    archivos: ['src/graphql/resolvers', 'src/app.ts'],
    patron: /requireRole\s*\(|requiereRol\s*\(/,
    critico: true,
  },
  {
    id: 'AUTH-15',
    categoria: 'Autenticación y sesiones',
    titulo: 'El rol de un usuario no se acepta sin verificar',
    detalle: 'El cambio de rol comprueba quién lo pide (changeUserRole en el resolver).',
    tipo: 'presente',
    archivos: ['src/graphql/resolvers/user.ts'],
    patron: /requireRole|cambiarRol|changeUserRole/i,
    critico: false,
  },

  // -------------------------------------------------------------------------
  // 6. INYECCIÓN DE COMANDOS
  // -------------------------------------------------------------------------
  {
    id: 'CMD-01',
    categoria: 'Inyección de comandos',
    titulo: 'No se ejecutan comandos con la entrada del usuario',
    detalle: 'No usar exec() con datos del usuario.',
    tipo: 'ausente',
    archivos: ['src'],
    patron: /\bexec\s*\(|shell\s*:\s*true/,
    critico: true,
  },
  {
    id: 'CMD-02',
    categoria: 'Inyección de comandos',
    titulo: 'El comando se ejecuta sin shell y con argumentos separados',
    detalle: 'spawn("ping", args, { shell: false }).',
    tipo: 'presente',
    archivos: ['src/services/conexion.service.ts'],
    patron: /spawn\s*\(|execFile\s*\(/,
    critico: true,
  },
  {
    id: 'CMD-03',
    categoria: 'Inyección de comandos',
    titulo: 'El host se valida contra una lista blanca',
    detalle: 'Sólo se permite consultar servidores de la lista blanca.',
    tipo: 'presente',
    archivos: ['src/services/conexion.service.ts'],
    patron: /whitelist|lista blanca|permitidos|HOSTS|estaPermitido|validos/i,
    critico: true,
  },

  // -------------------------------------------------------------------------
  // 7. AJUSTES DE CONFIGURACIÓN Y EXPOSICIÓN DE INFORMACIÓN
  // -------------------------------------------------------------------------
  {
    id: 'CFG-01',
    categoria: 'Configuración',
    titulo: 'Se usan cabeceras de seguridad (helmet)',
    detalle: 'helmet con contentSecurityPolicy.',
    tipo: 'presente',
    archivos: ['src/app.ts'],
    patron: /helmet/i,
    critico: true,
  },
  {
    id: 'CFG-02',
    categoria: 'Configuración',
    titulo: 'No hay secretos escritos en el código',
    detalle: 'Los secretos vienen de process.env.',
    tipo: 'ausente',
    archivos: ['src/config.ts'],
    patron: /sessionSecret\s*:\s*['"]|\|\|\s*['"](postgres|origen123)['"]/,
    critico: true,
  },
  {
    id: 'CFG-03',
    categoria: 'Configuración',
    titulo: 'No existe ningún endpoint de diagnóstico',
    detalle: 'El endpoint /api/_diagnostico fue eliminado (falla 21 del TP4).',
    tipo: 'ausente',
    archivos: ['src'],
    patron: /_diagnostico|diagnostico\.routes|debug\.routes/i,
    critico: true,
  },
  {
    id: 'CFG-04',
    categoria: 'Configuración',
    titulo: 'No se devuelve process.env completo al cliente',
    detalle: 'Ninguna respuesta incluye variables de entorno.',
    tipo: 'ausente',
    archivos: ['src/app.ts', 'src/graphql/resolvers'],
    patron: /process\.env\s*\)/,
    critico: true,
  },
  {
    id: 'CFG-05',
    categoria: 'Configuración',
    titulo: 'El contenedor no corre como root',
    detalle: 'USER node en el Dockerfile.',
    tipo: 'presente',
    archivos: ['Dockerfile'],
    patron: /^\s*USER\s+\w+/m,
    critico: false,
  },
];

/* ============================== evaluación ============================== */

function evaluar(control: Control): Resultado {
  const archivos = control.archivos.flatMap(listarArchivos);
  const hallazgos: Hallazgo[] = [];

  if (archivos.length === 0) {
    return {
      ok: false,
      resumen: `no se encontró ${control.archivos.join(', ')} para revisar`,
      ejemplos: [],
    };
  }

  for (const absoluto of archivos) {
    if (control.excepcion) {
      const textoCompleto = fs.readFileSync(absoluto, 'utf8');
      if (control.excepcion.test(textoCompleto)) continue;
    }
    const hallazgo = buscarEnArchivo(absoluto, control.patron);
    if (hallazgo) hallazgos.push(hallazgo);
  }

  if (control.tipo === 'ausente') {
    return {
      ok: hallazgos.length === 0,
      resumen: hallazgos.length
        ? 'se encontró en ' + hallazgos.map((h) => `${h.archivo}:${h.linea}`).join(', ')
        : '',
      ejemplos: hallazgos.slice(0, 3).map((h) => `${h.archivo}:${h.linea}  ${h.frase}`),
    };
  }

  return {
    ok: hallazgos.length > 0,
    resumen: hallazgos.length
      ? 'implementado en ' + hallazgos.map((h) => `${h.archivo}:${h.linea}`).join(', ')
      : 'no se encontró la implementación',
    ejemplos: [],
  };
}

/* ============================== salida ============================== */

function color(texto: string, codigo: string): string {
  return process.stdout.isTTY ? `\x1b[${codigo}m${texto}\x1b[0m` : texto;
}

function imprimir(): void {
  console.log('');
  console.log(color('  CHECKLIST DE SEGURIDAD — CAFETERÍA ORIGEN', '1;33'));
  console.log(color('  ────────────────────────────────────────────────────────────', '33'));
  console.log('');

  const categorias: string[] = [];
  for (const control of CONTROLES) {
    if (!categorias.includes(control.categoria)) categorias.push(control.categoria);
  }

  let criticosFallados = 0;
  let criticosTotales = 0;
  let avisos = 0;

  for (const categoria of categorias) {
    console.log(color(`  ${categoria.toUpperCase()}`, '1'));

    for (const control of CONTROLES.filter((c) => c.categoria === categoria)) {
      const r = evaluar(control);
      const icono = r.ok ? color('✔', '32') : control.critico ? color('✘', '31') : color('○', '33');

      if (control.critico) {
        criticosTotales += 1;
        if (!r.ok) criticosFallados += 1;
      } else if (!r.ok) {
        avisos += 1;
      }

      console.log(`    ${icono} ${control.id.padEnd(9)} ${control.titulo}`);

      if (!r.ok) {
        console.log(color(`               → ${r.resumen || control.detalle}`, '90'));
        r.ejemplos.forEach((e) => console.log(color(`                 ${e}`, '90')));
        console.log(color(`               Qué hacer: ${control.detalle}`, '90'));
      }
    }
    console.log('');
  }

  const aprobados = criticosTotales - criticosFallados;
  console.log(color('  ────────────────────────────────────────────────────────────', '33'));

  if (criticosFallados === 0) {
    console.log(color(`  ✔ Todos los controles críticos están cubiertos (${aprobados}/${criticosTotales}).`, '32'));
  } else {
    console.log(
      color(`  ✘ Faltan ${criticosFallados} control(es) crítico(s): ${aprobados}/${criticosTotales}.`, '31')
    );
  }
  if (avisos > 0) {
    console.log(color(`  ○ ${avisos} control(es) recomendado(s) pendientes.`, '33'));
  }
  console.log('');
  console.log(color('  Recordá: este script sólo analiza el código. No explotás nada,', '90'));
  console.log(color('  observás los síntomas desde la interfaz y recién ahí corregís.', '90'));
  console.log('');

  if (criticosFallados > 0) process.exitCode = 1;
}

imprimir();