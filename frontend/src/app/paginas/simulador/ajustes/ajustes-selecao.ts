import { ChangeDetectionStrategy, Component, ElementRef, HostListener, inject, signal } from '@angular/core';
import { PreferenciasService } from '../../../nucleo/servicos/preferencias.service';
import { CORES_DE_SELECAO, type EspessuraDoContorno } from '../cena/estados';

/** Botão ⚙ da barra do 3D: cor e espessura do contorno da peça selecionada (preferência guardada no navegador). */
@Component({
  selector: 'app-ajustes-selecao',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <button type="button" class="chip" data-testid="abrir-ajustes" [attr.aria-expanded]="aberto()" aria-controls="ajustes-selecao"
      title="Ajustes da seleção" (click)="aberto.set(!aberto())"><span aria-hidden="true">⚙</span><span class="lg">Seleção</span></button>
    @if (aberto()) {
      <div class="ajustes" id="ajustes-selecao" role="dialog" aria-label="Aparência da seleção" data-testid="ajustes-selecao">
        <h4>Cor da peça selecionada</h4>
        <div class="cores">
          @for (c of cores; track c.cor) {
            <button type="button" class="cor" [style.background]="c.cor" [attr.aria-pressed]="prefs.selecao().cor === c.cor"
              [attr.aria-label]="c.nome" [title]="c.nome" [attr.data-cor]="c.cor" (click)="prefs.alterarSelecao({ cor: c.cor })"></button>
          }
          <label class="livre" title="Outra cor">
            <input type="color" data-testid="cor-livre" [value]="prefs.selecao().cor" (input)="corLivre($event)" aria-label="Outra cor">
          </label>
        </div>
        <h4>Contorno</h4>
        <div class="contornos" role="radiogroup" aria-label="Espessura do contorno">
          @for (e of espessuras; track e.v) {
            <button type="button" role="radio" [attr.aria-checked]="prefs.selecao().contorno === e.v" [attr.data-contorno]="e.v"
              (click)="prefs.alterarSelecao({ contorno: e.v })">{{ e.rotulo }}</button>
          }
        </div>
        <button type="button" class="restaurar" (click)="prefs.restaurarPadrao()">Restaurar o padrão</button>
      </div>
    }
  `,
  styles: [':host { position: relative; display: block; }'],
})
export class AjustesSelecaoComponent {
  protected readonly prefs = inject(PreferenciasService);
  private readonly el = inject(ElementRef<HTMLElement>);
  protected readonly aberto = signal(false);
  protected readonly cores = CORES_DE_SELECAO;
  protected readonly espessuras: Array<{ v: EspessuraDoContorno; rotulo: string }> = [
    { v: 'fino', rotulo: 'Fino' }, { v: 'medio', rotulo: 'Médio' }, { v: 'forte', rotulo: 'Forte' },
  ];

  protected corLivre(e: Event): void { this.prefs.alterarSelecao({ cor: (e.target as HTMLInputElement).value }); }

  @HostListener('document:keydown.escape')
  protected aoEsc(): void { this.aberto.set(false); }

  @HostListener('document:pointerdown', ['$event'])
  protected aoTocarFora(e: Event): void {
    if (this.aberto() && !this.el.nativeElement.contains(e.target as Node)) this.aberto.set(false);
  }
}
