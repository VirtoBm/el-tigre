# El Tigre - Adventures

Roguelike de ação 3D visto de cima (estilo Hades, visual low-poly inspirado em Tunic) em Montería, Colômbia. A campanha percorre a entrada e o interior arborizado da praça rumo ao portão da escola, com confronto contra El Reyna, uma breve investida do exército e desfecho com a Tia. Depois da aula, a partida continua na **Fase 2 — Pool Party do Japa**, uma fase aquática na piscina de uma festa.

## Jogar
Abra `el-tigre-adventures.html` em qualquer navegador moderno (Chrome, Edge, Firefox). Arquivo único, funciona offline.

## Controles
| Ação | Tecla |
|---|---|
| Mover | WASD / setas |
| Mirar | Mouse |
| Ataque | Clique esquerdo / J |
| Especial da arma | Clique direito / K (se disponível) |
| Esquiva | Espaço / Shift |
| Trompo (cast) | Q / L |
| Interagir (loja, fonte, estações do pátio) | E / Enter |
| Mergulhar / subir (Pool Party) | F |
| Pausa | Esc / P |
| Som | M |

O jogo também aceita controles compatíveis com a Gamepad API: analógico esquerdo move, analógico direito mira, A interage/confirma, X ataca, B ativa o especial, Y usa o trompo, LB/RB esquivam, LT/RT mergulham ou sobem na piscina e Start pausa ou inicia. No pátio inicial, o analógico anda, A usa a estação mais próxima e Start vai direto para a partida; o controle é detectado automaticamente e usa zona morta nos analógicos. Teclado e mouse continuam disponíveis.

O jogo começa no **Pátio de Treino**, um hub 3D inspirado na sala de treinamento de Hades: você anda pelo pátio com o personagem atual e tudo é físico na cena. Os oito heróis ficam em pedestais à esquerda, as armas em suportes à direita, o Cofrinho da Vó com as melhorias permanentes em mesinhas ao sul, a Arara de Fantasias com as skins ao noroeste e um boneco de treino ao nordeste para testar ataques e especiais. Chegue perto de uma estação e aperte E (ou A no controle) para escolher, equipar ou comprar; também é possível clicar ou tocar numa estação para o personagem caminhar até ela e usá-la, e no toque basta tocar ou arrastar no chão para andar. Para começar a partida, siga o tapete vermelho até o portão da praça ao norte.

O poder do personagem carrega **somente em combate**, após **15 segundos consecutivos sem sofrer dano** com inimigos em campo; no pátio, na loja, na fonte e em salas já limpas a carga fica pausada (o HUD mostra ⏸). O poder dura 5 segundos: Jorgito se transforma em El Tigre; CrazyLeleo invoca exatamente cinco abelhas; Japa cria uma piscina e vira tubarão; Matheusinho entra no sedã, atrai os inimigos com ondas sonoras e os faz dançar; Vitão toca violão, atordoa e afasta todos os inimigos, e pode derrotar inimigos comuns com um golpe próximo enquanto se move (chefes não são eliminados pelo golpe); Bruno para o jogo para o VAR: um juiz com a camisa rubro-negra do Flamengo entra, revisa o monitor, apita, mostra o cartão vermelho e expulsa todos os inimigos para fora da tela, inclusive chefes (que são derrotados pelo fluxo normal da campanha), e a próxima onda só começa depois que o juiz sai; Thiagão para e solta um "$&#*" num balão de fala, e todos os inimigos, inclusive chefes, ficam congelados de constrangimento com a mão na boca por 5 segundos; Ber gira uma massa de pizza sobre a cabeça e a lança numa espiral ao seu redor que se abre até sair da tela, causando 50 de dano em cada inimigo que ela acertar (inclusive chefes). Nos especiais em que o personagem fica parado (Bruno e Thiagão), o movimento e a esquiva do jogador ficam travados durante os 5 segundos. Vitão anda em passos lentos e flutuantes. O HUD mostra o tempo até o especial ficar pronto.

Cada personagem tem afinidade com uma arma: Jorgito com a bola, CrazyLeleo com a garrafa PET, Japa com o controle de PlayStation, Matheusinho com as luvas de boxe, Vitão com a lata de Kaiser, Bruno com a raquete de tênis, Thiagão com a coxa de frango e Ber com a vara de pesca. A combinação certa aumenta em **25% o dano dos ataques básicos daquela arma**; especiais, outras armas e aliados não recebem esse bônus. Todas as armas continuam disponíveis para todos os personagens. As luvas têm um combo de socos em arco; o indicador mostra o alcance e a abertura de cada golpe. O controle é arremessado como um bumerangue e pode atingir inimigos na ida e na volta; a lata causa dano em área ao pousar. A bola de tênis ricocheteia até três vezes nas paredes; ataque quando ela estiver ao alcance da raquete para rebatê-la em chamas, sem recuperar ricochetes. A coxa causa dano de impacto e veneno, e o inimigo atingido para brevemente para comer. A vara de pesca funciona como um chicote em linha reta: a linha estala à frente, acerta todos os inimigos no caminho e corta projéteis; o especial (Fisgada) arremessa mais longe e puxa o primeiro inimigo leve até você.

As quatro skins compradas com bolinhas de gude ficam na Arara de Fantasias do pátio (ela mostra a fantasia do personagem atual num manequim) e alteram o especial quando equipadas: Jorgito (120) dança K-pop e elimina inimigos comuns após a coreografia; CrazyLeleo (100) prende inimigos com mel por 5 segundos; Matheusinho (100) lança um skate bumerangue que marca os inimigos visíveis; Japa (100) lança uma boia que os puxa e causa dano em área. Chefes não sofrem eliminações instantâneas.

As ondas ficam mais numerosas e rápidas conforme você avança: são três ondas na entrada, quatro no interior da praça e três investidas do exército. Inimigos também ganham vida, velocidade e agressividade nas fases mais ao norte; gatos saltam, ciclistas investem, soldados alternam rajadas e granadas, e os chefes têm ataques próprios. El Reyna combina mordida, salto, uivo em ondas e varrida; abaixo de 42% da vida, acelera e o uivo atinge duas vezes. A trilha sonora são as músicas MP3 em `assets/music/`: *El Solitario* toca no Pátio de Treino, *Mi Nombre es Jorge* na fase 1 e *MC Dede — Bum Bum na Água* na Pool Party (enquanto esse arquivo não estiver em `assets/music/MC Dede bum bum na água.mp3`, a Pool Party usa a música da fase 1); os efeitos sonoros são sintetizados localmente, sem dependências externas.

## Fase 2 — Pool Party do Japa
Quando o desfecho da escola termina, a partida segue (com 30% de vida recuperada) para a piscina da festa do Japa: são sete salas — piscina, piscina, o palco do DJ Polvo, piscina, o Quiosque do Açaí (loja flutuante e um açaí que cura 50%), piscina e a parte funda com a chefe final.

A piscina tem **duas camadas**: a **superfície** e o **fundo**. Aperte **F** (LT/RT no controle) para mergulhar ou subir; a troca dá um instante de invencibilidade e serve como esquiva. Você só acerta — e só é acertado por — quem está na mesma camada; os especiais dos personagens são a exceção e alcançam as duas. Quem está na outra camada continua visível: os de baixo aparecem através da água e os de cima ficam translúcidos quando você está no fundo. No fundo você anda mais devagar e o **ar** acaba em 9 segundos (a barra azul abaixo da vida); sem ar você perde vida até subir, e os ralos do piso soltam bolhas que devolvem fôlego.

Inimigos da superfície: **Patinho de Borracha** (enxame que dá bicadas), **Flamingo Inflável** (investe em linha reta), **Moleque da Pistola d'Água** (mantém distância e dispara jatos na boia de rosquinha) e **Tiozão da Bomba** (pula de "bomba" na superfície, afunda, pisoteia o fundo e volta para outra bomba). Inimigos do fundo: **Robô Limpa-Piscina** (aspira o jogador para a escova), **Água-viva de Sacolinha** (queima no toque e solta pulsos elétricos) e **Mergulhador de Snorkel** (circula e arremessa argolas de mergulho). Cada onda sempre tem inimigos nas duas camadas.

**DJ Polvo** (chefe intermediário) toca numa cabine flutuante e pode ser atingido das duas camadas: o *Drop do Grave* manda anéis que varrem a superfície (mergulhe para escapar), os tentáculos varrem o fundo, bolas de disco explodem em luzes na superfície, a tinta se espalha pelo fundo e o *Hype* chama reforços. Abaixo de 50% entra no **Remix** e ataca as duas camadas ao mesmo tempo.

**Iara** (chefe final) começa como uma moça de biquíni tomando sol num colchão inflável: manda beijinhos em leque, arremessa bronzeador e chama a turma. Com 70% da vida ela mergulha e volta como a **Iara Piranhona**, um peixe gigante cheio de dentes: no fundo ela dá botes e solta anéis de bolhas; se você nada na superfície, a sombra dela te persegue por baixo até ela **saltar mordendo** através da superfície — depois do salto ela fica alguns instantes se debatendo na superfície, a janela para acertá-la de cima. Abaixo de 40% ela fica furiosa: salta duas vezes seguidas e cria um **redemoinho** que puxa as duas camadas para a boca no centro da piscina.

## Editar e recompilar
O código fica em `src/` (`template.html` + módulos `00`–`07`; o pátio inicial fica em `07-hub.js`). Para gerar o `el-tigre-adventures.html`:

```
npm install
npm run build
```

A logo original fica em `assets/el-tigre-logo.svg` e as músicas em `assets/music/`; o build incorpora ambas ao HTML standalone para que o jogo continue funcionando offline (para trocar qual música toca no pátio ou na partida, edite `MUSIC` em `build.mjs`).
