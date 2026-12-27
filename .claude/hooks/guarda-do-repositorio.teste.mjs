import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fezPush, listaLocal, problemaDoComando, problemasDoCommit, valoresDoEnv } from './guarda-do-repositorio.mjs';

const commit = (msg, extra = '') => `git add -A && git commit ${extra}-F - <<'FIM'\n${msg}\nFIM`;

test('push forçado é recusado em todas as formas; push comum e texto que só o cita passam', () => {
  for (const c of ['git push --force', 'git push -f origin main', 'cd x && git push --force-with-lease', 'git push origin +main', 'git -C /x push -uf origin main']) assert.match(problemaDoComando(c), /forçado/, c);
  for (const c of ['git push origin main', 'git push -u origin main', 'grep "git push --force" CLAUDE.md', "cat > a.md <<'E'\ngit push --force\nE\ngit status", 'git push origin feat-force']) assert.equal(problemaDoComando(c), null, c);
});

test('commit com assinatura de IA ou sem hooks é recusado; falar do assunto na mensagem passa', () => {
  assert.match(problemaDoComando(commit('feat(x): y\n\nCo-Authored-By: Alguém <a@b.c>')), /assinatura/);
  assert.match(problemaDoComando(commit('feat(x): y\n\n🤖 Generated with [Ferramenta](x)')), /assinatura/);
  assert.match(problemaDoComando('git commit -m "Co-Authored-By: X"'), /assinatura/);
  assert.match(problemaDoComando('git commit --no-verify -m "x"'), /hooks/);
  assert.match(problemaDoComando(commit('feat(x): y', '-n ')), /hooks/);
  assert.equal(problemaDoComando(commit('chore(ia): hook que recusa linha Co-Authored-By')), null);
  assert.equal(problemaDoComando('git log --grep=Co-Authored-By'), null);
  assert.match(problemaDoComando(commit('feat(x): y'), false), /core\.hooksPath/);
});

test('o lembrete da CI sai só depois de um push de verdade', () => {
  assert.equal(fezPush('git commit -m x && git push origin main'), true);
  assert.equal(fezPush('git push --dry-run'), false);
  assert.equal(fezPush('git log origin/main'), false);
});

test('arquivo proibido, segredo e dado pessoal são apontados sem mostrar o valor', () => {
  const termos = [...valoresDoEnv('HORTIVA_EMAIL=pessoa@exemplo.com\nPOSTGRES_PASSWORD=curta\nHORTIVA_NOME=Nome Comprido\nHORTIVA_WIFI_IP="10.20.30.40"'), ...listaLocal('# nota\nRua das Flores, 10\n').termos];
  assert.equal(termos.length, 3);
  const p = problemasDoCommit([
    { arquivo: '.env', linhas: '' }, { arquivo: 'docs/referencia/projeto-casa.json', linhas: '' }, { arquivo: 'copia.dump', linhas: '' },
    { arquivo: 'docs/a.md', linhas: '+escreva para PESSOA@exemplo.com\n+na rua das flores, 10' }, { arquivo: 'b.md', linhas: '+http://10.20.30.40:4211' },
    { arquivo: 'c.ts', linhas: `+const t = 'ghp_${'a'.repeat(36)}'` }, { arquivo: 'frontend/angular.json', linhas: '+x' },
  ], termos, listaLocal('arquivo:frontend/angular.json').arquivos);
  assert.equal(p.length, 8);
  assert.ok(!p.join('\n').toLowerCase().includes('pessoa@exemplo.com'));
});

test('o que é do repositório passa', () => {
  assert.deepEqual(problemasDoCommit([{ arquivo: '.env.example', linhas: '+POSTGRES_PASSWORD=' }, { arquivo: 'docs/wifi.md', linhas: '+192.168.0.10' }, { arquivo: 'frontend/src/dominio/testes/fixtures/a.json', linhas: '+{}' }]), []);
});
