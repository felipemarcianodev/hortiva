import { ChangeDetectionStrategy, Component, HostListener, computed, inject, viewChild } from '@angular/core';
import { circuitoDaAgua, resumoDoCircuito } from '../../../dominio';
import { CenaComponent } from './cena/cena';
import { ProjetoStore } from '../../nucleo/servicos/projeto.store';
import { BarraEscolhaComponent } from './painel/barra-escolha';
import { GuiaMontagemComponent } from './montagem/guia-montagem';
import { DialogoConfirmacaoComponent } from '../../compartilhado/componentes/dialogo-confirmacao/dialogo-confirmacao';
import { IndicadorSalvamentoComponent } from './painel/indicador-salvamento';
import { MenuContextoComponent } from './painel/menu-contexto';
import { PainelComponent } from './painel/painel';
import { CabecalhoAbasComponent } from '../../layout/cabecalho-abas/cabecalho-abas';
import { AjustesSelecaoComponent } from './ajustes/ajustes-selecao';

/** Tela do simulador: painel lateral e 3D (no celular, o 3D em cima e o painel embaixo). */
@Component({
  selector: 'app-simulador',
  imports: [CabecalhoAbasComponent, CenaComponent, PainelComponent, MenuContextoComponent, BarraEscolhaComponent, DialogoConfirmacaoComponent, IndicadorSalvamentoComponent, AjustesSelecaoComponent, GuiaMontagemComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './simulador.html',
})
export class Simulador {
  protected readonly store = inject(ProjetoStore);
  private readonly cena = viewChild(CenaComponent);

  /** Com a animação ligada, diz se a água corre ou por que está parada. */
  protected readonly textoDaAgua = computed(() => {
    if (!this.store.opcoes().animar) return '';
    const p = this.store.normalizado();
    const c = circuitoDaAgua(p);
    // Sem cano, não há circuito: a faixa só taparia a vista.
    if (!p.objs.some(o => o.type === 'cano')) return '';
    return resumoDoCircuito(p, c);
  });

  protected readonly vistas: Array<{ v: 'iso' | 'top' | 'front' | 'sel'; rotulo: string }> = [
    { v: 'iso', rotulo: '3D' }, { v: 'top', rotulo: 'De cima' }, { v: 'front', rotulo: 'De frente' }, { v: 'sel', rotulo: 'Peça' },
  ];

  protected readonly atalhos: Array<{ tecla: string; faz: string }> = [
    { tecla: 'Setas', faz: 'Movem a peça 5 cm (Shift: 1 cm, Alt: 25 cm)' },
    { tecla: 'Page Up / Page Down', faz: 'Sobem e descem a peça' },
    { tecla: 'R', faz: 'Gira a peça' },
    { tecla: 'F', faz: 'Leva a câmera até a peça' },
    { tecla: 'Ctrl+D', faz: 'Duplica a peça' },
    { tecla: 'Delete', faz: 'Exclui a peça (o aviso tem Desfazer)' },
    { tecla: 'Ctrl+Z / Ctrl+Y', faz: 'Desfaz e refaz' },
    { tecla: 'Esc', faz: 'Fecha o menu ou tira a seleção' },
    { tecla: 'Arrastar + Alt / Shift', faz: 'Grade de 1 cm / 10 cm no arraste' },
    { tecla: 'Duplo clique', faz: 'Leva a câmera até a peça' },
    { tecla: 'Mouse na área vazia', faz: 'Gira a vista' },
    { tecla: 'Ctrl + arrastar', faz: 'Arrasta a tela com o mouse (ou use o botão direito)' },
    { tecla: 'Clique direito', faz: 'Abre o menu da peça ou da parede' },
    { tecla: 'Um dedo', faz: 'Arrasta a tela' },
    { tecla: 'Dois dedos', faz: 'Deslizar ou torcer gira a vista; abrir ou fechar dá zoom' },
    { tecla: 'Botão Girar vista', faz: 'No celular: ligado, um dedo gira e dois arrastam' },
  ];

  protected vista(v: 'iso' | 'top' | 'front' | 'sel'): void { this.cena()?.definirVista(v); }

  constructor() { this.store.iniciarSincronizacao(); }

  @HostListener('document:keydown', ['$event'])
  protected aoTeclar(e: KeyboardEvent): void {
    const alvo = (e.target as HTMLElement | null)?.tagName ?? '';
    // Com os ajustes da seleção abertos, o Esc só fecha os ajustes.
    if (e.key === 'Escape' && document.querySelector('[data-testid=ajustes-selecao]')) return;
    // Com o passo a passo aberto, os atalhos do 3D não valem.
    if (this.store.montagemDe()) { if (e.key === 'Escape') this.store.abrirMontagem(null); return; }
    // Botões e links tratam as setas e o Enter do próprio jeito; o resto dos atalhos vale com eles focados.
    const emBotao = /^(BUTTON|A)$/.test(alvo) && /^(Enter| )$/.test(e.key);
    if (emBotao) return;
    this.store.aoTeclar(e, /INPUT|TEXTAREA|SELECT/.test(alvo));
  }
}
