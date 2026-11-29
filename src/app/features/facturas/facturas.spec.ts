
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { provideRouter } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { Facturas } from './facturas';
import { FacturaService } from '../../core/services/factura.service';
import { MovimientoService } from '../../core/services/movimiento.service';
import { AUTENTICACION } from '../../core/auth/autenticacion.token';
import {
  ServicioAutenticacion,
  UsuarioPublico
} from '../../core/auth/autenticacion.model';
import { AccesoModalService } from '../../core/auth/acceso-modal.service';

const ANA: UsuarioPublico = {
  nombre: 'Ana',
  email: 'ana@ejemplo.com',
  fechaNacimiento: '2000-01-01',
};

describe('Facturas', () => {
  let fixture: ComponentFixture<Facturas>;
  let component: Facturas;
  let modalAcceso: AccesoModalService;
  let facturaService: FacturaService;
  let sesionSignal: ReturnType<typeof signal<UsuarioPublico | null>>;

  beforeEach(async () => {
    localStorage.clear();
    sessionStorage.clear();

    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 10, 18, 12));

    // Por defecto, las pruebas comienzan como visitante.
    sesionSignal = signal<UsuarioPublico | null>(null);

    const authFalso: ServicioAutenticacion = {
      registrar: async () => ANA,
      iniciarSesion: async () => ANA,
      cerrarSesion: () => sesionSignal.set(null),
      usuarioActual: () => sesionSignal(),
      sesion: sesionSignal,
    };

    await TestBed.configureTestingModule({
      imports: [Facturas],
      providers: [
        provideRouter([]),
        { provide: AUTENTICACION, useValue: authFalso },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(Facturas);
    component = fixture.componentInstance;
    modalAcceso = TestBed.inject(AccesoModalService);
    facturaService = TestBed.inject(FacturaService);

    fixture.detectChanges();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  const normal = (texto: string) =>
    texto
      .replace(/\u00a0/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();

  function texto(): string {
    fixture.detectChanges();
    return normal(fixture.nativeElement.textContent ?? '');
  }

  function iniciarSesionAna(): void {
    sesionSignal.set(ANA);
    fixture.detectChanges();
  }

  function rellenarFormulario(): void {
    component.formulario.patchValue({
      cliente: 'Cliente de prueba',
      tipoIva: 21,
      aplicaIrpf: true,
    });

    component.lineas.at(0).setValue({
      descripcion: 'Diseño',
      cantidad: 2,
      precioUnitario: 100,
    });
  }

  function crearFacturaPrueba(cliente = 'Cliente de prueba') {
    return facturaService.crearFactura({
      cliente,
      fechaEmision: '2026-11-18',
      fechaVencimiento: '2026-12-18',
      tipoIva: 21,
      aplicaIrpf: false,
      lineas: [
        {
          descripcion: 'Servicio de prueba',
          cantidad: 2,
          precioUnitario: 90,
        },
      ],
    });
  }

  it('debe crear el componente', () => {
    expect(component).toBeTruthy();
  });

  it('debe mostrar las cuatro facturas demo al visitante', () => {
    expect(component.sesionIniciada).toBe(false);
    expect(component.facturasFiltradas().length).toBe(4);
  });

  it('debe mostrar las facturas ordenadas de la más reciente a la más antigua', () => {
    const numeros = component.facturasFiltradas().map(f => f.factura.numero);

    expect(numeros).toEqual([
      'F-2026-004',
      'F-2026-003',
      'F-2026-002',
      'F-2026-001',
    ]);
  });

  it('debe calcular los estados y el resumen de las facturas demo', () => {
    const estados = Object.fromEntries(
      component.facturasFiltradas().map(f => [
        f.factura.numero,
        f.estado,
      ])
    );

    expect(estados['F-2026-002']).toBe('Vencida');
    expect(estados['F-2026-001']).toBe('Pagada');

    const resumen = component.resumen();

    expect(resumen.vencidasCantidad).toBe(1);
    expect(resumen.vencidasImporte).toBe(217.8);
    expect(resumen.pendienteCobro).toBeCloseTo(1215.6, 2);
    expect(resumen.facturadoMes).toBeCloseTo(997.8, 2);
  });

  it('debe filtrar por estado y buscar por cliente o número', () => {
    component.filtro.set('Pendiente');

    expect(
      component.facturasFiltradas().map(f => f.factura.numero)
    ).toEqual(['F-2026-004', 'F-2026-003']);

    component.filtro.set('Todas');
    component.busqueda.set('panadería');

    expect(
      component.facturasFiltradas().map(f => f.factura.numero)
    ).toEqual(['F-2026-002']);

    component.busqueda.set('f-2026-001');

    expect(
      component.facturasFiltradas().map(f => f.factura.numero)
    ).toEqual(['F-2026-001']);
  });

  it('debe mostrar una lista vacía para un usuario nuevo', () => {
    iniciarSesionAna();

    expect(component.sesionIniciada).toBe(true);
    expect(component.facturasFiltradas().length).toBe(0);
  });

  it('debe proponer las fechas por defecto y el siguiente número de factura demo', () => {
    expect(component.formulario.controls.fechaEmision.value).toBe('2026-11-18');
    expect(component.formulario.controls.fechaVencimiento.value).toBe('2026-12-18');
    expect(component.numeroPrevisto).toBe('F-2026-005');
  });

  it('debe añadir y quitar líneas dejando siempre al menos una', () => {
    component.agregarLinea();
    component.agregarLinea();

    expect(component.lineas.length).toBe(3);

    component.quitarLinea(1);
    component.quitarLinea(0);
    component.quitarLinea(0);

    expect(component.lineas.length).toBe(1);
  });

  it('debe recalcular los totales en directo', () => {
    rellenarFormulario();

    component.agregarLinea();

    component.lineas.at(1).setValue({
      descripcion: 'Hosting',
      cantidad: 1,
      precioUnitario: 50,
    });

    expect(component.subtotal(0)).toBe(200);

    expect(component.totales).toEqual({
      baseImponible: 250,
      cuotaIva: 52.5,
      retencionIrpf: 37.5,
      total: 265,
    });

    expect(texto()).toContain('265,00 €');
  });

  it('no debe crear una factura si el formulario no es válido', () => {
    iniciarSesionAna();

    component.crearFactura();

    expect(component.facturasFiltradas().length).toBe(0);
    expect(texto()).toContain('Indica el cliente');
  });

  it('debe validar que el vencimiento no sea anterior a la emisión', () => {
    rellenarFormulario();

    component.formulario.patchValue({
      fechaVencimiento: '2026-11-01',
    });

    expect(component.formulario.hasError('vencimientoAnterior')).toBe(true);
  });

  it('debe crear una factura y reiniciar el formulario', () => {
    iniciarSesionAna();
    rellenarFormulario();

    component.crearFactura();

    const creada = component.facturasFiltradas()[0];

    expect(creada.factura.numero).toBe('F-2026-001');
    expect(creada.estado).toBe('Pendiente');
    expect(creada.total).toBe(212);

    expect(component.formulario.controls.cliente.value).toBe('');
    expect(component.lineas.length).toBe(1);
    expect(component.lineas.at(0).value.cantidad).toBe(1);

    expect(component.numeroPrevisto).toBe('F-2026-002');
    expect(component.aviso()?.texto).toContain('F-2026-001');
  });

  it('al marcar una factura como pagada debe crear un ingreso en Movimientos', () => {
    iniciarSesionAna();

    const movimientos = TestBed.inject(MovimientoService);
    const antes = movimientos.movimientos().length;

    const factura = crearFacturaPrueba();

    component.marcarPagada(factura);

    const actualizada = component.facturasFiltradas().find(
      f => f.factura.numero === factura.numero
    );

    expect(actualizada?.estado).toBe('Pagada');
    expect(actualizada?.factura.fechaPago).toBe('2026-11-18');

    expect(movimientos.movimientos().length).toBe(antes + 1);
    expect(movimientos.movimientos().at(-1)?.importe).toBe(217.8);

    expect(texto()).toContain('Se ha añadido un ingreso de 217,80 €');
  });

  it('solo debe permitir eliminar facturas pendientes', () => {
    iniciarSesionAna();

    const pagada = crearFacturaPrueba('Cliente con factura pagada');
    facturaService.marcarPagada(pagada.id, '2026-11-18');

    const pendiente = crearFacturaPrueba('Cliente con factura pendiente');

    expect(component.facturasFiltradas().length).toBe(2);

    component.eliminar(pagada);

    expect(component.facturasFiltradas().length).toBe(2);

    component.eliminar(pendiente);

    expect(component.facturasFiltradas().length).toBe(1);
    expect(component.facturasFiltradas()[0].factura.id).toBe(pagada.id);
  });

  describe('modo visitante (sin iniciar sesión)', () => {
    it('no debe mostrar etiquetas amarillas de ejemplo', () => {
      const marcas = fixture.nativeElement.querySelectorAll('.marca-ejemplo');

      expect(marcas.length).toBe(0);
    });

    it('debe abrir el modal al intentar crear, cobrar o eliminar una factura', () => {
      rellenarFormulario();

      component.crearFactura();

      expect(modalAcceso.abierto()).toBe(true);
      expect(component.facturasFiltradas().length).toBe(4);

      modalAcceso.cerrar();

      const pendiente = component.facturasFiltradas().find(
        f => f.factura.numero === 'F-2026-004'
      )!;

      component.marcarPagada(pendiente.factura);

      expect(modalAcceso.abierto()).toBe(true);

      modalAcceso.cerrar();

      component.eliminar(pendiente.factura);

      expect(modalAcceso.abierto()).toBe(true);
      expect(component.facturasFiltradas().length).toBe(4);
    });
  });
});
