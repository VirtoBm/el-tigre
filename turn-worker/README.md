# TURN do multiplayer (Cloudflare)

O multiplayer liga os aparelhos direto (WebRTC). Redes de empresa e escola costumam bloquear isso. Com este Worker, quando a ligação direta não passa, o jogo usa o relay TURN da Cloudflare em `turns:turn.cloudflare.com:443`, que para o firewall parece HTTPS comum.

## Jeito usado: Metered com credencial fixa
O jogo usa a credencial fixa do app *eltigre* (`NET_TURN_STATIC` em `src/00-net-rules.js`, servidores `global.relay.metered.ca`). Para trocar, crie outra credencial no painel do Metered e atualize usuário e senha ali.

## Opção: Metered com link de credenciais (sem Worker)
1. Crie a conta grátis em <https://metered.ca/stun-turn> e um app de TURN.
2. Copie o link de credenciais (`https://<app>.metered.live/api/v1/turn/credentials?apiKey=…`). Essa chave só gera senhas temporárias de relay, então pode ficar no jogo.
3. Coloque o link em `NET_TURN_URL` (`src/00-net-rules.js`) e rode `npm run build`.

## Alternativa: Cloudflare (com este Worker)
1. No painel da Cloudflare: **Realtime → TURN Server → Create** (ou *TURN Keys → Create key*). Anote o **Turn Token ID** e o **API Token** (o token só aparece uma vez).
2. **Workers & Pages → Create → Worker**, nome `el-tigre-turn`. Em *Edit code*, cole o conteúdo de `worker.js` e clique em *Deploy*.
3. No Worker: **Settings → Variables and Secrets → Add**, tipo *Secret*:
   - `TURN_KEY_ID` = o Turn Token ID
   - `TURN_KEY_API_TOKEN` = o API Token
4. Abra a URL do Worker (`https://el-tigre-turn.<sua-conta>.workers.dev`): deve aparecer um JSON com `iceServers`.
5. Coloque essa URL em `NET_TURN_URL` (`src/00-net-rules.js`) e rode `npm run build`.

Para testar outra URL sem rebuild: `?turnUrl=https://…` na página do jogo. Sem URL (ou se o Worker falhar) o jogo segue com os servidores padrão do PeerJS.
