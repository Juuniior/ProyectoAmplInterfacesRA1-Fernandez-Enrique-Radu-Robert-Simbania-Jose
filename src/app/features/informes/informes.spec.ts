import { ComponentFixture, TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FacturaService } from '../../core/services/factura.service';
import { MovimientoService } from '../../core/services/movimiento.service';
import { Informes } from './informes';

const normal = (texto: string | null | undefined) =>
  (texto ?? '')
    .replace(/\u00a0/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

describe('Informes', () => {
  let fixture: ComponentFixture<Informes>;
  let componente: Informes;
  const html = () => fixture.nativeElement as HTMLElement;
  const texto = () => normal(html().textContent);

  async function crear(fecha = new Date(2026, 10, 18, 12)) {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(fecha);
    await TestBed.configureTestingModule({ imports: [Informes] }).compileComponents();
    fixture = TestBed.createComponent(Informes);
    componente = fixture.componentInstance;
    fixture.detectChanges();
    await fixture.whenStable();
  }

  async function refrescar() {
    fixture.detectChanges();
    await fixture.whenStable();
  }

  const botonPeriodo = (etiqueta: string) =>
    Array.from(html().querySelectorAll<HTMLButtonElement>('.selector__opcion')).find(
      (b) => b.textContent?.trim() === etiqueta,
    ) as HTMLButtonElement;

  const barra = (etiqueta: string) =>
    Array.from(html().querySelectorAll<HTMLButtonElement>('.barra')).find((b) =>
      b.querySelector('.barra__etiqueta')?.textContent?.includes(etiqueta),
    ) as HTMLButtonElement;

  afterEach(() => vi.useRealTimers());

  describe('con los datos de ejemplo (18/11/2026)', () => {
    beforeEach(() => crear());

    it('se crea y empieza con todo el histórico', () => {
      expect(componente).toBeTruthy();
      expect(componente.periodo()).toBe('todo');
      expect(componente.seleccion()).toBeNull();
    });

    it('calcula ingresos, gastos y saldo de todo el histórico', () => {
      expect(componente.totalIngresos()).toBeCloseTo(3399.2, 2);
      expect(componente.totalGastos()).toBe(735);
      expect(componente.saldo()).toBeCloseTo(2664.2, 2);
    });

    it('muestra los tres importes en las tarjetas', () => {
      expect(texto()).toContain('3399,20 €');
      expect(texto()).toContain('735,00 €');
      expect(texto()).toContain('2664,20 €');
    });

    it('reparte los gastos por categoría de mayor a menor', () => {
      expect(componente.gastosPorCategoria().map((f) => f.categoria)).toEqual([
        'Vivienda',
        'Alimentación',
      ]);
      expect(componente.ingresosPorCategoria().map((f) => f.categoria)).toEqual([
        'Trabajo',
        'Otros',
      ]);
      expect(html().querySelectorAll('.barra')).toHaveLength(4);
    });

    it('al pulsar "Este mes" filtra los movimientos del mes en curso', async () => {
      botonPeriodo('Este mes').click();
      await refrescar();
      expect(componente.periodo()).toBe('mes');
      expect(componente.totalIngresos()).toBe(2000);
      expect(componente.totalGastos()).toBe(735);
      expect(texto()).toContain('1265,00 €');
    });

    it('cambiar de periodo cierra el detalle abierto', async () => {
      componente.alternarCategoria('Gasto', 'Vivienda');
      componente.cambiarPeriodo('anio');
      expect(componente.seleccion()).toBeNull();
    });

    it('al pulsar una categoría muestra sus movimientos, y al pulsarla otra vez los oculta', async () => {
      barra('Vivienda').click();
      await refrescar();
      expect(html().querySelector('.informes__detalle')).toBeTruthy();
      expect(texto()).toContain('Gastos · Vivienda');
      expect(texto()).toContain('Alquiler');
      expect(barra('Vivienda').getAttribute('aria-pressed')).toBe('true');

      barra('Vivienda').click();
      await refrescar();
      expect(html().querySelector('.informes__detalle')).toBeFalsy();
    });

    it('el detalle ordena del más reciente al más antiguo', () => {
      componente.alternarCategoria('Ingreso', 'Trabajo');
      expect(componente.detalle().map((m) => m.fecha)).toEqual(['2026-11-10', '2026-10-30']);
    });

    it('muestra el estado de las facturas con su cantidad', () => {
      const cantidades = componente.facturasPorEstado().map((f) => [f.estado, f.cantidad]);
      expect(cantidades.map(([estado]) => estado)).toEqual(['Pendiente', 'Vencida', 'Pagada']);
      expect(html().querySelectorAll('.informes__facturas app-tarjeta-resumen')).toHaveLength(3);
      expect(texto()).toContain('Pendientes de cobro');
      expect(texto()).toContain('Vencidas');
      expect(texto()).toContain('Cobradas');
    });

    it('se actualiza cuando cambian los movimientos del servicio', async () => {
      TestBed.inject(MovimientoService).agregarMovimiento({
        concepto: 'Venta',
        categoria: 'Trabajo',
        fecha: '2026-11-15',
        importe: 100,
        tipo: 'Ingreso',
      });
      await refrescar();
      expect(componente.totalIngresos()).toBeCloseTo(3499.2, 2);
    });

    it('se actualiza cuando se cobra una factura', () => {
      const servicio = TestBed.inject(FacturaService);
      const pendientes = () => componente.facturasPorEstado()[0].cantidad;
      const antes = pendientes();
      const factura = servicio
        .facturas()
        .find((f) => f.estado === 'Pendiente' && f.fechaVencimiento >= '2026-11-18');
      servicio.marcarPagada(factura!.id, '2026-11-18');
      expect(pendientes()).toBe(antes - 1);
    });

    it('textoFacturas usa singular y plural', () => {
      expect(componente.textoFacturas(1)).toBe('1 factura');
      expect(componente.textoFacturas(0)).toBe('0 facturas');
      expect(componente.textoFacturas(3)).toBe('3 facturas');
    });

    it('tipoTarjetaEstado asigna un color a cada estado', () => {
      expect(componente.tipoTarjetaEstado('Pagada')).toBe('ingreso');
      expect(componente.tipoTarjetaEstado('Vencida')).toBe('gasto');
      expect(componente.tipoTarjetaEstado('Pendiente')).toBe('saldo');
    });
    it('la evolución mensual tiene los últimos 6 meses y cuadra con el total', () => {
      const meses = componente.evolucionMensual();
      expect(meses).toHaveLength(6);
      expect(meses[5].mes).toBe('2026-11');
      const gastos = meses.reduce((suma, m) => suma + m.gastos, 0);
      expect(gastos).toBe(componente.totalGastos());
      expect(html().querySelectorAll('.grafico__grupo')).toHaveLength(6);
    });

    it('el gráfico circular reparte los gastos del periodo', () => {
      const segmentos = componente.segmentosGasto();
      expect(segmentos.map((s) => s.etiqueta)).toEqual(['Vivienda', 'Alimentación']);
      expect(new Set(segmentos.map((s) => s.color)).size).toBe(2);
      expect(html().querySelectorAll('.donut__arco')).toHaveLength(2);
    });

    it('al pulsar una categoría en el gráfico circular abre su detalle', async () => {
      const fila = html().querySelector('.donut__fila') as HTMLButtonElement;
      fila.click();
      await refrescar();
      expect(componente.seleccion()).toEqual({ tipo: 'Gasto', categoria: 'Vivienda' });
      expect(componente.gastoSeleccionado()).toBe('Vivienda');
      expect(html().querySelector('.informes__detalle')).not.toBeNull();
    });

    it('cada categoría conserva su color al cambiar de periodo', async () => {
      const antes = new Map(componente.segmentosGasto().map((s) => [s.etiqueta, s.color]));
      componente.cambiarPeriodo('mes');
      await refrescar();
      for (const s of componente.segmentosGasto()) {
        expect(s.color).toBe(antes.get(s.etiqueta));
      }
    });

    it('"Descargar CSV" descarga los movimientos del periodo', async () => {
      const crearUrl = vi.fn(() => 'blob:prueba');
      const liberarUrl = vi.fn();
      const ventana = html().ownerDocument.defaultView!;
      const urlOriginal = { crear: ventana.URL.createObjectURL, liberar: ventana.URL.revokeObjectURL };
      ventana.URL.createObjectURL = crearUrl;
      ventana.URL.revokeObjectURL = liberarUrl;
      const pulsado = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

      try {
        componente.exportarCsv();
        expect(crearUrl).toHaveBeenCalledTimes(1);
        const archivo = (crearUrl.mock.calls[0] as unknown as [Blob])[0];
        const contenido = await archivo.text();
        expect(contenido).toContain('Fecha;Tipo;Categoría;Concepto;Importe (€)');
        expect(contenido.trim().split('\r\n')).toHaveLength(componente.movimientosPeriodo().length + 1);
        const enlace = pulsado.mock.contexts[0] as HTMLAnchorElement;
        expect(enlace.download).toBe('informe-contalite-todo-2026-11-18.csv');
        expect(liberarUrl).toHaveBeenCalledWith('blob:prueba');
      } finally {
        ventana.URL.createObjectURL = urlOriginal.crear;
        ventana.URL.revokeObjectURL = urlOriginal.liberar;
        pulsado.mockRestore();
      }
    });

    it('"Imprimir / PDF" abre el diálogo de impresión', () => {
      const ventana = html().ownerDocument.defaultView!;
      const imprimir = vi.spyOn(ventana, 'print').mockImplementation(() => {});
      const boton = Array.from(html().querySelectorAll<HTMLButtonElement>('.informes__exportar button')).find(
        (b) => b.textContent?.includes('Imprimir'),
      )!;
      boton.click();
      expect(imprimir).toHaveBeenCalledTimes(1);
      imprimir.mockRestore();
    });

    it('el informe impreso indica el periodo y la fecha', () => {
      expect(normal(html().querySelector('.informes__solo-impresion')?.textContent)).toBe(
        'Periodo: Todo · Generado el 18/11/2026',
      );
    });
  });

  describe('sin movimientos en el periodo', () => {
    it('avisa y no dibuja barras (marzo de 2027, "Este mes")', async () => {
      await crear(new Date(2027, 2, 1, 12));
      componente.cambiarPeriodo('mes');
      await refrescar();
      expect(html().querySelector('[role="status"]')?.textContent).toContain(
        'No hay movimientos en este periodo.',
      );
      expect(html().querySelectorAll('.barra')).toHaveLength(0);
      expect(texto()).toContain('0,00 €');
      expect(html().querySelectorAll('.donut__arco')).toHaveLength(0);
      expect(texto()).toContain('Sin gastos en este periodo.');
    });

    it('con el periodo vacío no se puede descargar el CSV', async () => {
      await crear(new Date(2027, 2, 1, 12));
      componente.cambiarPeriodo('mes');
      await refrescar();
      const boton = html().querySelector('.informes__exportar button') as HTMLButtonElement;
      expect(boton.disabled).toBe(true);
    });
  });
});
