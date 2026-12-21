import { deflateSync } from 'node:zlib';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const tamaño = 1024;
const datos = Buffer.alloc((tamaño * 3 + 1) * tamaño);
const fondo = [41, 35, 28];
const naranja = [240, 158, 99];
const crema = [247, 227, 199];
function color(x, y) {
  const dx = x - 512, dy = y - 512;
  const radio = Math.hypot(dx, dy);
  if (radio > 328 || radio < 18) return fondo;
  if (radio > 297) return naranja;
  const angulo = (Math.atan2(dy, dx) + Math.PI * 2) % (Math.PI * 2);
  if (Math.abs(dx) < 9 || Math.abs(dy) < 9 && dx > 0) return fondo;
  return angulo > Math.PI * 1.5 ? crema : naranja;
}
for (let y = 0; y < tamaño; y++) {
  const fila = y * (tamaño * 3 + 1);
  for (let x = 0; x < tamaño; x++) {
    const muestras = [color(x + .25, y + .25), color(x + .75, y + .25),
      color(x + .25, y + .75), color(x + .75, y + .75)];
    for (let c = 0; c < 3; c++) {
      datos[fila + 1 + x * 3 + c] = Math.round(muestras.reduce((s, v) => s + v[c], 0) / 4);
    }
  }
}
function crc32(bytes) {
  let crc = 0xffffffff;
  for (const b of bytes) {
    crc ^= b;
    for (let i = 0; i < 8; i++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
  }
  return (crc ^ 0xffffffff) >>> 0;
}
function bloque(tipo, contenido) {
  const nombre = Buffer.from(tipo);
  const salida = Buffer.alloc(contenido.length + 12);
  salida.writeUInt32BE(contenido.length, 0);
  nombre.copy(salida, 4);
  contenido.copy(salida, 8);
  salida.writeUInt32BE(crc32(Buffer.concat([nombre, contenido])), contenido.length + 8);
  return salida;
}
const cabecera = Buffer.alloc(13);
cabecera.writeUInt32BE(tamaño, 0);
cabecera.writeUInt32BE(tamaño, 4);
cabecera[8] = 8;
cabecera[9] = 2;
writeFileSync(fileURLToPath(new URL('../ios-widgets/App/Assets.xcassets/AppIcon.appiconset/AppIcon.png', import.meta.url)),
  Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]), bloque('IHDR', cabecera),
    bloque('IDAT', deflateSync(datos)), bloque('IEND', Buffer.alloc(0))]));
