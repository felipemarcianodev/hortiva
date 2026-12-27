# Hortiva no celular e no tablet, pelo Wi-Fi

Com o computador ligado, o Hortiva abre em qualquer aparelho da casa ligado no mesmo Wi-Fi. Nada vai para a internet. O acesso já vem ligado quando o `docker/preparar-env.sh` cria o `.env`. A decisão está na ADR-011.

## Ligar

Rode em casa: o acesso abre na rede em que o computador estiver. Só é preciso se o `.env` já existia, se o acesso foi desligado ou se o endereço do computador mudou.

1. **Reserve o endereço no roteador.** Na página do roteador, procure por "reserva de DHCP" ou "IP fixo" e prenda o endereço atual ao computador. Sem isso, o endereço pode mudar, e o certificado teria de ser instalado de novo.
2. Na raiz do repositório:

   ```bash
   bash docker/wifi.sh ligar
   docker compose up -d --build
   ```

   O script descobre o endereço do computador na rede e mostra o que abrir no aparelho. Se ele escolher o endereço errado, informe o certo: `bash docker/wifi.sh ligar 192.168.0.10`.

## Em cada aparelho, uma vez

1. No mesmo Wi-Fi, abra `http://ENDEREÇO:4212`, com o endereço que o script mostrou.
2. Baixe o certificado e instale, seguindo a própria página.
3. Nos detalhes do certificado instalado, confira a impressão digital SHA-256 com a que o script mostrou no computador. Se for diferente, alguém na rede trocou o arquivo: remova o certificado e não continue.
4. Toque em **Abrir o Hortiva**, em `https://ENDEREÇO:4211`, e entre com o mesmo login do computador.
5. Se quiser, use **Adicionar à tela inicial** no menu do navegador.

No Android, use o Chrome. No iPhone e no iPad, use o Safari. O Android passa a avisar que a rede pode ser monitorada: é o aviso padrão para qualquer certificado instalado à mão.

## No dia a dia

- O computador precisa estar ligado e com o Docker no ar. Sem ele, o aparelho abre a cópia local e envia as mudanças quando a conexão voltar.
- Se o mesmo projeto for mudado em dois aparelhos, o Hortiva avisa sobre o conflito e pergunta qual versão fica.
- Depois de atualizar o código, rode `docker compose up -d --build` de novo: o celular usa uma cópia do site feita nessa hora (`docs/rodar-e-publicar.md`). Em seguida, feche e abra o app no aparelho.

## Não abriu

- **O endereço não responde:** confira se o aparelho está no Wi-Fi principal. Rede de convidados costuma isolar os aparelhos.
- **O celular abre, mas sem os projetos novos:** o Hortiva pode ter subido no outro Docker da máquina. Veja `docs/rodar-e-publicar.md`.
- **O container `hortiva-wifi` não sobe:** o endereço do computador mudou. Rode `bash docker/wifi.sh ligar` e suba de novo.
- **Aviso de site não seguro:** falta instalar o certificado. No iPhone e no iPad, falta também ligar a confiança em **Ajustes > Geral > Sobre > Certificados Confiáveis**.

## Desligar

```bash
bash docker/wifi.sh desligar
```

Nos aparelhos, dá para remover o certificado "Hortiva em casa" nas configurações.

## Segurança

- Use só no Wi-Fi de casa, com senha. Como o acesso vem ligado, desligue antes de levar o computador para outra rede: ela pode usar o mesmo endereço. Nunca crie um redirecionamento de porta no roteador para o Hortiva.
- Troque a senha sorteada na primeira entrada e saia da conta antes de emprestar um aparelho.
- Ao sair da conta, a cópia local continua guardada no aparelho, sem abrir para outra pessoa pelo app. Para apagá-la de vez, limpe os dados do site no navegador.
- Alguém no Wi-Fi que saiba o seu usuário pode errar a senha de propósito e bloquear o seu login por até 15 minutos. Se acontecer, desligue o acesso e desbloqueie o usuário na administração do Keycloak, no computador.
- Pelo Wi-Fi, a administração do Keycloak e o MCP não respondem. Eles só funcionam no computador.
