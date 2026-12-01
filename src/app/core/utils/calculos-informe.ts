import { EstadoVisible, Factura } from '../interfaces/factura.interface';
import { Movimiento } from '../interfaces/movimiento.interface';
import { estadoVisible, redondear, totalFactura } from './calculos-factura';

/** Periodo que puede filtrar el informe. */
export type Periodo = 'todo' | 'mes' | 'anio';

/** Una categoría con lo que suma y su peso sobre el total de su tipo (0-100). */
export interface FilaCategoria {
  categoria: string;
  importe: number;
  porcentaje: number;
}

/** Facturas agrupadas por estado visible. */
export interface ResumenEstado {
  estado: EstadoVisible;
  cantidad: number;
  importe: number;
}

/** Deja solo los movimientos del periodo. `hoy` en formato AAAA-MM-DD. */
export function filtrarPorPeriodo(
  movimientos: Movimiento[],
  periodo: Periodo,
  hoy: string,
): Movimiento[] {
  if (periodo === 'mes') {
    return movimientos.filter((m) => m.fecha.startsWith(hoy.slice(0, 7)));
  }
  if (periodo === 'anio') {
    return movimientos.filter((m) => m.fecha.startsWith(hoy.slice(0, 4)));
  }
  return movimientos;
}

/** Suma los importes de los movimientos de un tipo. */
export function sumarPorTipo(movimientos: Movimiento[], tipo: Movimiento['tipo']): number {
  return redondear(
    movimientos.filter((m) => m.tipo === tipo).reduce((total, m) => total + m.importe, 0),
  );
}

/**
 * Agrupa por categoría los movimientos de un tipo, de mayor a menor importe.
 * El porcentaje de cada fila es su parte del total de ese tipo.
 */
export function agruparPorCategoria(
  movimientos: Movimiento[],
  tipo: Movimiento['tipo'],
): FilaCategoria[] {
  const sumas = new Map<string, number>();
  for (const m of movimientos.filter((x) => x.tipo === tipo)) {
    sumas.set(m.categoria, (sumas.get(m.categoria) ?? 0) + m.importe);
  }
  const total = [...sumas.values()].reduce((a, b) => a + b, 0);
  return [...sumas.entries()]
    .map(([categoria, importe]) => ({
      categoria,
      importe: redondear(importe),
      porcentaje: total > 0 ? (importe / total) * 100 : 0,
    }))
    .sort((a, b) => b.importe - a.importe || a.categoria.localeCompare(b.categoria, 'es'));
}

/** Cuenta y suma el total (con IVA e IRPF) de las facturas según su estado visible. */
export function resumirFacturas(facturas: Factura[], hoy: string): ResumenEstado[] {
  const estados: EstadoVisible[] = ['Pendiente', 'Vencida', 'Pagada'];
  return estados.map((estado) => {
    const delEstado = facturas.filter((f) => estadoVisible(f, hoy) === estado);
    return {
      estado,
      cantidad: delEstado.length,
      importe: redondear(delEstado.reduce((total, f) => total + totalFactura(f), 0)),
    };
  });
}

/** Ingresos y gastos de un mes. */
export interface FilaMes {
  mes: string;
  etiqueta: string;
  ingresos: number;
  gastos: number;
}

const NOMBRES_MES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

/** Convierte 2026-11 en nov 26. */
export function etiquetaMes(mes: string): string {
  const [anio, numero] = mes.split('-');
  return `${NOMBRES_MES[Number(numero) - 1]} ${anio.slice(2)}`;
}

/** Suma los ingresos y gastos de los últimos meses. */
export function agruparPorMes(movimientos: Movimiento[], hoy: string, meses = 6): FilaMes[] {
  let anio = Number(hoy.slice(0, 4));
  let numero = Number(hoy.slice(5, 7));
  const claves: string[] = [];
  for (let i = 0; i < meses; i++) {
    claves.unshift(`${anio}-${String(numero).padStart(2, '0')}`);
    numero--;
    if (numero === 0) {
      numero = 12;
      anio--;
    }
  }
  return claves.map((mes) => {
    const delMes = movimientos.filter((m) => m.fecha.startsWith(mes));
    return {
      mes,
      etiqueta: etiquetaMes(mes),
      ingresos: sumarPorTipo(delMes, 'Ingreso'),
      gastos: sumarPorTipo(delMes, 'Gasto'),
    };
  });
}

/** Colores de las categorías en el gráfico circular. */
export const COLORES_CATEGORIA = [
  '#257de0',
  '#f47230',
  '#00b894',
  '#f2a600',
  '#ee7fac',
  '#008a17',
  '#6a4ce2',
];
export const COLOR_RESTO = '#9e9e9e';

/** Asigna un color a cada categoría. A partir de la octava se usa gris. */
export function asignarColores(categorias: string[]): Map<string, string> {
  const colores = new Map<string, string>();
  categorias.forEach((categoria, i) => {
    colores.set(categoria, COLORES_CATEGORIA[i] ?? COLOR_RESTO);
  });
  return colores;
}

/** Pone el valor entre comillas si contiene ; o comillas. */
function celdaCsv(valor: string): string {
  return /[";\r\n]/.test(valor) ? `"${valor.replace(/"/g, '""')}"` : valor;
}

/** Genera el texto del CSV con los movimientos. */
export function generarCsv(movimientos: Movimiento[]): string {
  const cabecera = ['Fecha', 'Tipo', 'Categoría', 'Concepto', 'Importe (€)'].join(';');
  const filas = [...movimientos]
    .sort((a, b) => b.fecha.localeCompare(a.fecha))
    .map((m) => {
      const [anio, mes, dia] = m.fecha.split('-');
      const importe = (m.tipo === 'Gasto' ? -m.importe : m.importe).toFixed(2).replace('.', ',');
      return [`${dia}/${mes}/${anio}`, m.tipo, m.categoria, m.concepto, importe]
        .map(celdaCsv)
        .join(';');
    });
  return [cabecera, ...filas].join('\r\n') + '\r\n';
}
