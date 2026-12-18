// Regra do ADR-003: o domínio é TypeScript puro, sem Angular, three.js nem navegador.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

// O builder do Angular não oferece import.meta.glob; lemos os arquivos pelo fs do Node.
const raiz = join(process.cwd(), 'src', 'dominio');
const listar = (dir: string): string[] =>
  readdirSync(dir).flatMap(n => (statSync(join(dir, n)).isDirectory() ? listar(join(dir, n)) : [join(dir, n)]));
const fontes: Record<string, string> = Object.fromEntries(
  listar(raiz).filter(f => f.endsWith('.ts')).map(f => [f.slice(raiz.length), readFileSync(f, 'utf8')]),
);

describe('regra sem framework', () => {
  const arquivos = Object.entries(fontes).filter(([caminho]) => !caminho.endsWith('.spec.ts') && !caminho.includes('/testes/') && !caminho.endsWith('auxiliar.ts'));

  it('encontra os arquivos do domínio', () => {
    expect(arquivos.length).toBeGreaterThan(10);
  });

  it.each(arquivos)('%s não depende de Angular, three.js nem do navegador', (_caminho, codigo) => {
    const semComentarios = codigo.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');
    expect(semComentarios).not.toMatch(/from\s+['"]@angular/);
    expect(semComentarios).not.toMatch(/from\s+['"]three/);
    expect(semComentarios).not.toMatch(/\bwindow\./);
    expect(semComentarios).not.toMatch(/\bdocument\./);
    expect(semComentarios).not.toMatch(/\blocalStorage\b/);
  });
});
