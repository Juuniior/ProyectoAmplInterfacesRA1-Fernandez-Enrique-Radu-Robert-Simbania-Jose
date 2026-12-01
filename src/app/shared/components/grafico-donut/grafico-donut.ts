import { Component, EventEmitter, Input, Output } from '@angular/core';
import { formatearEuros } from '../../../core/utils/formato';

/** Una porción del gráfico circular. */
export interface SegmentoDonut {
  etiqueta: string;
  importe: number;
  color: string;
}

/** Datos para dibujar una porción. */
interface ArcoDibujo extends SegmentoDonut {
  porcentaje: number;
  trazo: string;
  desfase: number;
}

const RADIO = 70;
const CIRCUNFERENCIA = 2 * Math.PI * RADIO;
/** Separación entre porciones. */
const HUECO = 2;

/**
 * Gráfico circular con leyenda. Al pulsar una porción avisa con su nombre.
 */
@Component({
  selector: 'app-grafico-donut',
  standalone: true,
  templateUrl: './grafico-donut.html',
  styleUrl: './grafico-donut.css',
})
export class GraficoDonut {
  /** Porciones del gráfico. */
  @Input() segmentos: SegmentoDonut[] = [];
  /** Texto que aparece debajo del total. */
  @Input() textoCentral = 'Total';
  /** Porción seleccionada. */
  @Input() activa: string | null = null;

  /** Avisa de la porción que se ha pulsado. */
  @Output() seleccionada = new EventEmitter<string>();

  readonly radio = RADIO;

  /** Suma de todas las porciones. */
  get total(): number {
    return this.segmentos.reduce((suma, s) => suma + Math.max(0, s.importe), 0);
  }

  /** Calcula dónde empieza y cuánto ocupa cada porción. */
  get arcos(): ArcoDibujo[] {
    const total = this.total;
    if (total <= 0) {
      return [];
    }
    const hueco = this.segmentos.filter((s) => s.importe > 0).length > 1 ? HUECO : 0;
    let inicio = 0;
    return this.segmentos
      .filter((s) => s.importe > 0)
      .map((s) => {
        const largo = (s.importe / total) * CIRCUNFERENCIA;
        const visible = Math.max(0.5, largo - hueco);
        const arco = {
          ...s,
          porcentaje: (s.importe / total) * 100,
          trazo: `${visible} ${CIRCUNFERENCIA - visible}`,
          desfase: -inicio,
        };
        inicio += largo;
        return arco;
      });
  }

  get totalTexto(): string {
    return formatearEuros(this.total);
  }

  /** Texto alternativo del gráfico. */
  get descripcion(): string {
    if (this.arcos.length === 0) {
      return 'Sin datos';
    }
    const partes = this.arcos.map((a) => `${a.etiqueta} ${this.porcentajeTexto(a.porcentaje)}`);
    return `Reparto: ${partes.join(', ')}.`;
  }

  porcentajeTexto(porcentaje: number): string {
    return `${porcentaje.toLocaleString('es-ES', { maximumFractionDigits: 1 })} %`;
  }

  euros(importe: number): string {
    return formatearEuros(importe);
  }
}
