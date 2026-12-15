# El Tigre - Adventures

Roguelike de ação 3D visto de cima (estilo Hades, visual low-poly inspirado em Tunic) em Montería, Colômbia. A campanha percorre a entrada e o interior arborizado da praça rumo ao portão da escola, com confronto contra El Reyna, uma breve investida do exército e desfecho com a Tia. Zerar essa fase libera a **Fase 2 — Pool Party do Japa**, uma fase aquática na piscina de uma festa, escolhida na **Sala das Fases** do pátio.

## Jogar
Abra `el-tigre-adventures.html` em qualquer navegador moderno (Chrome, Edge, Firefox). Arquivo único, funciona offline.

## Android (APK)
A cada push, o GitHub Actions (`.github/workflows/android.yml`) gera o jogo, empacota num app Android nativo (WebView em tela cheia, na horizontal; a internet só é usada pelo multiplayer) e publica o APK em **Releases** (`android-1.0.N`). Para instalar: abra a Release mais recente no celular, baixe o `.apk` em *Assets*, permita "instalar apps desconhecidos" quando o Android pedir e toque em Instalar. Versões novas instalam por cima e mantêm o progresso.

- No app, o botão **voltar** do Android pausa a partida ou fecha o menu aberto; na tela inicial ele fecha o app. Ao sair do app, o jogo pausa e o som para.
- Em **Configurações → Qualidade gráfica** dá para escolher Leve/Média/Alta (no celular o jogo começa em Média). Leve e Média usam menos pixels e sombras mais simples; as sombras suaves e o desfoque nas bordas da tela ficam só na Alta.
- **Desempenho:** o cenário e os personagens são feitos de muitas pecinhas, e o que mais pesa no celular é o número de chamadas de desenho por quadro. Por isso o jogo junta as peças que não se mexem entre si em poucas malhas coloridas por vértice (fachadas, bancos, barracas, estações do pátio e as partes de cada braço, perna e cabeça dos personagens): o pátio caiu de ~1.100 para ~300 chamadas por quadro e o combate de ~1.000 para ~250. Em telas de 120/144 Hz o jogo roda a no máximo 60/72 quadros por segundo.
- O projeto fica em `android/`. Para compilar localmente: `npm run build` na raiz e depois `cd android && ./gradlew assembleRelease` (precisa do Android SDK). O APK sai em `android/app/build/outputs/apk/release/`.
- A assinatura usa a chave `android/keystore/eltigre.jks` (senha padrão no `app/build.gradle`, ou pelas variáveis `KEYSTORE_PASSWORD`/`KEY_ALIAS`/`KEY_PASSWORD`). É uma chave para distribuição pessoal; para publicar na Play Store, gere uma chave privada e não a deixe no repositório.

## Meta Quest 3 — realidade mista (maquete)
No Quest o jogo vira uma **maquete** sobre uma base de madeira: você a apoia na mesa (ou deixa flutuando no ar) e joga em realidade mista, vendo o seu quarto ao redor. A lógica do jogo é a mesma; só a "câmera" muda — a cabeça do jogador vira a câmera de um gigante olhando a praça de cima, e dá para andar em volta, se abaixar e olhar de perto.

**Jeito mais rápido (sem instalar nada):** no Quest, abra o **Navegador** em <https://virtobm.github.io/el-tigre/> e toque em **🥽 Realidade mista** (canto inferior direito; também fica no menu de pausa). O botão só aparece em navegadores com WebXR AR, como o do Quest.

**App (APK):** a cada push, o workflow `.github/workflows/quest.yml` publica o jogo no GitHub Pages e gera o APK do Quest na Release `quest-1.0.N` (`ElTigreQuest-1.0.N.apk`). O APK é um *PWA empacotado* com o Bubblewrap oficial da Meta (`@meta-quest/bubblewrap-core`, modo `immersive` do Horizon OS): ele abre o jogo hospedado direto na realidade mista, sem janela 2D, e funciona offline depois da primeira abertura (service worker). O Quest só dá WebXR com passthrough ao motor do navegador dele, por isso o app é esse empacotamento e não uma WebView como o APK do celular.
- **Instalar:** ative o modo desenvolvedor (app Meta Horizon no celular → Dispositivos → Modo desenvolvedor), conecte o Quest no computador e instale com o **Meta Quest Developer Hub**, o **SideQuest** ou `adb install -r ElTigreQuest-1.0.N.apk`. Ele aparece em Biblioteca → **Fontes desconhecidas**.
- **Uma vez só — ligar o GitHub Pages:** Settings → Pages → *Source*: **GitHub Actions**. O deploy roda em pushes na `main`.
- **Uma vez só — Digital Asset Links:** o Horizon OS só abre o app em modo imersivo se o domínio confirmar que o APK é dele. O arquivo precisa estar na **raiz do domínio** (`https://virtobm.github.io/.well-known/assetlinks.json`), não dentro de `/el-tigre/`. Crie o repositório público `VirtoBm.github.io` com dois arquivos: `.nojekyll` (vazio) e `.well-known/assetlinks.json` (o conteúdo vem anexado em toda Release `quest-…`; ele usa a impressão SHA-256 da chave `android/keystore/eltigre.jks`). Com domínio próprio, defina `QUEST_ORIGIN`/`QUEST_PATH` (veja `quest/quest-config.mjs`) e publique o `assetlinks.json` que o site já inclui em `dist/site/.well-known/`.
- **Compilar localmente:** `npm run build && node quest/build-site.mjs`, depois `npm install --no-save @meta-quest/bubblewrap-core@1.24.1 && node quest/make-apk-project.mjs 1`; o projeto Android sai em `dist/quest-android/` (`./gradlew assembleRelease`, depois `zipalign` e `apksigner` com a chave acima, como no workflow).

**Posicionar a maquete:** ao entrar, aponte o controle direito: se o Quest achar uma superfície (mesa, chão — use o *Espaço/limites* do Quest configurado), a maquete se apoia nela; se não, ela fica flutuando à frente do controle. Analógico direito ← → gira, ↑ ↓ muda o tamanho; **gatilho** ou **A** confirma. Para mudar de lugar depois, clique no analógico direito (ou use **Mover a maquete** na pausa). O tamanho fica salvo.

**Controles do Quest (Touch):**
| Ação | Controle |
|---|---|
| Mover | Analógico esquerdo — "para cima" é sempre para longe de você, de qualquer lado da maquete |
| Mirar | Analógico direito, ou **apontar o controle direito** para um ponto da maquete |
| Ataque | Gatilho direito |
| Especial da arma / poder | B |
| Esquiva | Grip (esquerdo ou direito) |
| Mergulhar / subir (Pool Party) | Gatilho esquerdo (fora da piscina também esquiva) |
| Trompo | X |
| Interagir / confirmar / abrir baús (battle royale) | A |
| Emote do personagem | Clique no analógico esquerdo (no battle royale, abre o mapa) |
| Menu / pausa | Y |
| Mover a maquete | Clique no analógico direito |

O HUD (vida, poder, ar, onda, chefe, avisos) flutua acima do lado de trás da maquete virado para você; menus, lojas e cartas de bênção abrem num painel à sua frente — navegue com o analógico e A/B, ou aponte o controle e puxe o gatilho. Os nomes das estações, saídas e os números de dano aparecem como placas na própria maquete. Na Pool Party a piscina é vista em corte: ao mergulhar a água fica transparente e as duas camadas ficam na altura real (superfície em cima, fundo embaixo). O código fica em `src/08-xr.js`.

## Controles
| Ação | Tecla |
|---|---|
| Mover | WASD / setas |
| Mirar | Mouse |
| Ataque | Clique esquerdo / J |
| Especial da arma | Clique direito / K (se disponível) |
| Esquiva | Espaço / Shift |
| Trompo (cast) | Q / L |
| Interagir (loja, fonte, estações do pátio, abrir baús no battle royale) | E / Enter |
| Mergulhar / subir (Pool Party) | F |
| Emote do personagem | B |
| Pausa / menu | Esc / P |
| Som | M |

O jogo também aceita controles compatíveis com a Gamepad API: analógico esquerdo move, analógico direito mira (com mira assistida opcional), A interage/confirma, X ataca, B ativa o especial, Y usa o trompo, direcional para baixo faz o emote, LB/RB/LT/RT esquivam (na Pool Party, LT/RT mergulham ou sobem e LB/RB esquivam) e Start pausa. No pátio inicial, o analógico anda, A usa a estação mais próxima, Select abre o menu e Start vai para a Sala das Fases (lá, Start joga a fase em frente ao personagem ou a próxima ainda não zerada); o controle é detectado automaticamente e usa zona morta nos analógicos. Todos os menus (título, pausa, bênçãos, configurações, fim de partida) navegam por teclado, mouse ou controle, e os ícones de botão no HUD acompanham o último dispositivo usado.

**Celular / tablet (toque):** o jogo detecta o toque sozinho (no app Android é sempre toque) e mostra dois sticks fixos nos cantos de baixo, sempre visíveis: o da esquerda (**ANDAR**) e o da direita (**MIRAR · ATACAR** — segurar ataca, com mira assistida). Tocar em qualquer ponto da metade esquerda/direita também puxa o stick para baixo do dedo. Botões: 💨 esquiva, especial (mostra a arma; vira o ícone do poder, dourado, quando ele está pronto), 🌀 trompo, 😄 emote, ✋ usar (aparece perto de lojas/estações) e, na Pool Party, 🤿 mergulhar/subir (fica vermelho quando o ar está acabando). ⏸ pausa no canto. No pátio, o stick esquerdo anda (ou toque no chão/numa estação) e o botão de ataque (segurar) testa a arma no boneco. No toque, o HUD fica compacto e textos de ajuda somem. Menus e cartas de bênção respondem ao toque, o aparelho vibra ao tomar dano e um aviso pede para virar o celular na horizontal.

O jogo começa no **Pátio de Treino**, um hub 3D inspirado na sala de treinamento de Hades: você anda pelo pátio com o personagem atual e tudo é físico na cena. Os onze heróis ficam em pedestais à esquerda, as armas em suportes à direita, o Cofrinho da Vó com as melhorias permanentes em mesinhas ao sul, a Arara de Fantasias com as skins ao noroeste e um boneco de treino ao nordeste para testar ataques e especiais. Chegue perto de uma estação e aperte E (ou A no controle) para escolher, equipar ou comprar; também é possível clicar ou tocar numa estação para o personagem caminhar até ela e usá-la, e no toque basta tocar ou arrastar no chão para andar. Para jogar, siga o tapete vermelho até o portão ao norte, que leva à **Sala das Fases**.

Num pedestal de herói, E (ou A, clique ou toque) abre a **tela de seleção** em estilo de vitrine: o personagem aparece grande num pedestal giratório e iluminado nas cores do poder dele, entra com um pulo e um giro, cai com uma explosão de confete e faz a sua pose característica (a mesma da animação de ativação); depois fica respirando e olhando em volta, e repete uma pose curta de tempos em tempos. Dá para girá-lo arrastando com o mouse ou o dedo (ou com o analógico direito). Ao lado ficam o nome, o poder, a afinidade de arma e os **visuais** do personagem, com miniaturas renderizadas do próprio modelo: escolher um visual troca o boneco na hora (com outra pose) e mostra o que muda no especial. O botão de confirmação se adapta: escolher o herói, vestir outra roupa, desbloquear e vestir uma fantasia com bolinhas de gude (se faltar, ele mostra quantas e treme) ou só "Pronto" se nada mudou. Voltar (Esc ou B) fecha sem trocar nada. Personagens sem fantasias mostram "Novas fantasias em breve". No celular a tela vira uma coluna, com o personagem em cima e os botões sempre visíveis embaixo.

A **Sala das Fases** é uma sala no estilo das *warp rooms* de Crash Bandicoot: cada fase tem um pedestal em arco com o holograma do chefe dela girando num feixe de luz. Chegue perto e aperte E (ou clique/toque no holograma) para jogar: o personagem entra num **teleporte** no estilo de Astro's Playroom (pula no pedestal, gira no feixe de luz com anéis subindo, vira um risco de luz e dispara para o céu), passa por um túnel colorido com o nome da fase e se materializa num feixe de luz no começo dela. **El Tigre na Praça** está sempre aberta; **Pool Party do Japa** fica vermelha, com um cadeado, até você zerar El Tigre na Praça; mais cinco pedestais mostram um "?" cinza com **Em breve**. Fases zeradas ganham o selo **ZERADA ✓**, e a porta ao sul volta ao pátio. Cada fase é uma partida separada: a da praça termina no portão da escola, e a tela de vitória avisa quando uma fase nova é liberada. Saves antigos que já tinham chegado à piscina começam com a Pool Party liberada.

O poder do personagem carrega **somente em combate**, após **20 segundos consecutivos sem sofrer dano** no modo história e **40 segundos** no battle royale (`HERO_POWER_CHARGE` em `src/00-combat-rules.js`) com inimigos em campo; no pátio, na loja, na fonte e em salas já limpas a carga fica pausada (o HUD mostra ⏸). O poder dura 5 segundos: Jorgito se transforma em El Tigre; CrazyLeleo invoca exatamente cinco abelhas; Japa cria uma piscina e vira tubarão; Matheusinho entra no sedã, atrai os inimigos com ondas sonoras e os faz dançar; Vitão senta numa cadeira e toca violão, atordoando e afastando todos os inimigos; Bruno para o jogo para o VAR: um juiz com a camisa rubro-negra do Flamengo entra, revisa o monitor, apita, mostra o cartão vermelho e expulsa todos os inimigos para fora da tela, inclusive chefes (que são derrotados pelo fluxo normal da campanha), e a próxima onda só começa depois que o juiz sai; Thiagão para e solta um "$&#*" num balão de fala, e todos os inimigos, inclusive chefes, ficam congelados de constrangimento com a mão na boca por 5 segundos; Ber gira uma massa de pizza sobre a cabeça e a lança numa espiral ao seu redor que se abre até sair da tela, causando 50 de dano em cada inimigo que ela acertar (inclusive chefes); Luigi arremessa cinco cascos verdes em cinco direções, e cada um ricocheteia três vezes nas paredes, atravessa os inimigos e rebate os tiros inimigos; Shadow Pedro trava o sistema: a tela azul do Windows aparece com a porcentagem subindo, os inimigos entram em glitch (paralisados, piscando em cores e tremendo) e, quando a tela se rasga, todos levam 80 de dano; Matheus olha para o céu, um raio de sol desce até a careca dele e ele gira com os braços abertos, varrendo a tela com o reflexo, que queima cada inimigo que atravessa. Nos especiais em que o personagem fica parado (Vitão, Bruno, Thiagão e Matheus), o movimento e a esquiva do jogador ficam travados durante os 5 segundos. O HUD mostra o tempo até o especial ficar pronto.

Todo poder (de todos os personagens e skins) começa com uma **animação de ativação** de pouco mais de um segundo: no jogo solo o mundo congela, a câmera se aproxima e gira em volta do herói, uma aura e um círculo mágico nas cores do poder se acendem e faíscas convergem para ele, enquanto um recorte em estilo de quadrinho entra na parte de baixo da tela com o retrato do herói (renderizado do próprio modelo 3D, com a roupa e a arma atuais), o nome dele e o nome do poder. Cada personagem faz a sua pose: Jorgito ruge e a máscara de tigre aparece com garras riscando o ar; a skin K-pop gira sob um holofote rosa; a abelha bate as asas pingando mel; o skatista dá um ollie com kickflip; a boia gira acima da cabeça; Japa faz pose de mergulho com uma barbatana rondando a água; CrazyLeleo solta as cinco abelhas das mãos; Matheusinho aperta a chave do carro (os faróis piscam e o grave bate); Vitão toca air guitar; Bruno apita e desenha a tela do VAR no ar; Thiagão enche o peito, fica vermelho e solta fumaça pelas orelhas; Ber gira uma massinha no dedo numa nuvem de farinha; Luigi se agacha e salta de punho erguido com cascos orbitando; Shadow Pedro cruza os braços numa aura vermelha com a imagem falhando em RGB e dígitos binários; e o sol desce até a careca do Matheus. No fim, um clarão solta o poder. No co-op e no battle royale o mundo não para: o herói fica imune durante a pose, e os colegas veem a aura e o círculo dele.

Cada personagem tem afinidade com uma arma: Jorgito com a bola, CrazyLeleo com a garrafa PET, Japa com o controle de PlayStation, Matheusinho com as luvas de boxe, Vitão com a lata de Kaiser, Bruno com a raquete de tênis, Thiagão com a coxa de frango, Ber com a vara de pesca, Luigi com a flor de fogo, Shadow Pedro com a placa de circuito e Matheus com a garrafa de uísque. A combinação certa aumenta em **25% o dano dos ataques básicos daquela arma**; especiais, outras armas e aliados não recebem esse bônus. Todas as armas continuam disponíveis para todos os personagens. As luvas de boxe vêm uma em cada mão e os socos do combo alternam os braços (a outra luva fica de guarda); o indicador mostra o alcance e a abertura de cada golpe. O controle é arremessado como um bumerangue e pode atingir inimigos na ida e na volta; a lata causa dano em área ao pousar. A bola de tênis ricocheteia até três vezes nas paredes; ataque quando ela estiver ao alcance da raquete para rebatê-la em chamas, sem recuperar ricochetes. A coxa causa dano de impacto e veneno, e o inimigo atingido para brevemente para comer. A vara de pesca funciona como um chicote em linha reta: a linha estala à frente, acerta todos os inimigos no caminho, quebra vasos e caixotes e corta projéteis; o especial (Fisgada) arremessa mais longe e puxa o primeiro inimigo leve até você. A flor de fogo dispara bolas de fogo que quicam pelo chão, ricocheteiam uma vez e deixam o inimigo em chamas por alguns segundos; o especial solta três num leque. A placa de circuito é arremessada e faz uma curva em laço, como um bumerangue torto, eletrocutando quem toca na ida e na volta (o choque causa dano e trava o inimigo em pequenos espasmos); o especial lança duas placas espelhadas, maiores. A garrafa de uísque (rótulo genérico, sem marca) é uma molotov: estoura onde você mira e deixa uma poça de fogo que queima quem estiver nela; o especial arremessa três garrafas lado a lado.

As quatro skins compradas com bolinhas de gude ficam na Arara de Fantasias do pátio (ela mostra a fantasia do personagem atual num manequim) e alteram o especial quando equipadas: Jorgito (120) dança K-pop e elimina inimigos comuns após a coreografia; CrazyLeleo (100) prende inimigos com mel por 5 segundos; Matheusinho (100) lança um skate bumerangue que marca os inimigos visíveis; Japa (100) lança uma boia que os puxa e causa dano em área. Chefes não sofrem eliminações instantâneas.


As ondas ficam mais numerosas e rápidas conforme você avança: são três ondas na entrada, quatro no interior da praça e três investidas do exército. Inimigos também ganham vida, velocidade e agressividade nas fases mais ao norte; gatos saltam, ciclistas investem, soldados alternam rajadas e granadas, e os chefes têm ataques próprios. El Reyna tem entrada própria: vem correndo por trás da escola, salta por cima do portão, aterrissa levantando poeira e uiva antes da luta (a câmera fica nele e ele não leva dano enquanto isso). Ele combina mordida, salto, uivo em ondas e varrida; abaixo de 42% da vida, acelera e o uivo atinge duas vezes. As músicas estão descritas em **Músicas**, abaixo; os efeitos sonoros são sintetizados localmente.

## Emotes dos personagens
Cada herói tem um **emote** só dele (**B** no teclado, **direcional para baixo** no controle, botão **😄** no toque e **clique no analógico esquerdo** no Quest), que funciona no pátio e em partida: o herói para por uns 4 a 5 segundos e faz a cena, com adereços, sons e partículas; andar, atacar, esquivar ou levar dano interrompe na hora. No co-op e no battle royale os outros jogadores veem o emote de cada um. Prints em `docs/screenshots/emotes/`.

| Herói | Emote |
|---|---|
| Jorgito | some numa nuvem de fumaça e vira um **tigre** que ronda e ruge |
| CrazyLeleo | brotam asas de **abelhinha** nas costas e ele voa batendo as asas, chovendo pólen |
| Japa | a **ruivinha** chega correndo, os dois se abraçam entre corações e ela vai embora acenando |
| Matheusinho | dá dois tragos no **vape** e solta nuvens enormes |
| Vitão | vira a **Kaiser** em três goles, cambaleia, cai de costas no chão (a lata rola) e levanta tonto |
| Bruno | **samba** com um pandeiro na mão, com uma volta completa no meio |
| Thiagão | **guitarra** no peito: power chords, headbang, moinho e um pulo no final |
| Ber | lança a **vara de pescar** numa poça, a boia afunda e ele puxa um peixe que se debate |
| Luigi | uma **mesa de DJ** com toca-discos e caixas de som aparece, ele põe o fone e disca o som |
| Shadow Pedro | invade um terminal holográfico, ganha root e levanta a **flag de IT** capturada |
| Matheus | lustra a **careca** com um pano até ela brilhar e faz pose |

## Multiplayer co-op (até 8 jogadores; 20 no battle royale)
No pátio, o botão **👥 Multiplayer** (canto superior esquerdo) abre a tela de salas. Digite seu apelido e escolha:

- **Criar sala** — gera um **código de 5 letras** (ex.: `K7RWP`) que aparece grande na tela da sala. Passe esse código para os amigos.
- **Entrar** — digite o código recebido (maiúsculas ou minúsculas, tanto faz).

A sala comporta **até 8 jogadores**, um para cada herói e cada arma do jogo: **ninguém repete personagem nem arma**. Quem entra recebe automaticamente um herói e uma arma livres e pode trocar tocando em outro; os já escolhidos aparecem com o nome de quem os pegou e não podem ser selecionados. O anfitrião (quem criou) escolhe a fase — a Pool Party fica disponível se ele já a liberou, mesmo para quem ainda não zerou a praça — e aperta **Começar**. Durante a partida, o menu de pausa mostra o código da sala e a opção de sair dela.

A sala é um **palco**: os heróis de todo mundo aparecem em 3D, com nome, coroa do anfitrião e a arma na mão, e mudam na hora quando alguém troca de personagem, fantasia ou arma (o seu fica na frente, marcado "você"). O menu da sala fica encostado na lateral (embaixo, no celular em pé) para o palco continuar à vista. Dá para mandar **emotes** (acenar, dançar, socar, pular), que todos veem; tocar no código da sala copia ou compartilha; os convidados marcam **Pronto** e o anfitrião vê quantos estão prontos. Ao apertar **Começar** rola uma **contagem de 3 segundos** nas telas de todos antes de a partida começar.

Regras da campanha co-op:
- Todos jogam a mesma fase, sala a sala. Os inimigos ficam mais fortes conforme o tamanho do grupo (+45% de vida por jogador extra) e as ondas trazem mais inimigos (+22% por jogador extra). Cada um tem suas próprias bênçãos, moedas e vida; o menu de pausa e a escolha de bênção **não pausam** o jogo.
- Para mudar de sala, **todos** param na mesma saída; se a maioria já estiver numa saída, o grupo segue por ela depois de 10 segundos (o HUD mostra quantos estão lá e a contagem).
- Quem cai vira **espectador** (a câmera acompanha um colega) e volta com metade da vida na sala seguinte. Se todos caírem, a partida acaba para o grupo e todos podem voltar à sala para tentar de novo.
- Ao zerar uma fase juntos, o progresso (fase liberada, moedas da partida) conta para cada jogador.

Detalhes técnicos: a conexão é ponto a ponto (WebRTC via [PeerJS](https://peerjs.com)), sem servidor de jogo — o navegador do anfitrião simula os inimigos e as salas e os outros enviam a posição e os golpes do próprio herói. O servidor público do PeerJS só é usado para os jogadores se encontrarem pelo código, então todos precisam de internet. Por isso o **anfitrião precisa manter o jogo aberto e em primeiro plano** (aba ou app minimizado congela a partida de todos); se ele sair, a sala fecha. Em algumas redes muito restritas (NAT simétrico/firewall corporativo) a conexão direta pode falhar. Para testar com um servidor PeerJS próprio, abra o jogo com `?peerHost=127.0.0.1&peerPort=9000` (e opcionalmente `peerPath` e `peerSecure=1`).

## 🪂 Battle Royale Viking (até 20 jogadores)
Um mapa aberto da **Associação Viking** e da **fábrica da Volvo** ao lado, em Curitiba, desenhado a partir da foto de satélite: o lago, o estádio com a pista, o ginásio, a quadra coberta, o salão social, as quadras de saibro, a cancha de bocha, o vôlei de areia, o campinho, a mata de araucárias, os galpões e o pátio dos ônibus da Volvo, a R. Eduardo Sprada e os estacionamentos. São 21 lugares com nome, que aparecem no mapa.

Como jogar:
- **Solo:** na Sala das Fases, o holograma 🪂 começa uma partida contra **19 bots** (os "piás" e "gurias" da vizinhança).
- **Com amigos:** no lobby do 👥 Multiplayer o anfitrião escolhe a fase **Battle Royale Viking**. A sala passa a aceitar **até 20 jogadores** e **personagens e armas podem repetir**. O anfitrião também escolhe quantos bots entram: completar 20, 12, 6 ou nenhum.

A partida:
- **O salto:** cada jogador e bot recebe um **ponto de pouso sorteado e espalhado pelo mapa** (mesmo sorteio em todas as máquinas, ninguém nasce colado em outro nem dentro de obstáculos); o mapa mostra o seu por 3 s e depois todos caem **de guarda-chuva** — afinal, é Curitiba. Os parâmetros ficam em `brSpawnSpots` (`src/00-br-rules.js`).
- **Sem arma e sem esquiva na largada:** todo mundo pousa de mãos vazias (o botão de ataque só dá de ombros) e sem nenhuma esquiva; na sala, o lobby não pede arma e cada boneco segura a arma de afinidade do herói. A esquiva vira item: cada **👟 tênis de corrida** no chão, nos baús (metade deles) e na caixa da Volvo vale **uma esquiva**, guardando até 3; não recarregam sozinhas e caem no chão de quem é eliminado. Os bots também começam sem arma e saem catando. Valores em `BR_DASH`, no `src/00-br-rules.js`.
- **Loot:** armas aparecem pelo chão em **5 raridades** (Comum, Incomum, Raro, Épico, Lendário; mais dano a cada nível). A raridade fica visível na própria arma, que ganha uma aura e faíscas na cor dela (verde, azul, roxo ou dourado) na mão do herói, e no slot do especial do HUD, que fica com a borda e um brilho nessa cor. Aperte **E** / **A** / ✋ perto de uma arma para trocar pela sua. **Pinhão cozido** (+15) e **pastel de feira** (+35) curam, e o **casaco** (+25, até 75) absorve dano dos rivais. Esses três são pegos automaticamente.
- **Baús Viking** espalhados pelo mapa abrem **com E / A / ✋** (chegue perto e aperte: a tampa levanta e o loot pula em volta; pancada não abre) e soltam armas melhores e **bênçãos**. Os bots também abrem baús à mão. Quando o 2º e o 4º círculos aparecem, cai do céu uma **caixa de suprimentos da Volvo**, com armas épicas ou lendárias.
- **A frente fria:** o círculo seguro fecha em 6 etapas (cerca de 6 minutos e meio). Fora dele o frio tira vida, cada vez mais rápido. O mapa (**Tab** / **Select** / toque no minimapa) mostra o círculo atual e o próximo.
- **Visão curta:** a câmera começa **colada no herói** (metade da distância normal, uns 12 m de alcance) e vai **se afastando a cada luneta** 🔭 que você pega — no chão, nos baús e na carga da Volvo. Cada luneta abre **+4 m**, até **24 m** (três lunetas, a câmera normal). São pegas automaticamente, valem a partida toda e quem cai deixa as suas no chão. Os bots enxergam pela mesma regra e também catam lunetas. Os valores ficam em `BR_VISION`, no `src/00-br-rules.js`.
- **Esconderijos:** dentro de arbustos e moitas você some para quem está longe, até atacar. Dentro de ginásios e galpões o telhado some só para quem está dentro.
- **O fim:** o último de pé vence. Quem cai deixa a arma, o casaco e um lanche no chão, vê a colocação e pode **assistir** os que restam (E / A / ✋ troca de jogador). Vencer dá bolinhas de gude, chuva de confete e marca a fase como zerada.
- **Tela de vencedor:** a câmera fecha no campeão e todo mundo vê a mesma tela (faixa com o nome do vencedor em cima, colocação, eliminações, tempo, arma e prêmio embaixo). O vencedor pode **fazer o emote do seu personagem** quantas vezes quiser (B / ⬇ no controle / botão na tela) enquanto os outros assistem; o emote toca sozinho uma vez ao abrir a tela, e um bot campeão também faz o dele. Os botões de voltar à sala / jogar de novo ficam embaixo.
- **Avisos:** fora do círculo o HUD mostra uma **seta** para a zona segura e a distância; ao sobrar 10, 5 e 3 jogadores aparece o aviso de **Top 10/5/3**; quando um rival te acerta, uma marca vermelha ao redor do herói aponta **de onde veio o golpe**.

Equilíbrio contra jogadores:
- As melhorias do pátio não valem no battle royale: todos começam com 100 de vida e a arma do lobby em raridade comum.
- O dano das armas é ajustado para PvP.
- Atordoamentos têm limite de duração e dão imunidade por alguns segundos.
- Lentidão, queimadura, veneno e choque têm teto.
- Os poderes dos heróis (Tigre, abelhas, VAR, "$&#*", pizza, cascos, tela azul, raio de sol…) funcionam, mas com teto de dano por golpe e por ativação; a tela azul só afeta quem está perto e o glitch conta como atordoamento. O VAR do Bruno não expulsa jogadores: dá um cartão com dano e empurrão.

Na rede, cada jogador calcula os próprios golpes e o jogo do atingido aplica casaco, limites e queda. O anfitrião cuida do relógio, dos bots, dos itens e de quem venceu, e manda a cada um só o que acontece perto da sua câmera, para aguentar 20 pessoas. Se o anfitrião sair, a sala fecha; um convidado que sai conta como eliminado.

## Fase 2 — Pool Party do Japa
Liberada ao zerar El Tigre na Praça e jogada a partir da Sala das Fases, a fase começa com a vida cheia na piscina da festa do Japa. A dificuldade recomeça dentro da fase (a primeira piscina equivale ao quarto trecho da praça e o chefe ao nono), já que você entra sem as bênçãos da praça. São sete salas — piscina, piscina, o palco do DJ Polvo, piscina, o Quiosque do Açaí (loja flutuante e um açaí que cura 50%), piscina e a parte funda com o chefe final.

A piscina tem **duas camadas**: a **superfície** e o **fundo**. Aperte **F** (LT/RT no controle) para mergulhar ou subir; a troca dá um instante de invencibilidade e serve como esquiva. Você só acerta — e só é acertado por — quem está na mesma camada; os especiais dos personagens são a exceção e alcançam as duas. Quem está na outra camada continua visível: os de baixo aparecem através da água e os de cima ficam translúcidos quando você está no fundo. No fundo você anda mais devagar e o **ar** acaba em 9 segundos (a barra azul abaixo da vida); sem ar você perde vida até subir, e os ralos do piso soltam bolhas que devolvem fôlego.

Inimigos da superfície: **Patinho de Borracha** (enxame que dá bicadas), **Flamingo Inflável** (investe em linha reta), **Moleque da Pistola d'Água** (mantém distância e dispara jatos na boia de rosquinha) e **Tiozão da Bomba** (pula de "bomba" na superfície, afunda, pisoteia o fundo e volta para outra bomba). Inimigos do fundo: **Robô Limpa-Piscina** (aspira o jogador para a escova), **Água-viva de Sacolinha** (queima no toque e solta pulsos elétricos) e **Mergulhador de Snorkel** (circula e arremessa argolas de mergulho). Cada onda sempre tem inimigos nas duas camadas.

**DJ Polvo** (chefe intermediário) toca numa cabine flutuante e pode ser atingido das duas camadas: o *Drop do Grave* manda anéis que varrem a superfície (mergulhe para escapar), os tentáculos varrem o fundo, bolas de disco explodem em luzes na superfície, a tinta se espalha pelo fundo e o *Hype* chama reforços. Abaixo de 50% entra no **Remix** e ataca as duas camadas ao mesmo tempo.

**CrazyLeleo Bêbado** (chefe final) aparece cambaleando num deque de madeira na ponta norte da piscina, com a lata na mão e soluçando. Ele pula, o **deque quebra**, ele afunda, a água borbulha… e ele volta **gigante, com a fantasia de abelha**, voando sobre a superfície como **CrazyLeleo Abelhudo**. Ataques: **ferroada** (vira de costas e investe com o ferrão), **rajada de ferrões** em leque, **chuva de pólen** (círculos amarelos marcam onde os torrões caem na superfície) e o **enxame**, que chama abelhas minions. Ele voa na superfície, então só leva dano de quem está em cima — e quem se esconde no fundo por muito tempo leva uma **ferroada através da água**. Abaixo de 45% da vida ele fica de ressaca: ferroadas em dobro, mais pólen, mais ferrões e mais abelhas. Ao derrotá-lo, uma **ruiva de biquíni** sobe da água, nada até você, e os dois saem da piscina **de mãos dadas** até o deque, com a câmera se aproximando e corações subindo.

## Interface, som e opções
- **Tela inicial** com a logo; qualquer tecla, clique ou botão entra no pátio.
- **HUD de combate**: retrato do personagem, vida com rastro de dano, medidor do poder (20s sem dano; 40s no battle royale), cooldown do especial da arma e do trompo, cargas de esquiva, trilha dos trechos da partida (os 10 da praça e os 7 da Pool Party), medidor de ar na piscina, contador de onda/inimigos restantes, pesos, bolinhas de gude e cronômetro. Inimigos feridos mostram uma barra de vida flutuante; chefes usam a barra no topo (com marcas das fases de El Reyna).
- **Pausa** com resumo da build, **Configurações** (volume geral, música e efeitos, tremor de tela, números de dano, mira assistida — tudo salvo no navegador) e tela de **Controles**. Desistir pede confirmação.
- **Game feel**: hit-stop, tremor de câmera suave, empurrão direcional, câmera que olha um pouco à frente da mira, zoom nos momentos fortes, câmera lenta no último golpe da sala, rastro fantasma na esquiva, buffer de comandos para esquiva/trompo, inimigos que se deformam ao apanhar e voam ao cair, moedas que saltam e são atraídas até você, mira no chão e vinheta pulsante com batimento quando a vida está baixa.
- **Áudio**: efeitos sintetizados com compressor, reverb de praça, panorâmica estéreo pela posição na tela e variação de timbre. A música vem só dos MP3 do projeto (a antiga trilha de cumbia sintetizada foi removida) e é abafada nos menus.

## Músicas
- **Combate:** *Mi Nombre Es Jorge* é a trilha oficial. Ela toca **só durante o combate** (ondas, elite e chefe): ao começar a luta entra um trecho aleatório da música, cortado no compasso, e a cada ~19s (e a cada nova onda) o jogo troca para outro trecho com um crossfade, sem repetir os trechos recentes. Fora do combate (sala limpa, loja, fonte) a música para.
- **Pátio:** *El Solitario* toca num **radinho de pilha** ao lado do tapete. O som passa por um filtro de rádio velho (graves cortados, médios estourados e um pouco de distorção, chiado, estalos e oscilação de pitch) e fica mais alto conforme você chega perto. Aperte E (ou A) perto dele para ligar/desligar. Ao sair do pátio o rádio se cala.
- **Pool Party:** a música do Japa (`assets/audio/game/pool.mp3`, enviada pelo Vitor; original em `assets/audio/originals/japa.webm`) toca em loop durante toda a fase 2, com fade de entrada e saída. O build embute `pool.mp3` (ou qualquer arquivo com "bum bum" no nome) como a faixa `pool`; sem ela, as lutas da piscina usam *Mi Nombre Es Jorge* e o build avisa.
- Os arquivos originais ficam em `assets/audio/originals/`. O build embute as versões leves de `assets/audio/game/` (`combate.mp3`, `radio.mp3` e `pool.mp3`, ~8,3 MB) no HTML, então o jogo continua em um arquivo só e funciona offline. Para trocar uma música, recodifique-a com `ffmpeg` e substitua o arquivo em `assets/audio/game/`; se o andamento mudar, ajuste `COMBAT_TRACK` em `src/00-settings.js`.

## Cenários
- O mapa é desenhado a partir da praça real de Montería vista de cima: um bosque denso com uma **clareira pavimentada** no meio (pavimento escuro com guia de pedra), **trilhas de terra** serpenteando entre as árvores, uma avenida com carros passando a oeste, uma rua a norte e casas apertadas em volta. Cada trecho é uma clareira desse bosque: o chão é pintado por sala (gramado com manchas secas, pavimento, trilhas até cada portão e um degrau de pedra na chegada), um cinturão de árvores de copa larga cerca a arena (algumas floridas, como os robles e guayacanes) e as fachadas ficam atrás das ruas. Tudo isso custa poucas chamadas de desenho: o chão é uma textura só e todas as árvores da sala viram uma malha única.
- As copas que ficam entre a câmera e o herói se dissolvem num pontilhado (o mesmo "see-through" do battle royale), então a mata nunca esconde a luta; as árvores dentro da arena abrem um buraco maior, porque os inimigos também brigam embaixo delas. O código do parque fica em `src/02a-park.js`.
- Cada trecho de combate sorteia uma **arena** diferente (sem repetir as 3 últimas), com tamanhos de 16×12 até 21×13 unidades e áreas caminháveis variadas, no estilo Hades: **Praça arborizada** (a entrada: clareira oval com o **monumento** na cabeceira, árvores nos cantos e a pracinha redonda do canto sudoeste), **Canal da praça** (canal com duas pontes), **Jardim em cruz** (quatro canteiros altos entre faixas pavimentadas), **Lago dos patos** (lago no meio da clareira), **Colunata** (colunas floridas), **Corredor de sebes** (caminho em zigue-zague), **Feira da praça** (fileiras de barracas) e **Trilha das ceibas** (sem clareira: só uma trilha de terra serpenteando entre as árvores). Elite (o **Bosque de Montería**, com oito árvores para lutar em volta), chefe, loja e fonte têm arenas próprias.
- A água bloqueia quem anda, mas tiros, arremessos e pombos/passarinhos passam por cima. Sebes, colunas, troncos, o monumento e barracas bloqueiam tudo. Telhados, colunas, o monumento e o lintel do portão de entrada ficam transparentes quando você passa atrás deles.
- Salas maiores trazem um pouco mais de inimigos e a câmera acompanha até as bordas. Um teste automático garante que dá para andar da entrada até todas as saídas em todos os layouts.
- **Vasos, jarros e caixotes** espalhados pelas salas quebram com qualquer ataque (soco, tiro, bola, controle, trompo, explosões). Soltam pesos e, às vezes, uma empanada que cura 8 de vida. Caixotes aguentam dois golpes.
- Rótulos no mundo mostram só o ícone de longe e o texto completo de perto; no pátio, só as estações perto de você mostram o nome.

## Ritmo e equilíbrio
- As ondas chegam em grupos escalonados; a próxima começa quando sobra no máximo um inimigo da anterior, mantendo o combate fluindo.
- Inimigos derrubam pesos (chefes e elites pagam mais). A loja sempre oferece comida se você estiver ferido, e as saídas sugerem mais empanadas quando a vida está baixa.
- El Reyna tem 2250 de vida; a mordida que bate na parede deixa o chefe tonto por quase 1s, e a fase furiosa (abaixo de 42%) é anunciada.
- As regras de balanceamento ficam em `src/00-balance.js` e são cobertas por testes (`npm test`).

## Editar e recompilar
O código fica em `src/` (`template.html` + módulos `00`–`08`): `00-*` são regras puras testáveis (combate, pátio, balanceamento, configurações), `01-core` cuida de renderização e entrada, `01b-audio` do som, `02-world` do cenário, `03-models-fx` dos modelos e efeitos, `04-player`, `05-enemies`, `06-game` (fluxo, HUD e menus), `06b-net` (multiplayer: salas, sincronização e lobby; regras puras em `00-net-rules`), `06c-br`/`06d-br-bots` (battle royale e seus bots), `06e-lobby` (o palco 3D da sala), `07-hub` (pátio inicial e Sala das Fases), `07b-hero-pick` (tela de seleção de personagem) e `08-xr` (realidade mista no Meta Quest). A versão web hospedada e o APK do Quest ficam em `web/` (manifesto, service worker, ícones) e `quest/` (montagem do site e do projeto Android). Para gerar o `el-tigre-adventures.html`:

```
npm install
npm run build
```

A logo original fica em `assets/el-tigre-logo.svg`; o build a incorpora ao HTML standalone para que o jogo continue funcionando offline.

As fontes Lilita One e Nunito (licença SIL OFL, em `assets/fonts/`) são embutidas no HTML pelo build, para o jogo seguir funcionando offline.
