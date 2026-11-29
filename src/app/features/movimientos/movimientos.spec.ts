
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { provideRouter } from '@angular/router';
import { Movimientos } from './movimientos';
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

describe('Movimientos', () => {
  let component: Movimientos;
  let fixture: ComponentFixture<Movimientos>;
  let movimientoService: MovimientoService;
  let modalAcceso: AccesoModalService;
  let sesionSignal: ReturnType<typeof signal<UsuarioPublico | null>>;

  beforeEach(async () => {
    localStorage.clear();
    sessionStorage.clear();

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
      imports: [Movimientos],
      providers: [
        provideRouter([]),
        { provide: AUTENTICACION, useValue: authFalso },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(Movimientos);
    component = fixture.componentInstance;
    movimientoService = TestBed.inject(MovimientoService);
    modalAcceso = TestBed.inject(AccesoModalService);

    fixture.detectChanges();
  });

  // Cambia al usuario Ana y actualiza la vista.
  function iniciarSesionAna(): void {
    sesionSignal.set(ANA);
    fixture.detectChanges();
  }

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('debe mostrar los cinco movimientos de demostración al visitante', () => {
    expect(component.sesionIniciada).toBe(false);
    expect(component.cantidadMovimientos).toBe(5);
    expect(component.movimientosFiltrados.length).toBe(5);
  });

  it('debe mostrar una lista vacía a un usuario nuevo', () => {
    iniciarSesionAna();

    expect(component.sesionIniciada).toBe(true);
    expect(component.cantidadMovimientos).toBe(0);
    expect(component.movimientosFiltrados.length).toBe(0);
  });

  it('debe añadir un movimiento válido al usuario autenticado', () => {
    iniciarSesionAna();

    component.nuevoConcepto = 'Venta de material';
    component.nuevaCategoria = 'Trabajo';
    component.nuevaFecha = '2026-11-15';
    component.nuevoImporte = 125.5;
    component.nuevoTipo = 'Ingreso';

    component.agregarMovimiento();

    expect(component.cantidadMovimientos).toBe(1);
    expect(component.movimientos[0].concepto).toBe('Venta de material');
    expect(component.movimientos[0].importe).toBe(125.5);
    expect(component.nuevoConcepto).toBe('');
    expect(component.nuevoImporte).toBeNull();
  });

  it('no debe añadir movimientos con concepto vacío o importe inválido', () => {
    iniciarSesionAna();

    component.nuevoConcepto = '   ';
    component.nuevoImporte = 20;
    component.agregarMovimiento();

    expect(component.cantidadMovimientos).toBe(0);

    component.nuevoConcepto = 'Movimiento incorrecto';
    component.nuevoImporte = 0;
    component.agregarMovimiento();

    expect(component.cantidadMovimientos).toBe(0);
  });

  it('debe filtrar los movimientos de demostración por tipo', () => {
    component.filtroTipo = 'Ingreso';

    expect(component.movimientosFiltrados.length).toBe(3);
    expect(
      component.movimientosFiltrados.every(m => m.tipo === 'Ingreso')
    ).toBe(true);
  });

  it('debe eliminar un movimiento del usuario autenticado', () => {
    iniciarSesionAna();

    movimientoService.agregarMovimiento({
      concepto: 'Movimiento para eliminar',
      categoria: 'Otros',
      fecha: '2026-11-15',
      importe: 50,
      tipo: 'Gasto',
    });

    const id = component.movimientos[0].id;

    component.eliminarMovimiento(id);

    expect(component.cantidadMovimientos).toBe(0);
    expect(
      movimientoService.movimientos().some(m => m.id === id)
    ).toBe(false);
  });

  it('debe mostrar el enlace a la factura vinculada al movimiento demo', () => {
    const enlace = fixture.nativeElement.querySelector('.enlace-factura');

    expect(enlace).not.toBeNull();
    expect(enlace.textContent).toContain('Factura F-2026-001');
  });

  it('debe mostrar el aviso correspondiente al eliminar un cobro vinculado', () => {
    iniciarSesionAna();

    movimientoService.agregarMovimiento({
      concepto: 'Cobro de factura',
      categoria: 'Trabajo',
      fecha: '2026-11-15',
      importe: 100,
      tipo: 'Ingreso',
      facturaId: 1,
    });

    const id = component.movimientos[0].id;

    // Simulamos que el movimiento está vinculado a esta factura.
    component.numeroFactura = () => 'F-2026-001';

    component.eliminarMovimiento(id);

    expect(component.aviso).toContain('F-2026-001');
  });

  it('debe mostrar el formulario y el listado de movimientos', () => {
    const contenido = fixture.nativeElement.textContent;

    expect(contenido).toContain('Añadir movimiento');
    expect(contenido).toContain('Listado de movimientos');
  });

  describe('modo visitante (sin iniciar sesión)', () => {
    it('no debe mostrar etiquetas amarillas de ejemplo', () => {
      const marcas = fixture.nativeElement.querySelectorAll('.marca-ejemplo');

      expect(marcas.length).toBe(0);
    });

    it('debe abrir el modal al intentar añadir un movimiento', () => {
      component.nuevoConcepto = 'Intento sin sesión';
      component.nuevoImporte = 50;

      component.agregarMovimiento();

      expect(modalAcceso.abierto()).toBe(true);
      expect(component.cantidadMovimientos).toBe(5);
    });

    it('debe abrir el modal al intentar eliminar un movimiento', () => {
      component.eliminarMovimiento(1);

      expect(modalAcceso.abierto()).toBe(true);
      expect(component.cantidadMovimientos).toBe(5);
    });
  });
});
