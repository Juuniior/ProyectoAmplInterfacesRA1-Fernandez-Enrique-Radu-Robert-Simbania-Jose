
/**
 * Representa el presupuesto mensual de una categoría.
 */
export interface Presupuesto {
  id: number;

  /** Categoría de gasto a la que pertenece el presupuesto. */
  categoria: string;

  /** Cantidad máxima que se desea gastar durante el mes. */
  limite: number;

  /** Mes al que corresponde el presupuesto, en formato YYYY-MM. */
  mes: string;
}
