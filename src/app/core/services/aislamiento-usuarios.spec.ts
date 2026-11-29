
/// <reference types="node" />
import { webcrypto } from 'node:crypto';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { AUTENTICACION } from '../auth/autenticacion.token';
import { ServicioAutenticacion, DatosRegistro } from '../auth/autenticacion.model';
import { MovimientoService } from './movimiento.service';
import { FacturaService } from './factura.service';

const ANA: DatosRegistro = {
  nombre: 'Ana Pérez',
  email: 'ana@ejemplo.com',
  fechaNacimiento: '2000-05-20',
  password: 'clave-segura-ana',
};

const LUIS: DatosRegistro = {
  nombre: 'Luis García',
  email: 'luis@ejemplo.com',
  fechaNacimiento: '1998-02-11',
  password: 'clave-segura-luis',
};

/** Deja que terminen los efectos que cargan los datos al cambiar de sesión. */
async function esperarCarga(): Promise<void> {
  await new Promise((resolver) => setTimeout(resolver, 0));
}

describe('aislamiento de datos por usuario', () => {
  let auth: ServicioAutenticacion;
  let movimientos: MovimientoService;
  let facturas: FacturaService;

  beforeEach(async () => {
    vi.stubGlobal('crypto', webcrypto);

    localStorage.clear();
    sessionStorage.clear();

    TestBed.configureTestingModule({});

    auth = TestBed.inject(AUTENTICACION);
    movimientos = TestBed.inject(MovimientoService);
    facturas = TestBed.inject(FacturaService);

    // Creamos dos cuentas nuevas, sin iniciar sesión.
    await auth.registrar(ANA);
    await auth.registrar(LUIS);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    localStorage.clear();
    sessionStorage.clear();
  });

  async function entrar(usuario: DatosRegistro): Promise<void> {
    await auth.iniciarSesion(usuario.email, usuario.password);
    await esperarCarga();
  }

  async function salir(): Promise<void> {
    auth.cerrarSesion();
    await esperarCarga();
  }

  it('cada usuario nuevo empieza sin movimientos ni facturas y sus datos están aislados', async () => {
    // Ana inicia sesión: su cuenta nueva empieza vacía.
    await entrar(ANA);

    expect(movimientos.movimientos().length).toBe(0);
    expect(facturas.facturas().length).toBe(0);

    // Ana añade sus propios datos.
    movimientos.agregarMovimiento({
      concepto: 'Proyecto privado de Ana',
      categoria: 'Trabajo',
      fecha: '2026-11-15',
      importe: 500,
      tipo: 'Ingreso',
    });

    facturas.crearFactura({
      cliente: 'Solo de Ana',
      fechaEmision: '2026-11-15',
      fechaVencimiento: '2026-12-15',
      lineas: [
        {
          descripcion: 'Trabajo',
          cantidad: 1,
          precioUnitario: 100,
        },
      ],
      tipoIva: 21,
      aplicaIrpf: false,
    });

    expect(movimientos.movimientos().length).toBe(1);
    expect(movimientos.movimientos()[0].concepto).toBe('Proyecto privado de Ana');
    expect(movimientos.movimientos()[0].ejemplo).toBeUndefined();

    expect(facturas.facturas().length).toBe(1);
    expect(facturas.facturas()[0].cliente).toBe('Solo de Ana');

    // Luis inicia sesión: no debe ver los datos de Ana.
    await salir();
    await entrar(LUIS);

    expect(movimientos.movimientos().length).toBe(0);
    expect(facturas.facturas().length).toBe(0);

    expect(
      movimientos.movimientos().some((m) => m.concepto.includes('Ana'))
    ).toBe(false);

    expect(
      facturas.facturas().some((f) => f.cliente === 'Solo de Ana')
    ).toBe(false);

    // Ana vuelve a entrar y recupera sus propios datos.
    await salir();
    await entrar(ANA);

    expect(movimientos.movimientos().length).toBe(1);
    expect(movimientos.movimientos()[0].concepto).toBe('Proyecto privado de Ana');

    expect(facturas.facturas().length).toBe(1);
    expect(facturas.facturas()[0].cliente).toBe('Solo de Ana');
  });

  it('los datos de cada usuario persisten al cerrar y volver a entrar', async () => {
    // Ana inicia sesión y añade un movimiento.
    await entrar(ANA);

    movimientos.agregarMovimiento({
      concepto: 'Nómina de Ana',
      categoria: 'Trabajo',
      fecha: '2026-11-15',
      importe: 1500,
      tipo: 'Ingreso',
    });

    expect(movimientos.movimientos().length).toBe(1);

    // Cerramos sesión y entra Luis.
    await salir();
    await entrar(LUIS);

    // Luis empieza vacío y no ve los datos de Ana.
    expect(movimientos.movimientos().length).toBe(0);

    expect(
      movimientos.movimientos().some((m) => m.concepto === 'Nómina de Ana')
    ).toBe(false);

    // Luis añade su propio movimiento.
    movimientos.agregarMovimiento({
      concepto: 'Trabajo de Luis',
      categoria: 'Trabajo',
      fecha: '2026-11-16',
      importe: 1200,
      tipo: 'Ingreso',
    });

    expect(movimientos.movimientos().length).toBe(1);

    // Ana vuelve a entrar y recupera solamente su movimiento.
    await salir();
    await entrar(ANA);

    expect(movimientos.movimientos().length).toBe(1);

    expect(
      movimientos.movimientos().some((m) => m.concepto === 'Nómina de Ana')
    ).toBe(true);

    expect(
      movimientos.movimientos().some((m) => m.concepto === 'Trabajo de Luis')
    ).toBe(false);

    // Cada usuario tiene una clave independiente en localStorage.
    expect(
      localStorage.getItem('app.movimientos.ana@ejemplo.com')
    ).not.toBeNull();

    expect(
      localStorage.getItem('app.movimientos.luis@ejemplo.com')
    ).not.toBeNull();
  });

  it('los visitantes siguen recibiendo los datos de demostración', async () => {
    // Sin sesión, se utilizan los datos demo.
    expect(auth.sesion()).toBeNull();

    expect(movimientos.movimientos().length).toBe(5);
    expect(facturas.facturas().length).toBe(4);

    // Los movimientos demo no se guardan como datos de una cuenta.
    expect(
      localStorage.getItem('app.movimientos.demo@contalite.local')
    ).toBeNull();

    expect(
      localStorage.getItem('app.facturas.demo@contalite.local')
    ).toBeNull();
  });
});
