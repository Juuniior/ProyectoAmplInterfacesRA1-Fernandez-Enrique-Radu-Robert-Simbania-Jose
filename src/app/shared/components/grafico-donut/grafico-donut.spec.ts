import { ComponentFixture, TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { GraficoDonut, SegmentoDonut } from './grafico-donut';

const SEGMENTOS: SegmentoDonut[] = [
  { etiqueta: 'Vivienda', importe: 650, color: '#257de0' },
  { etiqueta: 'Alimentación', importe: 350, color: '#f47230' },
];

describe('GraficoDonut', () => {
  let fixture: ComponentFixture<GraficoDonut>;
  let componente: GraficoDonut;
  const html = () => fixture.nativeElement as HTMLElement;
  const normal = (t: string | null | undefined) => (t ?? '').replace(/ /g, ' ');

  async function poner(entradas: Record<string, unknown>) {
    for (const [nombre, valor] of Object.entries(entradas)) {
      fixture.componentRef.setInput(nombre, valor);
    }
    fixture.detectChanges();
    await fixture.whenStable();
  }

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [GraficoDonut] }).compileComponents();
    fixture = TestBed.createComponent(GraficoDonut);
    componente = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('tiene valores por defecto coherentes', () => {
    expect(componente.segmentos).toEqual([]);
    expect(componente.textoCentral).toBe('Total');
    expect(componente.activa).toBeNull();
    expect(componente.arcos).toEqual([]);
    expect(html().querySelector('svg')?.getAttribute('aria-label')).toBe('Sin datos');
  });

  it('dibuja una porción y una fila de leyenda por segmento', async () => {
    await poner({ segmentos: SEGMENTOS });
    expect(html().querySelectorAll('.donut__arco')).toHaveLength(2);
    expect(html().querySelectorAll('.donut__fila')).toHaveLength(2);
  });

  it('muestra el total en el centro y los porcentajes', async () => {
    await poner({ segmentos: SEGMENTOS, textoCentral: 'Gastos' });
    expect(normal(html().querySelector('.donut__total')?.textContent)).toContain('1000,00 €');
    expect(html().querySelector('.donut__subtitulo')?.textContent).toContain('Gastos');
    expect(componente.arcos.map((a) => a.porcentaje)).toEqual([65, 35]);
    expect(normal(html().querySelector('.donut__porcentaje')?.textContent)).toBe('65 %');
  });

  it('cada porción empieza donde acaba la anterior', async () => {
    await poner({ segmentos: SEGMENTOS });
    const [primero, segundo] = componente.arcos;
    const circunferencia = 2 * Math.PI * componente.radio;
    expect(primero.desfase).toBeCloseTo(-0, 5);
    expect(segundo.desfase).toBeCloseTo(-0.65 * circunferencia, 5);
  });

  it('ignora los importes a cero', async () => {
    await poner({ segmentos: [...SEGMENTOS, { etiqueta: 'Ocio', importe: 0, color: '#000' }] });
    expect(componente.arcos).toHaveLength(2);
  });

  it('describe el reparto para lectores de pantalla', async () => {
    await poner({ segmentos: SEGMENTOS });
    expect(normal(html().querySelector('svg')?.getAttribute('aria-label'))).toBe(
      'Reparto: Vivienda 65 %, Alimentación 35 %.',
    );
  });

  it('resalta la porción activa y apaga las demás', async () => {
    await poner({ segmentos: SEGMENTOS, activa: 'Vivienda' });
    const filas = html().querySelectorAll('.donut__fila');
    expect(filas[0].getAttribute('aria-pressed')).toBe('true');
    expect(filas[1].getAttribute('aria-pressed')).toBe('false');
    expect(html().querySelectorAll('.donut__arco')[1].classList).toContain('donut__arco--apagado');
  });

  it('al pulsar la leyenda o una porción emite su etiqueta', async () => {
    const emitido = vi.fn();
    componente.seleccionada.subscribe(emitido);
    await poner({ segmentos: SEGMENTOS });
    (html().querySelectorAll('.donut__fila')[1] as HTMLButtonElement).click();
    html().querySelector('.donut__arco')?.dispatchEvent(new MouseEvent('click'));
    expect(emitido.mock.calls).toEqual([['Alimentación'], ['Vivienda']]);
  });
});
