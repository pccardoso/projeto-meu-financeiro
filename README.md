# Meu controle

Controle de gastos pessoal para usar no celular, tablet e computador: resumo do mês, extrato, calendário de vencimentos, cartões e contas, limites por categoria e metas de economia. NestJS 11 + TypeORM + PostgreSQL na API, Vue 3 + Vite no app.
Em produção é um container só: o Nest serve a API em `/api` e o app na raiz.

> **Seus dados não vão para o Git.** O `.env` (segredos e o primeiro usuário) e o `api/seed/dados.json` (salário, reserva e contas) estão no `.gitignore`.
> O repositório traz só `api/seed/dados.exemplo.json`, com valores fictícios.

## Subir com Docker

```bash
cp .env.example .env    # preencha USUARIO_*, JWT_SECRET e DB_SENHA
docker compose up -d --build
```

Na primeira subida, com o banco vazio, as migrations rodam e os dados iniciais são carregados: `api/seed/dados.json` se existir, senão `api/seed/dados.exemplo.json`. Depois disso esses arquivos não são mais lidos.

O login é por e-mail e senha. A migration `1767300000000-usuario` cria o primeiro usuário com `USUARIO_NOME`, `USUARIO_EMAIL` e `USUARIO_SENHA` do `.env`, e a senha é gravada só como hash (scrypt). Depois troque a senha, o nome, o e-mail e a foto em **Ajustes**. Trocar a senha encerra as sessões nos outros aparelhos.

**Precisa de HTTPS** (Nginx, Traefik, Caddy ou o da própria hospedagem). O login usa cookie seguro e o celular só instala o app com HTTPS.
Para testar por `http://IP:3000` em casa, use `COOKIE_SECURE=false` e `PROXIES=0`.

## Subir em uma hospedagem (Railway, Render, Fly, Coolify...)

Aponte para o `Dockerfile`, crie um PostgreSQL e defina `DATABASE_URL`, `JWT_SECRET`, `USUARIO_EMAIL`, `USUARIO_SENHA` e, se quiser, `USUARIO_NOME`.
A porta vem de `PORT`. Se o banco exigir SSL, use `DB_SSL=true`. Se o certificado do banco for autoassinado, use também `DB_SSL_VERIFICAR=false`.

## Avisos no celular

O app manda avisos pelo **Web Push** do próprio navegador, sem Firebase nem conta extra:

- **Fim do dia:** quanto saiu hoje, o que vence amanhã e limites estourados.
- **Domingo:** a semana no dia a dia, comparada com a anterior.
- **Dia 1:** como o mês anterior fechou.
- **Cartões e contas (dia sim, dia não, às 8h):** quanto cada cartão ou conta já soma no mês, faturas que vencem nos próximos 3 dias e limites a partir de 80%. Esse horário é fixo; se o servidor estiver fora do ar às 8h, o aviso sai assim que ele voltar, até o meio-dia.

Para ligar, gere as chaves uma vez com `npx web-push generate-vapid-keys` e defina `VAPID_PUBLICA`, `VAPID_PRIVADA` e `VAPID_CONTATO` (`mailto:voce@exemplo.com`). Depois, em **Ajustes > Avisos no celular**, toque em *Ligar avisos neste aparelho* e escolha os avisos e o horário. `FUSO` (padrão `America/Fortaleza`) define o "hoje" e a hora dos avisos.

Precisa de HTTPS (ou `localhost`). No iPhone, os avisos só funcionam com o app instalado na tela de início (iOS 16.4 ou mais novo). Não troque as chaves depois de ligar: os aparelhos inscritos param de receber e precisam ligar de novo.

## Pôr no celular

Abra o endereço no navegador e escolha **Adicionar à tela de início** (Android: menu do Chrome. iPhone: Compartilhar, no Safari).

## Desenvolver

```bash
cd api && npm i && npm run start:dev   # lê o .env da raiz; precisa de DATABASE_URL
cd web && npm i && npm run dev         # http://localhost:5173, com proxy para a API
cd api && npm test                     # cálculos (o teste da planilha só roda se existir seed/dados.json)
```

Em desenvolvimento, use `COOKIE_SECURE=false`.

## Como os dados funcionam

- Dinheiro é inteiro em centavos. Mês é texto `AAAA-MM`.
- **Fixa:** mudar o valor "em diante" encerra a antiga e cria outra, então os meses passados não mudam. Um mês diferente vira um registro em `fixa_ajuste`.
- **Parcelada:** guarda uma vez só (`mes_ref` + `parcela` de `total`). O número da parcela em cada mês é calculado.
- **Previsão do guardado:** soma as sobras a partir do valor informado. No mês atual e nos futuros, usa o maior entre os gastos lançados e a estimativa.

## Cópia de segurança

Ajustes > **Baixar cópia dos dados** gera um `dados.json`. Para restaurar, salve-o como `api/seed/dados.json` e suba com o banco vazio.
