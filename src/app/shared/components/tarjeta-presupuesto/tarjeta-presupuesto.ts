
import { Component, Input } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { Presupuesto } from '../../../core/interfaces/presupuesto.interface';
import { formatearEuros } from '../../../core/utils/formato';

/**
 * Componente presentacional que muestra el estado de un presupuesto.
 *
 * Recibe el presupuesto y el gasto calculado por el servicio.
 * No modifica datos ni contiene lógica de almacenamiento.
 */
@Component({
  selector: 'app-tarjeta-presupuesto',
  standalone: true,
  imports: [DecimalPipe],
  templateUrl: './tarjeta-presupuesto.html',
  styleUrl: './tarjeta-presupuesto.css'
})
export class TarjetaPresupuesto {

  /** Presupuesto que se va a representar. */
  @Input() presupuesto!: Presupuesto;

  /** Importe gastado en la categoría durante el mes correspondiente. */
  @Input() gastado = 0;

  /** Porcentaje del presupuesto utilizado, limitado al 100 %. */
  get porcentaje(): number {
    if (this.presupuesto.limite <= 0) {
      return 0;
    }

    return Math.min(
      100,
      Math.max(0, (this.gastado / this.presupuesto.limite) * 100)
    );
  }

  /** Dinero que queda disponible. Puede ser negativo. */
  get disponible(): number {
    return this.presupuesto.limite - this.gastado;
  }

  /** Indica si se ha superado el límite. */
  get superado(): boolean {
    return this.gastado > this.presupuesto.limite;
  }

  /** Indica si se ha alcanzado al menos el 80 % del presupuesto. */
  get cercaDelLimite(): boolean {
    return this.porcentaje >= 80 && !this.superado;
  }

  /** Texto que describe el estado del presupuesto. */
  get estado(): string {
    if (this.superado) {
      return 'Presupuesto superado';
    }

    if (this.cercaDelLimite) {
      return 'Cerca del límite';
    }

    return 'Dentro del presupuesto';
  }

  /** Formatea un importe en euros. */
  formatear(importe: number): string {
    return formatearEuros(importe);
  }
}
