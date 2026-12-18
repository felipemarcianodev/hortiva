import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { carregarProjeto, calcular, itensDeCompra, resumir } from '../index';

/**
 * Projetos reais do Felipe, guardados só nesta máquina em `testes/local/` (fora do Git, porque o
 * repositório é público). Mesmo gabarito do protótipo; sem a pasta (no CI, por exemplo), nada roda.
 * Para incluir um projeto: salvar o JSON em `testes/local/fixtures/<nome>.json` e rodar
 * `node ferramentas/gabarito/gerar.mjs`.
 */
const dir = join(process.cwd(), 'src', 'dominio', 'testes', 'local');
const lerJson = (arq: string) => JSON.parse(readFileSync(arq, 'utf8'));
const casos: [string, unknown, any][] = existsSync(join(dir, 'fixtures'))
  ? readdirSync(join(dir, 'fixtures'))
      .filter(f => f.endsWith('.json') && existsSync(join(dir, 'gabaritos', f)))
      .map(f => [f.replace(/\.json$/, ''), lerJson(join(dir, 'fixtures', f)), lerJson(join(dir, 'gabaritos', f))])
  : [];
const arred = (v: number): number => Math.round(v * 1e4) / 1e4;

describe.skipIf(casos.length === 0)('gabarito do protótipo nos projetos locais', () => {
  describe.each(casos)('%s', (_nome, fixture, gabarito) => {
    it('resumo do cálculo igual ao do protótipo', () => {
      expect(resumir(calcular(carregarProjeto(fixture)))).toEqual(gabarito);
    });

    it('itens de compra iguais aos do protótipo', () => {
      const itens = itensDeCompra(calcular(carregarProjeto(fixture))).map(i => ({
        key: i.key, name: i.name, qty: arred(i.qty), unit: i.unit, detail: i.detail,
      }));
      expect(itens).toEqual(gabarito.compras);
    });
  });
});
