import { ComponentFixture, TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { FilaMes } from '../../../core/utils/calculos-informe';
import { GraficoMensual } from './grafico-mensual';

const MESES: FilaMes[] = [
  { mes: '2026-09', etiqueta: 'sep 26', ingresos: 0, gastos: 0 },
  { mes: '2026-10', etiqueta: 'oct 26', ingresos: 1399.2, gastos: 15 },
  { mes: '2026-11', etiqueta: 'nov 26', ingresos: 2000, gastos: 735 },
];

describe('GraficoMensual', () => {
  let fixture: ComponentFixture<GraficoMensual>;
  let componente: GraficoMensual;
  const html = () => fixture.nativeElement as HTMLElement;
  const normal = (t: string | null | undefined) =>
    (t ?? '').replace(/ /g, ' ').replace(/\s+/g, ' ').trim();

  async function poner(meses: FilaMes[]) {
    fixture.componentRef.setInput('meses', meses);
    fixture.detectChanges();
    await fixture.whenStable();
  }

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [GraficoMensual] }).compileComponents();
    fixture = TestBed.createComponent(GraficoMensual);
    componente = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('sin datos no falla y lo indica', () => {
    expect(componente.meses).toEqual([]);
    expect(componente.grupos).toEqual([]);
    expect(html().querySelector('svg')?.getAttribute('aria-label')).toBe('Sin datos');
  });

  it('dibuja un grupo y una etiqueta por mes', async () => {
    await poner(MESES);
    expect(html().querySelectorAll('.grafico__grupo')).toHaveLength(3);
    const etiquetas = Array.from(html().querySelectorAll('.grafico__mes')).map((t) =>
      normal(t.textContent),
    );
    expect(etiquetas).toEqual(['sep 26', 'oct 26', 'nov 26']);
  });

  it('el eje Y llega a un valor redondo por encima del máximo', async () => {
    await poner(MESES);
    expect(componente.paso).toBe(500);
    expect(componente.techo).toBe(2000);
    expect(componente.marcas.map((m) => m.texto)).toEqual([
      '0 €',
      '500 €',
      '1 mil €',
      '1,5 mil €',
      '2 mil €',
    ]);
  });

  it('la barra más alta ocupa todo el alto y un mes a cero no tiene barra', async () => {
    await poner(MESES);
    const [septiembre, , noviembre] = componente.grupos;
    expect(noviembre.ingreso.y).toBeCloseTo(componente.margen.arriba, 5);
    expect(noviembre.gasto.alto).toBeLessThan(noviembre.ingreso.alto);
    expect(septiembre.ingreso.alto).toBe(0);
  });

  it('cada mes tiene un <title> con su detalle, que el navegador muestra al pasar el ratón', async () => {
    await poner(MESES);
    const titulo = html().querySelectorAll('.grafico__grupo title')[2];
    const texto = (titulo.textContent ?? '').replace(/\u00a0/g, ' ');
    expect(texto).toContain('nov 26');
    expect(texto).toContain('Gastos: 735,00 €');
    expect(texto).toContain('Saldo: 1265,00 €');
  });

  it('dibuja las barras como rectángulos con el alto calculado', async () => {
    await poner(MESES);
    const barra = html().querySelectorAll('.grafico__barra--gasto')[2];
    const { gasto } = componente.grupos[2];
    expect(Number(barra.getAttribute('height'))).toBeCloseTo(gasto.alto, 5);
    expect(Number(barra.getAttribute('y'))).toBeCloseTo(componente.base - gasto.alto, 5);
  });

  it('incluye una tabla accesible con los mismos datos', async () => {
    await poner(MESES);
    const filas = html().querySelectorAll('.grafico__tabla tbody tr');
    expect(filas).toHaveLength(3);
    const celdas = Array.from(filas[1].children).map((c) => normal(c.textContent));
    expect(celdas).toEqual(['oct 26', '1399,20 €', '15,00 €', '1384,20 €']);
  });
});
