
import { Component, DOCUMENT, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

import { Movimiento } from '../../core/interfaces/movimiento.interface';
import { Presupuesto } from '../../core/interfaces/presupuesto.interface';

import { AUTENTICACION } from '../../core/auth/autenticacion.token';
import { AccesoModalService } from '../../core/auth/acceso-modal.service';

import { FacturaService } from '../../core/services/factura.service';
import { MovimientoService } from '../../core/services/movimiento.service';
import { PresupuestoService } from '../../core/services/presupuesto.service';

import { aFechaIso } from '../../core/utils/calculos-factura';
import {
  Periodo,
  agruparPorCategoria,
  agruparPorMes,
  asignarColores,
  filtrarPorPeriodo,
  generarCsv,
  resumirFacturas,
  sumarPorTipo,
} from '../../core/utils/calculos-informe';

import { formatearEuros } from '../../core/utils/formato';

import { BarraCategoria } from '../../shared/components/barra-categoria/barra-categoria';
import {
  SelectorPeriodo,
  OpcionSelector,
} from '../../shared/components/selector-periodo/selector-periodo';

import {
  TarjetaResumen,
  TipoTarjeta,
} from '../../shared/components/tarjeta-resumen/tarjeta-resumen';

import { TarjetaPresupuesto } from '../../shared/components/tarjeta-presupuesto/tarjeta-presupuesto';
import { GraficoMensual } from '../../shared/components/grafico-mensual/grafico-mensual';
import {
  GraficoDonut,
  SegmentoDonut,
} from '../../shared/components/grafico-donut/grafico-donut';

/** Categoría elegida para ver su detalle. */
interface Seleccion {
  tipo: Movimiento['tipo'];
  categoria: string;
}

/**
 * Página de informes.
 *
 * Muestra los ingresos, gastos, saldo, facturas y presupuestos.
 * Permite consultar los datos y gestionar los presupuestos
 * cuando el usuario ha iniciado sesión.
 */
@Component({
  selector: 'app-informes',
  standalone: true,
  imports: [
    FormsModule,
    SelectorPeriodo,
    TarjetaResumen,
    BarraCategoria,
    TarjetaPresupuesto,
    GraficoMensual,
    GraficoDonut,
  ],
  templateUrl: './informes.html',
  styleUrl: './informes.css',
})
export class Informes {

  private readonly movimientoService = inject(MovimientoService);
  private readonly facturaService = inject(FacturaService);
  private readonly presupuestoService = inject(PresupuestoService);

  private readonly auth = inject(AUTENTICACION);
  private readonly modalAcceso = inject(AccesoModalService);
  private readonly documento = inject(DOCUMENT);

  /** Número de meses de la gráfica de evolución. */
  readonly mesesEvolucion = 6;

  /** Opciones disponibles para filtrar los informes. */
  readonly opcionesPeriodo: OpcionSelector[] = [
    { valor: 'todo', etiqueta: 'Todo' },
    { valor: 'mes', etiqueta: 'Este mes' },
    { valor: 'anio', etiqueta: 'Este año' },
  ];

  /** Periodo elegido. Por defecto, todo el histórico. */
  readonly periodo = signal<Periodo>('todo');

  /** Categoría seleccionada para consultar sus movimientos. */
  readonly seleccion = signal<Seleccion | null>(null);

  /** Presupuesto que se ha seleccionado para editar. */
  readonly presupuestoEnEdicion = signal<Presupuesto | null>(null);

  /** Controla la visibilidad del formulario de creación. */
  readonly mostrarFormularioNuevo = signal(false);

  /** Datos del formulario de edición. */
  categoriaEditada = '';
  limiteEditado: number | null = null;
  mesEditado = '';

  /** Datos del formulario de creación. */
  categoriaNueva = '';
  limiteNuevo: number | null = null;
  mesNuevo = aFechaIso(new Date()).slice(0, 7);

  /** Mensaje informativo de las operaciones con presupuestos. */
  avisoPresupuesto = '';

  /** Fecha actual en formato ISO. */
  private readonly hoy = computed(() => aFechaIso(new Date()));

  /** Comprueba si hay una sesión iniciada. */
  get sesionIniciada(): boolean {
    return this.auth.sesion() !== null;
  }

  // --------------------------------------------------
  // INFORMES DE MOVIMIENTOS
  // --------------------------------------------------

  /** Movimientos correspondientes al periodo seleccionado. */
  readonly movimientosPeriodo = computed(() =>
    filtrarPorPeriodo(
      this.movimientoService.movimientos(),
      this.periodo(),
      this.hoy()
    )
  );

  /** Total de ingresos. */
  readonly totalIngresos = computed(() =>
    sumarPorTipo(this.movimientosPeriodo(), 'Ingreso')
  );

  /** Total de gastos. */
  readonly totalGastos = computed(() =>
    sumarPorTipo(this.movimientosPeriodo(), 'Gasto')
  );

  /** Saldo del periodo. */
  readonly saldo = computed(() =>
    this.totalIngresos() - this.totalGastos()
  );

  /** Agrupación de ingresos por categoría. */
  readonly ingresosPorCategoria = computed(() =>
    agruparPorCategoria(this.movimientosPeriodo(), 'Ingreso')
  );

  /** Agrupación de gastos por categoría. */
  readonly gastosPorCategoria = computed(() =>
    agruparPorCategoria(this.movimientosPeriodo(), 'Gasto')
  );

  // --------------------------------------------------
  // GRÁFICAS
  // --------------------------------------------------

  /** Ingresos y gastos de los últimos meses. */
  readonly evolucionMensual = computed(() =>
    agruparPorMes(
      this.movimientoService.movimientos(),
      this.hoy(),
      this.mesesEvolucion
    )
  );

  /** Color de cada categoría de gasto. */
  private readonly coloresGasto = computed(() =>
    asignarColores(
      agruparPorCategoria(this.movimientoService.movimientos(), 'Gasto')
        .map(fila => fila.categoria)
    )
  );

  /** Datos del gráfico circular de gastos. */
  readonly segmentosGasto = computed<SegmentoDonut[]>(() =>
    this.gastosPorCategoria().map(fila => ({
      etiqueta: fila.categoria,
      importe: fila.importe,
      color: this.coloresGasto().get(fila.categoria) ?? '#9e9e9e',
    }))
  );

  /** Categoría de gasto seleccionada. */
  readonly gastoSeleccionado = computed(() => {
    const elegida = this.seleccion();
    return elegida?.tipo === 'Gasto' ? elegida.categoria : null;
  });

  // --------------------------------------------------
  // EXPORTAR
  // --------------------------------------------------

  /** Nombre del periodo elegido. */
  readonly etiquetaPeriodo = computed(() =>
    this.opcionesPeriodo.find(o => o.valor === this.periodo())?.etiqueta ?? ''
  );

  /** Fecha de hoy en formato DD/MM/AAAA. */
  readonly fechaInforme = computed(() =>
    this.hoy().split('-').reverse().join('/')
  );

  /** Descarga los movimientos del periodo en un archivo CSV. */
  exportarCsv(): void {
    const ventana = this.documento.defaultView;
    if (!ventana || this.movimientosPeriodo().length === 0) {
      return;
    }

    const csv = generarCsv(this.movimientosPeriodo());
    const archivo = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' });
    const url = ventana.URL.createObjectURL(archivo);

    const enlace = this.documento.createElement('a');
    enlace.href = url;
    enlace.download = `informe-contalite-${this.periodo()}-${this.hoy()}.csv`;
    enlace.click();

    ventana.URL.revokeObjectURL(url);
  }

  /** Abre la ventana de imprimir (desde ahí se puede guardar como PDF). */
  imprimir(): void {
    this.documento.defaultView?.print();
  }

  // --------------------------------------------------
  // INFORMES DE FACTURAS
  // --------------------------------------------------

  /** Facturas agrupadas según su estado. */
  readonly facturasPorEstado = computed(() =>
    resumirFacturas(this.facturaService.facturas(), this.hoy())
  );

  // --------------------------------------------------
  // PRESUPUESTOS
  // --------------------------------------------------

  /** Presupuestos correspondientes al mes actual. */
  readonly presupuestosMesActual = computed(() => {
    const mesActual = this.hoy().slice(0, 7);

    return this.presupuestoService.presupuestos()
      .filter(presupuesto => presupuesto.mes === mesActual);
  });

  /** Calcula el gasto de un presupuesto concreto. */
  gastoPresupuesto(categoria: string, mes: string): number {
    return this.presupuestoService.calcularGasto(categoria, mes);
  }

  /**
   * Abre el formulario para crear un presupuesto.
   * Si no hay sesión, solicita autenticación.
   */
  abrirFormularioNuevo(): void {
    if (!this.sesionIniciada) {
      this.modalAcceso.solicitar(
        'Inicia sesión o regístrate para crear tus presupuestos.'
      );
      return;
    }

    this.presupuestoEnEdicion.set(null);
    this.avisoPresupuesto = '';

    this.categoriaNueva = '';
    this.limiteNuevo = null;
    this.mesNuevo = this.hoy().slice(0, 7);

    this.mostrarFormularioNuevo.set(true);
  }

  /** Guarda un presupuesto nuevo. */
  guardarNuevoPresupuesto(): void {
    if (!this.sesionIniciada) {
      this.modalAcceso.solicitar(
        'Inicia sesión o regístrate para crear tus presupuestos.'
      );
      return;
    }

    if (this.limiteNuevo === null) {
      this.avisoPresupuesto = 'Debes indicar un límite mensual.';
      return;
    }

    const creado = this.presupuestoService.agregarPresupuesto({
      categoria: this.categoriaNueva,
      limite: Number(this.limiteNuevo),
      mes: this.mesNuevo
    });

    if (!creado) {
      this.avisoPresupuesto =
        'No se ha podido crear el presupuesto. Comprueba los datos o si ya existe uno para esa categoría y mes.';
      return;
    }

    this.mostrarFormularioNuevo.set(false);

    this.categoriaNueva = '';
    this.limiteNuevo = null;
    this.mesNuevo = this.hoy().slice(0, 7);

    this.avisoPresupuesto = 'Presupuesto creado correctamente.';
  }

  /** Cancela la creación de un presupuesto. */
  cancelarNuevoPresupuesto(): void {
    this.mostrarFormularioNuevo.set(false);

    this.categoriaNueva = '';
    this.limiteNuevo = null;
    this.mesNuevo = this.hoy().slice(0, 7);

    this.avisoPresupuesto = '';
  }

  /**
   * Selecciona un presupuesto para editarlo.
   * Si no hay sesión, solicita autenticación.
   */
  editarPresupuesto(presupuesto: Presupuesto): void {
    if (!this.sesionIniciada) {
      this.modalAcceso.solicitar(
        'Inicia sesión o regístrate para modificar tus presupuestos.'
      );
      return;
    }

    this.mostrarFormularioNuevo.set(false);

    this.categoriaEditada = presupuesto.categoria;
    this.limiteEditado = presupuesto.limite;
    this.mesEditado = presupuesto.mes;

    this.avisoPresupuesto = '';
    this.presupuestoEnEdicion.set(presupuesto);
  }

  /** Guarda los cambios del presupuesto seleccionado. */
  guardarEdicionPresupuesto(): void {
    if (!this.sesionIniciada) {
      this.modalAcceso.solicitar(
        'Inicia sesión o regístrate para modificar tus presupuestos.'
      );
      return;
    }

    const presupuesto = this.presupuestoEnEdicion();

    if (!presupuesto || this.limiteEditado === null) {
      return;
    }

    const actualizado = this.presupuestoService.actualizarPresupuesto(
      presupuesto.id,
      {
        categoria: this.categoriaEditada,
        limite: Number(this.limiteEditado),
        mes: this.mesEditado
      }
    );

    if (!actualizado) {
      this.avisoPresupuesto =
        'No se ha podido actualizar. Comprueba los datos o si ya existe un presupuesto para esa categoría y mes.';
      return;
    }

    this.presupuestoEnEdicion.set(null);
    this.avisoPresupuesto = 'Presupuesto actualizado correctamente.';
  }

  /**
   * Elimina un presupuesto.
   * Si no hay sesión, solicita autenticación.
   */
  eliminarPresupuesto(id: number): void {
    if (!this.sesionIniciada) {
      this.modalAcceso.solicitar(
        'Inicia sesión o regístrate para gestionar y eliminar tus presupuestos.'
      );
      return;
    }

    const eliminado = this.presupuestoService.eliminarPresupuesto(id);

    this.avisoPresupuesto = eliminado
      ? 'Presupuesto eliminado correctamente.'
      : 'No se ha podido eliminar el presupuesto.';
  }

  /** Cancela la edición del presupuesto. */
  cancelarEdicionPresupuesto(): void {
    this.presupuestoEnEdicion.set(null);
    this.avisoPresupuesto = '';
  }

  // --------------------------------------------------
  // DETALLE DE MOVIMIENTOS
  // --------------------------------------------------

  /** Movimientos de la categoría seleccionada. */
  readonly detalle = computed(() => {
    const elegida = this.seleccion();

    if (!elegida) {
      return [];
    }

    return this.movimientosPeriodo()
      .filter(
        movimiento =>
          movimiento.tipo === elegida.tipo &&
          movimiento.categoria === elegida.categoria
      )
      .sort((a, b) => b.fecha.localeCompare(a.fecha));
  });

  /** Cambia el periodo y cierra el detalle. */
  cambiarPeriodo(valor: string): void {
    this.periodo.set(valor as Periodo);
    this.seleccion.set(null);
  }

  /** Abre o cierra el detalle de una categoría. */
  alternarCategoria(
    tipo: Movimiento['tipo'],
    categoria: string
  ): void {
    const actual = this.seleccion();

    const mismaCategoria =
      actual?.tipo === tipo &&
      actual.categoria === categoria;

    this.seleccion.set(
      mismaCategoria ? null : { tipo, categoria }
    );
  }

  /** Comprueba si una categoría está seleccionada. */
  esActiva(tipo: Movimiento['tipo'], categoria: string): boolean {
    const actual = this.seleccion();

    return actual?.tipo === tipo &&
      actual.categoria === categoria;
  }

  // --------------------------------------------------
  // UTILIDADES
  // --------------------------------------------------

  /** Devuelve el tipo de tarjeta según el estado de la factura. */
  tipoTarjetaEstado(estado: string): TipoTarjeta {
    return estado === 'Pagada'
      ? 'ingreso'
      : estado === 'Vencida'
        ? 'gasto'
        : 'saldo';
  }

  /** Devuelve el texto correspondiente al número de facturas. */
  textoFacturas(cantidad: number): string {
    return cantidad === 1
      ? '1 factura'
      : `${cantidad} facturas`;
  }

  /** Formatea un importe en euros. */
  euros(importe: number): string {
    return formatearEuros(importe);
  }
}
