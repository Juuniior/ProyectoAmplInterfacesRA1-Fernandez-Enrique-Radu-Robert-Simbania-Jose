
import { Injectable, effect, inject, signal } from '@angular/core';
import { AUTENTICACION } from '../auth/autenticacion.token';
import { Movimiento } from '../interfaces/movimiento.interface';

/**
 * Usuario ficticio que se utiliza cuando no hay sesión iniciada.
 * Permite mostrar los datos de demostración a los visitantes.
 */
export const DEMO_EMAIL = 'demo@contalite.local';

/** Movimientos de demostración para los visitantes. */
const MOVIMIENTOS_DEMO: Movimiento[] = [
  {
    id: 1,
    concepto: 'Nómina',
    categoria: 'Trabajo',
    fecha: '2026-11-10',
    importe: 1800,
    tipo: 'Ingreso'
  },
  {
    id: 2,
    concepto: 'Alquiler',
    categoria: 'Vivienda',
    fecha: '2026-11-08',
    importe: 650,
    tipo: 'Gasto'
  },
  {
    id: 3,
    concepto: 'Compra supermercado',
    categoria: 'Alimentación',
    fecha: '2026-11-07',
    importe: 85,
    tipo: 'Gasto'
  },
  {
    id: 4,
    concepto: 'Trabajo extra',
    categoria: 'Otros',
    fecha: '2026-11-05',
    importe: 200,
    tipo: 'Ingreso'
  },
  {
    id: 5,
    concepto: 'Cobro factura F-2026-001 · Estudio Lumen S.L.',
    categoria: 'Trabajo',
    fecha: '2026-10-30',
    importe: 1399.2,
    tipo: 'Ingreso',
    facturaId: 1
  }
];

/**
 * Gestiona los movimientos de cada usuario.
 *
 * Cada cuenta guarda sus movimientos en localStorage,
 * separados por su correo electrónico.
 */
@Injectable({ providedIn: 'root' })
export class MovimientoService {
  private readonly auth = inject(AUTENTICACION);

  /** Caché de movimientos separados por usuario. */
  private readonly cache = new Map<string, Movimiento[]>();

  /** Movimientos visibles del usuario actual. */
  private readonly listaMovimientos = signal<Movimiento[]>([]);

  constructor() {
    this.listaMovimientos.set(this.leerOCrear(this.owner()));

    effect(() => {
      this.listaMovimientos.set(this.leerOCrear(this.owner()));
    });
  }

  /** Devuelve los movimientos actuales como señal de solo lectura. */
  readonly movimientos = this.listaMovimientos.asReadonly();

  /** Añade un movimiento y le asigna un identificador único. */
  agregarMovimiento(movimiento: Omit<Movimiento, 'id'>): void {
    const actual = this.listaMovimientos();

    const nuevoMovimiento: Movimiento = {
      ...movimiento,
      id: actual.length > 0
        ? Math.max(...actual.map(item => item.id)) + 1
        : 1
    };

    this.guardar([...actual, nuevoMovimiento]);
  }

  /** Elimina un movimiento por su identificador. */
  eliminarMovimiento(id: number): void {
    this.guardar(
      this.listaMovimientos().filter(
        movimiento => movimiento.id !== id
      )
    );
  }

  /** Devuelve el correo del usuario actual o el de demostración. */
  private owner(): string {
    return this.auth.sesion()?.email ?? DEMO_EMAIL;
  }

  /** Clave de almacenamiento de cada usuario. */
  private clave(email: string): string {
    return `app.movimientos.${email}`;
  }

  /**
   * Recupera los movimientos de un usuario.
   *
   * Los visitantes reciben los datos de demostración.
   * Las cuentas nuevas empiezan con una lista vacía.
   */
  private leerOCrear(email: string): Movimiento[] {
    const enCache = this.cache.get(email);

    if (enCache) {
      return enCache;
    }

    let datos: unknown = null;

    try {
      const texto = localStorage.getItem(this.clave(email));
      datos = texto ? JSON.parse(texto) : null;
    } catch {
      datos = null;
    }

    if (!Array.isArray(datos)) {
      if (email === DEMO_EMAIL) {
        // Los visitantes ven los movimientos de demostración.
        datos = MOVIMIENTOS_DEMO.map(
          movimiento => ({ ...movimiento })
        );
      } else {
        // Las cuentas nuevas empiezan sin movimientos.
        datos = [];

        try {
          localStorage.setItem(
            this.clave(email),
            JSON.stringify(datos)
          );
        } catch {
          // Si localStorage no está disponible, se usa la memoria.
        }
      }
    }

    const lista = datos as Movimiento[];

    this.cache.set(email, lista);

    return lista;
  }

  /** Actualiza la lista y guarda los datos del usuario actual. */
  private guardar(lista: Movimiento[]): void {
    const email = this.owner();

    this.cache.set(email, lista);
    this.listaMovimientos.set(lista);

    if (email !== DEMO_EMAIL) {
      try {
        localStorage.setItem(
          this.clave(email),
          JSON.stringify(lista)
        );
      } catch {
        // Los cambios se mantienen en memoria.
      }
    }
  }
}
