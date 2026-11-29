
import { Injectable, effect, inject, signal } from '@angular/core';
import { AUTENTICACION } from '../auth/autenticacion.token';
import { Presupuesto } from '../interfaces/presupuesto.interface';
import { DEMO_EMAIL, MovimientoService } from './movimiento.service';

/** Presupuestos de demostración para los visitantes. */
const PRESUPUESTOS_DEMO: Presupuesto[] = [
  {
    id: 1,
    categoria: 'Alimentación',
    limite: 300,
    mes: '2026-11'
  },
  {
    id: 2,
    categoria: 'Vivienda',
    limite: 700,
    mes: '2026-11'
  },
  {
    id: 3,
    categoria: 'Transporte',
    limite: 100,
    mes: '2026-11'
  },
  {
    id: 4,
    categoria: 'Ocio',
    limite: 150,
    mes: '2026-11'
  }
];

/**
 * Gestiona los presupuestos mensuales de cada usuario.
 *
 * Los visitantes pueden consultar los presupuestos de demostración,
 * pero necesitan iniciar sesión para crear, modificar o eliminar.
 *
 * Las cuentas nuevas empiezan sin presupuestos.
 */
@Injectable({
  providedIn: 'root'
})
export class PresupuestoService {

  private readonly auth = inject(AUTENTICACION);
  private readonly movimientoService = inject(MovimientoService);

  /** Caché de presupuestos separados por usuario. */
  private readonly cache = new Map<string, Presupuesto[]>();

  /** Lista de presupuestos del usuario actual. */
  private readonly listaPresupuestos = signal<Presupuesto[]>([]);

  constructor() {
    this.listaPresupuestos.set(this.leerOCrear(this.owner()));

    effect(() => {
      this.listaPresupuestos.set(this.leerOCrear(this.owner()));
    });
  }

  /** Devuelve los presupuestos actuales como señal de solo lectura. */
  readonly presupuestos = this.listaPresupuestos.asReadonly();

  /**
   * Normaliza un texto para comparar categorías.
   * Ignora mayúsculas, minúsculas y tildes.
   */
  private normalizar(texto: string): string {
    return texto
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .trim()
      .toLowerCase();
  }

  /** Calcula el gasto de una categoría durante un mes. */
  calcularGasto(categoria: string, mes: string): number {
    return this.movimientoService.movimientos()
      .filter(movimiento =>
        movimiento.tipo === 'Gasto' &&
        this.normalizar(movimiento.categoria) === this.normalizar(categoria) &&
        movimiento.fecha.startsWith(mes)
      )
      .reduce(
        (total, movimiento) => total + movimiento.importe,
        0
      );
  }

  /**
   * Añade un presupuesto.
   * Devuelve false si no hay sesión o ya existe uno
   * para esa categoría y mes.
   */
  agregarPresupuesto(datos: Omit<Presupuesto, 'id'>): boolean {
    if (!this.auth.sesion()) {
      return false;
    }

    const categoria = datos.categoria.trim();

    if (
      !categoria ||
      !Number.isFinite(datos.limite) ||
      datos.limite <= 0 ||
      !/^\d{4}-\d{2}$/.test(datos.mes)
    ) {
      return false;
    }

    const actual = this.listaPresupuestos();

    const duplicado = actual.some(
      p =>
        this.normalizar(p.categoria) === this.normalizar(categoria) &&
        p.mes === datos.mes
    );

    if (duplicado) {
      return false;
    }

    const nuevo: Presupuesto = {
      ...datos,
      categoria,
      id: actual.length > 0
        ? Math.max(...actual.map(p => p.id)) + 1
        : 1
    };

    this.guardar([...actual, nuevo]);

    return true;
  }

  /** Modifica un presupuesto existente. */
  actualizarPresupuesto(
    id: number,
    cambios: Omit<Presupuesto, 'id'>
  ): boolean {
    if (!this.auth.sesion()) {
      return false;
    }

    const categoria = cambios.categoria.trim();

    if (
      !categoria ||
      !Number.isFinite(cambios.limite) ||
      cambios.limite <= 0 ||
      !/^\d{4}-\d{2}$/.test(cambios.mes)
    ) {
      return false;
    }

    const actual = this.listaPresupuestos();

    const duplicado = actual.some(
      p =>
        p.id !== id &&
        this.normalizar(p.categoria) === this.normalizar(categoria) &&
        p.mes === cambios.mes
    );

    if (duplicado) {
      return false;
    }

    const existe = actual.some(p => p.id === id);

    if (!existe) {
      return false;
    }

    const actualizados = actual.map(p =>
      p.id === id
        ? { ...cambios, categoria, id }
        : p
    );

    this.guardar(actualizados);

    return true;
  }

  /** Elimina un presupuesto por su identificador. */
  eliminarPresupuesto(id: number): boolean {
    if (!this.auth.sesion()) {
      return false;
    }

    const actual = this.listaPresupuestos();

    if (!actual.some(p => p.id === id)) {
      return false;
    }

    this.guardar(
      actual.filter(p => p.id !== id)
    );

    return true;
  }

  /** Devuelve el correo del usuario actual o el de demostración. */
  private owner(): string {
    return this.auth.sesion()?.email ?? DEMO_EMAIL;
  }

  /** Clave de almacenamiento para cada usuario. */
  private clave(email: string): string {
    return `app.presupuestos.${email}`;
  }

  /**
   * Recupera los presupuestos guardados.
   *
   * Visitantes: reciben los presupuestos de demostración.
   * Usuarios nuevos: empiezan con una lista vacía.
   * Usuarios existentes: recuperan sus presupuestos guardados.
   */
  private leerOCrear(email: string): Presupuesto[] {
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
        datos = PRESUPUESTOS_DEMO.map(p => ({ ...p }));
      } else {
        datos = [];

        try {
          localStorage.setItem(
            this.clave(email),
            JSON.stringify(datos)
          );
        } catch {
          // Se mantienen en memoria si localStorage no está disponible.
        }
      }
    }

    const lista = datos as Presupuesto[];

    this.cache.set(email, lista);

    return lista;
  }

  /** Actualiza la lista y guarda los datos del usuario actual. */
  private guardar(lista: Presupuesto[]): void {
    const email = this.owner();

    this.cache.set(email, lista);
    this.listaPresupuestos.set(lista);

    if (email !== DEMO_EMAIL) {
      try {
        localStorage.setItem(
          this.clave(email),
          JSON.stringify(lista)
        );
      } catch {
        // Se mantienen los cambios en memoria.
      }
    }
  }
}
