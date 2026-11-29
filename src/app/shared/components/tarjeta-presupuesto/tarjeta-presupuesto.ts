
import { Component, EventEmitter, Input, Output } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { Presupuesto } from '../../../core/interfaces/presupuesto.interface';
import { formatearEuros } from '../../../core/utils/formato';

/**
 * Componente presentacional que muestra el estado de un presupuesto.
 *
 * Recibe información mediante @Input y comunica las acciones
 * de editar y eliminar mediante @Output.
 */
@Component({
  selector: 'app-tarjeta-presupuesto',
  standalone: true,
  imports: [DecimalPipe],
  templateUrl: './tarjeta-presupuesto.html',
  styleUrl: './tarjeta-presupuesto.css'
})
export class TarjetaPresupuesto {

  @Input() presupuesto!: Presupuesto;

  @Input() gastado = 0;

  /** Avisa al componente padre de que se quiere editar. */
  @Output() editar = new EventEmitter<Presupuesto>();

  /** Avisa al componente padre de que se quiere eliminar. */
  @Output() eliminar = new EventEmitter<number>();

  get porcentaje(): number {
    if (this.presupuesto.limite <= 0) {
      return 0;
    }

    return Math.min(
      100,
      Math.max(0, (this.gastado / this.presupuesto.limite) * 100)
    );
  }

  get disponible(): number {
    return this.presupuesto.limite - this.gastado;
  }

  get superado(): boolean {
    return this.gastado > this.presupuesto.limite;
  }

  get cercaDelLimite(): boolean {
    return this.porcentaje >= 80 && !this.superado;
  }

  get estado(): string {
    if (this.superado) {
      return 'Presupuesto superado';
    }

    if (this.cercaDelLimite) {
      return 'Cerca del límite';
    }

    return 'Dentro del presupuesto';
  }

  formatear(importe: number): string {
    return formatearEuros(importe);
  }

  /** Emite el presupuesto que se quiere editar. */
  solicitarEdicion(): void {
    this.editar.emit(this.presupuesto);
  }

  /** Emite el identificador del presupuesto que se quiere eliminar. */
  solicitarEliminacion(): void {
    this.eliminar.emit(this.presupuesto.id);
  }
}
