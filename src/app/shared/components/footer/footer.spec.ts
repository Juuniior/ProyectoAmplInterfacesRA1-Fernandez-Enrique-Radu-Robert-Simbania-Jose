
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { Footer } from './footer';

describe('Footer', () => {
  let component: Footer;
  let fixture: ComponentFixture<Footer>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Footer],
      providers: [provideRouter([])],
    }).compileComponents();

    fixture = TestBed.createComponent(Footer);
    component = fixture.componentInstance;

    fixture.detectChanges();
    await fixture.whenStable();
  });

  it('debe crear el componente', () => {
    expect(component).toBeTruthy();
  });

  it('debe mostrar las cuatro columnas del footer', () => {
    const contenido = fixture.nativeElement.textContent;

    expect(contenido).toContain('ContaLite');
    expect(contenido).toContain('Gestión');
    expect(contenido).toContain('Ayuda');
    expect(contenido).toContain('Información');
  });

  it('debe contener enlaces a las páginas principales', () => {
    const enlaces = fixture.nativeElement.querySelectorAll('a[routerLink]');

    const rutas = Array.from(enlaces).map(
      (enlace: any) => enlace.getAttribute('routerLink')
    );

    expect(rutas).toContain('/home');
    expect(rutas).toContain('/movimientos');
    expect(rutas).toContain('/facturas');
    expect(rutas).toContain('/informes');
  });
});
