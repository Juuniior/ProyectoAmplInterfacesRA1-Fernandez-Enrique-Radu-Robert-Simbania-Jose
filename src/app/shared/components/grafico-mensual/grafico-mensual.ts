import { Component, Input } from '@angular/core';
import { FilaMes } from '../../../core/utils/calculos-informe';
import { formatearEuros } from '../../../core/utils/formato';

/** Posición y tamaño de una barra. */
interface BarraDibujo {
  x: number;
  y: number;
  ancho: number;
  alto: number;
}

/** Datos para dibujar un mes. */
interface GrupoDibujo {
  fila: FilaMes;
  x: number;
  centro: number;
  ingreso: BarraDibujo;
  gasto: BarraDibujo;
}

/** Medidas del gráfico. */
const ANCHO = 640;
const ALTO = 260;
const MARGEN = { arriba: 16, derecha: 8, abajo: 30, izquierda: 64 };
const ALTO_UTIL = ALTO - MARGEN.arriba - MARGEN.abajo;
const ANCHO_UTIL = ANCHO - MARGEN.izquierda - MARGEN.derecha;

/**
 * Gráfico de barras con los ingresos y gastos de cada mes.
 */
@Component({
  selector: 'app-grafico-mensual',
  standalone: true,
  templateUrl: './grafico-mensual.html',
  styleUrl: './grafico-mensual.css',
})
export class GraficoMensual {
  /** Meses que se muestran en el gráfico. */
  @Input() meses: FilaMes[] = [];

  readonly ancho = ANCHO;
  readonly alto = ALTO;
  readonly margen = MARGEN;
  readonly base = MARGEN.arriba + ALTO_UTIL;

  /** Distancia entre las líneas del eje (100, 250, 500...). */
  get paso(): number {
    const maximo = Math.max(0, ...this.meses.flatMap((m) => [m.ingresos, m.gastos]));
    if (maximo === 0) {
      return 100;
    }
    const bruto = maximo / 4;
    const potencia = 10 ** Math.floor(Math.log10(bruto));
    const factor = [1, 2, 2.5, 5, 10].find((f) => f * potencia >= bruto) ?? 10;
    return factor * potencia;
  }

  /** Valor más alto del eje. */
  get techo(): number {
    const maximo = Math.max(0, ...this.meses.flatMap((m) => [m.ingresos, m.gastos]));
    return Math.max(this.paso, Math.ceil(maximo / this.paso) * this.paso);
  }

  /** Líneas horizontales del fondo. */
  get marcas(): { y: number; texto: string }[] {
    const marcas = [];
    for (let valor = 0; valor <= this.techo + 0.001; valor += this.paso) {
      marcas.push({ y: this.yDe(valor), texto: this.eurosCortos(valor) });
    }
    return marcas;
  }

  /** Posición de las barras de cada mes. */
  get grupos(): GrupoDibujo[] {
    const n = this.meses.length || 1;
    const anchoGrupo = ANCHO_UTIL / n;
    const anchoBarra = Math.min(28, anchoGrupo * 0.32);
    return this.meses.map((fila, i) => {
      const x = MARGEN.izquierda + i * anchoGrupo;
      const centro = x + anchoGrupo / 2;
      return {
        fila,
        x,
        centro,
        ingreso: this.barra(centro - 1 - anchoBarra, anchoBarra, fila.ingresos),
        gasto: this.barra(centro + 1, anchoBarra, fila.gastos),
      };
    });
  }

  get anchoGrupo(): number {
    return ANCHO_UTIL / (this.meses.length || 1);
  }

  /** Texto alternativo del gráfico. */
  get descripcion(): string {
    if (this.meses.length === 0) {
      return 'Sin datos';
    }
    const primero = this.meses[0].etiqueta;
    const ultimo = this.meses[this.meses.length - 1].etiqueta;
    return `Ingresos y gastos por mes, de ${primero} a ${ultimo}. El detalle está en la tabla siguiente.`;
  }

  euros(importe: number): string {
    return formatearEuros(importe);
  }

  private yDe(valor: number): number {
    return MARGEN.arriba + ALTO_UTIL - (valor / this.techo) * ALTO_UTIL;
  }

  /** Calcula el tamaño de una barra según su importe. */
  private barra(x: number, ancho: number, valor: number): BarraDibujo {
    const alto = (valor / this.techo) * ALTO_UTIL;
    return { x, y: this.base - alto, ancho, alto };
  }

  /** Texto que aparece al pasar el ratón por un mes. */
  textoMes(fila: FilaMes): string {
    const lineas = [
      fila.etiqueta,
      `Ingresos: ${this.euros(fila.ingresos)}`,
      `Gastos: ${this.euros(fila.gastos)}`,
      `Saldo: ${this.euros(fila.ingresos - fila.gastos)}`,
    ];
    return lineas.join('\n');
  }

  /** Formato corto para el eje, por ejemplo 1,5 mil €. */
  private eurosCortos(valor: number): string {
    if (valor >= 1000) {
      const miles = (valor / 1000).toLocaleString('es-ES', { maximumFractionDigits: 1 });
      return `${miles} mil €`;
    }
    return `${valor.toLocaleString('es-ES')} €`;
  }
}
