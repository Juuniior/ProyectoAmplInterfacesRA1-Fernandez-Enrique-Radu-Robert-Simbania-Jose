
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';

import { Home } from './home';
import { MovimientoService } from '../../core/services/movimiento.service';
import { AUTENTICACION } from '../../core/auth/autenticacion.token';
import {
  ServicioAutenticacion,
  UsuarioPublico
} from '../../core/auth/autenticacion.model';

const ANA: UsuarioPublico = {
  nombre: 'Ana',
  email: 'ana@ejemplo.com',
  fechaNacimiento: '2000-01-01',
};

describe('Home', () => {
  let component: Home;
  let fixture: ComponentFixture<Home>;
  let movimientoService: MovimientoService;
  let sesionSignal: ReturnType<typeof signal<UsuarioPublico | null>>;

  beforeEach(async () => {
    localStorage.clear();
    sessionStorage.clear();

    // El escenario inicial es el de un visitante.
    sesionSignal = signal<UsuarioPublico | null>(null);

    const authFalso: ServicioAutenticacion = {
      registrar: async () => ANA,
      iniciarSesion: async () => ANA,
      cerrarSesion: () => sesionSignal.set(null),
      usuarioActual: () => sesionSignal(),
      sesion: sesionSignal,
    };

    await TestBed.configureTestingModule({
      imports: [Home],
      providers: [
        { provide: AUTENTICACION, useValue: authFalso },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(Home);
    component = fixture.componentInstance;
    movimientoService = TestBed.inject(MovimientoService);

    fixture.detectChanges();
  });

  it('debe crear el componente', () => {
    expect(component).toBeTruthy();
  });

  it('debe calcular ingresos, gastos y saldo de los datos demo', () => {
    expect(component.totalIngresos).toBeCloseTo(3399.2, 2);
    expect(component.totalGastos).toBe(735);
    expect(component.saldoActual).toBeCloseTo(2664.2, 2);
  });

  it('debe ordenar los últimos movimientos por fecha', () => {
    expect(component.ultimosMovimientos[0].concepto).toBe('Nómina');
    expect(component.ultimosMovimientos[3].concepto).toBe('Trabajo extra');
  });

  it('debe reflejar los movimientos añadidos al servicio compartido', () => {
    movimientoService.agregarMovimiento({
      concepto: 'Venta',
      categoria: 'Trabajo',
      fecha: '2026-11-15',
      importe: 100,
      tipo: 'Ingreso',
    });

    expect(component.totalIngresos).toBeCloseTo(3499.2, 2);
    expect(component.saldoActual).toBeCloseTo(2764.2, 2);
    expect(component.ultimosMovimientos[0].concepto).toBe('Venta');
  });

  it('debe mostrar el resumen en la plantilla', () => {
    const contenido = fixture.nativeElement.textContent;

    expect(contenido).toContain('Saldo actual');
    expect(contenido).toContain('Ingresos');
    expect(contenido).toContain('Gastos');
    expect(contenido).toContain('Últimos movimientos');
  });

  it('debe mostrar el aviso de datos de ejemplo cuando no hay sesión', () => {
    expect(component.sesionIniciada).toBe(false);
    expect(component.hayDatosEjemplo).toBe(true);

    expect(
      fixture.nativeElement.querySelector('.aviso-ejemplo')
    ).not.toBeNull();
  });

  it('debe ocultar el aviso de datos de ejemplo cuando hay una sesión iniciada', () => {
    sesionSignal.set(ANA);
    fixture.detectChanges();

    expect(component.sesionIniciada).toBe(true);
    expect(component.hayDatosEjemplo).toBe(false);

    expect(
      fixture.nativeElement.querySelector('.aviso-ejemplo')
    ).toBeNull();
  });
});
