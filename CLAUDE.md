@AGENTS.md

# dindin

Planejador financeiro gratuito, em pt-BR, pra quem está começando a trabalhar (18–30 anos). A pessoa responde 9 perguntas e recebe um plano: o que pagar primeiro, quanto guardar, quanto sobra pra gastar. O plano funciona sem conta; a conta opcional libera o PDF e a **carteira de investimentos** (`/investimentos`, só com conta). Sem anúncio no fluxo do plano, conteúdo educacional — nunca cita produto, banco ou emissor.

## Comandos

- `yarn dev` · `yarn build` · `yarn start` — o site sobe em `localhost:3700`. A API (dindinBackend) roda em `localhost:3701`; o front a acha por `NEXT_PUBLIC_API_URL` (`.env.local`).
- `yarn test` (vitest, só `src/**/*.test.ts`) · `yarn typecheck` (`next typegen && tsc --noEmit`) · `yarn lint`
- CLIs sempre via `npx --yes <pacote>` — o shim do Yarn quebra com o espaço no caminho do usuário. `yarn add` e `yarn run` funcionam.
- Não rodar `next build` e `next dev` ao mesmo tempo (disputam `.next/`).

## Estrutura

- `src/domain/` — motor puro, sem React e sem I/O. `types` (Perfil, Plano…), `config` (constantes com o porquê), `motor` (a cascata: `gerarPlano`), `textos` + `resposta` (as frases do plano: `textos` as da cascata e dos detalhes, `resposta` as do cartão do topo, do divisor e dos potes — `textosDivisor`, `textosPote`; frase nova mora num dos dois, nunca no componente nem em `components/resultado/pote-comum.ts`), `schema` (zod + `validarPerfil`), `projecao` (metas), `categorias` (catálogo de gastos fixos), `renda` (bruto → líquido), `beneficios` (vales: o que cada um paga e o desconto do VT), `decimo-terceiro` (o 13º como entrada extra dos prazos), `juros-compostos` (a conta de juros compostos mês a mês: a da calculadora e a do simulador), `simulador` (o "E se você mantiver?" do plano), `organizacao` (grupos sobre o que sobra + projeção da meta), `divisor` (o que sobra em %: limites dos potes, reescala por `baseReferencia`, simulação dos ritmos), `marcos` ("Seu caminho": marcos com prazo e mês), `metas-catalogo` (metas e grupos sugeridos, com ícone), `datas` (datas "AAAA-MM-DD" e o hoje no fuso do Brasil), `dias-uteis` (calendário de feriados nacionais da renda fixa), `investimentos` (catálogo, validação e posição dos investimentos) e `carteira` (o valor de hoje, o resumo e o mês a mês da carteira) — ver "Carteira de investimentos". Importar sempre via `@/domain`.
- `src/lib/` — `format` (formatBRL, formatPct, formatMeses, parseBRL, mascaraInteiroBRL), `storage` (localStorage seguro: readJSON/writeJSON/removeKey + STORAGE_KEYS), `api` (cliente da API da conta: cadastrar, entrar, esqueci/redefinir a senha, confirmar o e-mail, /me, trocar a senha, exportar, excluir), `sessao` (sessão, retorno pós-login, `useSessao`, `confirmarSessaoNoServidor`), `pdf` (`gerarPdfDoPlano`: monta o PDF do plano no navegador — ver "PDF do plano"), `api-investimentos` (o cliente das rotas `/investimentos` e `/indices`, com a tradução null ⇄ ausente), `decimal` (números com vírgula digitados em pt-BR: quantidade, preço, taxa), `utils` (cn).
- `src/components/ui/` — shadcn estilo base-nova sobre `@base-ui/react`. `brand/logo` (`<Logo />`, `<LogoMark />`). Componentes de página em `home/`, `onboarding/`, `resultado/`, `calculadoras/` (a calculadora de juros compostos e o gráfico de crescimento), `conta/` (ContaLink, o ícone de conta do header, BotaoPdf + gaveta do convite, os formulários de conta e as telas de entrar e da /conta — ver "Conta"), `pdf/` (o conteúdo e o desenho do PDF do plano — ver "PDF do plano"), `investimentos/` (a carteira: a página, as gavetas, os formulários e os gráficos — ver "Carteira de investimentos").
- `src/app/` — `/` home · `/plano` onboarding (9 perguntas, uma por tela, passo em `?p=N`) · `/plano/resultado` · `/calculadoras/juros-compostos` (calculadora aberta: indexável, sem conta, não salva nada) · `/entrar` (e-mail e senha; também abre o link "Confirme seu e-mail", `#token=`) · `/criar-conta` · `/esqueci-senha` · `/redefinir-senha` (`#token=`) · `/conta` (e-mail confirmado ou não, senha, sair, baixar e excluir os dados) · `/investimentos` (a carteira, só com conta). As telas de conta e a carteira são noindex e montam o próprio ToastProvider.

## Renda bruta → líquida

Quem é CLT pode informar o **bruto**; o app calcula o líquido com INSS + IRRF (`src/domain/renda.ts`) e é o líquido que vai pra `Perfil.rendaMensal` — todo o motor continua trabalhando com o que cai na conta.

- As tabelas ficam em `TABELAS_FOLHA` (config.ts), num literal só: atualizar em janeiro é editar dados. `renda.test.ts` compara a data de hoje com `vigenciaAte` e **fica vermelho sozinho quando a tabela vence**.
- Arredondar UMA vez no fim de cada etapa (INSS, depois IRRF, depois o líquido). Somar faixas já arredondadas erra centavo — há teste que prova.
- O redutor da Lei 15.270/2025 usa o teto literal da tabela, não a fórmula (a fórmula em R$ 5.000 arredonda pra 312,90 e vira imposto negativo).
- **Plano de saúde não entra aqui**: é gasto fixo. Descontar dos dois lados tira o mesmo dinheiro duas vezes.
- **Vale-transporte só entra quando a pessoa informa o VT** (pergunta 1): aí o vale paga o transporte da lista e o holerite desconta até 6% do bruto, nunca mais que o vale (`descontoDoValeTransporte`, `Holerite.valeTransporte`). Quem informou o que cai na conta já recebeu com o desconto feito.
- PJ e informal informam o que cai na conta — sem o anexo do Simples e o Fator R não existe conta honesta. Pra eles, o grupo "Imposto" aparece sugerido na tela de organização.

## Vales e 13º

**Vales** (`Perfil.beneficios`, pergunta 1, embaixo do salário; `beneficios.ts`): VR, VA, VT e "Outro" com nome. Vale não é dinheiro na conta, então **entra no plano só até o valor dos gastos fixos que ele paga** (`aplicarBeneficios`). O resto fica no cartão (`Plano.beneficios.semUso`) e a tela diz que não vira dinheiro guardado.

- **Quem paga cada gasto é escolha da pessoa** (pedido do dono, 26/11/2026: "um campo nas despesas perguntando se pode ser pago com o vale ou vai ser direto com o salário"): `GastoFixo.pagoCom` ("salario" ou o tipo do vale), na pergunta dos gastos (cada gasto ganha "Pago com: Salário | VR | VT…" quando há vale) e no bloco "Seu vale" da aba Dividir (`seu-vale.tsx`, grava no perfil na hora). Primeiro valem as escolhas; depois, SÓ nos gastos sem escolha, o automático de antes: VR e VA pagam `refeicao` e `mercado`, VT paga `transporte_publico` e `combustivel`, "Outro" paga o que sobrou. Sem nenhuma escolha o resultado é o de antes, centavo por centavo. `pagamentos` diz quanto cada vale paga de cada gasto, e `quemPaga` é o marcado da tela (a mesma conta do plano).
- O vale fica à vista: o topo diz "+ R$ X de vale pagando contas" (`RespostaPlano.vale`) e a aba Dividir tem "Seu vale" (os vales, quanto pagam, o que fica no cartão e quem paga cada conta).

- A parte que paga soma do lado de quem entra (`Resumo.beneficios`; excedente = renda + beneficios − custos). O custo continua cheio: é ele que dimensiona a reserva sugerida (quem perde o emprego perde o vale junto).
- A pergunta dos gastos lembra quando um vale não acha gasto pra pagar (`beneficiosSemGasto`) e mostra "Os vales pagam R$ X disso" com a mesma conta do motor.
- Lista vazia sai do perfil como ausente (o plano de quem não tem vale não muda).

**13º** (`Perfil.decimoTerceiro`, pergunta 2, embaixo de "fixo ou varia?"; `decimo-terceiro.ts`): CLT responde "usar no plano?", PJ "seu contrato paga?"; informal não é perguntado e o motor ignora. Trocar o tipo de renda limpa a resposta.

- **Nunca entra no aporte do mês** (ele não existe nos outros onze): entra como entrada extra nas projeções, **inteiro, em dezembro, no passo da vez** — o que passar segue pro passo seguinte no mesmo mês. O mês a mês do plano não muda; os prazos encurtam.
- Valor: o líquido de um mês (+ o desconto do VT de quem informou o bruto, que não sai do 13º). Mês: `primeiroMesDoDecimo` (dezembro até o dia 20; depois, o do ano que vem).
- **O motor só conta o 13º com a data** (`OpcoesMotor.hoje`). Sem ela, os prazos são os de sempre, bit a bit — há teste. A tela do plano passa `hoje` em `gerarPlano` e em `simularRitmos`; chamada nova que mostre prazo precisa passar também.
- **Sem 13º, o código de antes roda intacto**: cada projeção tem o ramo `extra === null` com a conta antiga. Com ele, a trava de juros das dívidas compara um ano com o outro (`Cronograma.ciclo`), e a sobra do 13º no mês em que um passo fecha é carregada pro seguinte (`sobraParaAMeta` leva a última pra meta).
- A meta recebe o 13º por `decimoNaMeta` (marcos.ts), que o cartão, o caminho e os segmentos de ritmo usam igual. O cartão do topo diz "Os prazos já contam com o 13º…" (`RespostaPlano.decimo`) e "Sua meta" cita "o 13º todo dezembro" (`MetaNoCaminho.decimoPorAno`).

## Ritmo

`Perfil.ritmo` (leve · equilibrado · acelerado) decide **quanto** do que sobra vira aporte — nunca a ordem da cascata. A tabela é `PROPORCAO_APORTE[ritmo][degrau]`: **Leve 10%, Equilibrado 20%, Acelerado 30% do que sobra; com dívida cara (degrau 1), o dobro (20/40/60%)** — decisão do dono em 26/11/2026 ("Leve 45%" era irreal; "pé no chão", perto da regra de guardar 10–20%). Quem não escolhe recebe o equilibrado.

- **Leia sempre por `proporcaoAporte(ritmo, degrau)`/`aportePorDegrau`.** O aporte do mês e as projeções ("zera em X meses") precisam sair da mesma conta; dois leitores independentes fazem a tela prometer um prazo que o aporte não alcança.
- Piso **da sugestão**: nenhum ritmo SUGERE deixar a pessoa com menos de 10% da renda livre (`MARGEM_MINIMA_CORTE`), e nenhum guarda menos que o equilibrado por causa do piso. `Plano.piso` conta pra tela quando isso mordeu.
- `Perfil.aporteEscolhido` sobrescreve o ritmo: é a pessoa mexendo na % do "Guardar". Entra pelo mesmo acessor, então as projeções acompanham. **Não passa pelo piso** (decisão do dono: "liberdade total com o dinheiro dela" — à mão vai até 100%): só o excedente limita (`min(escolhido, excedente)`), e a tela nunca precisa corrigir o que o motor devolve.

## Organizar o que sobra (grupos)

A pessoa divide em **porcentagem** o que sobra (excedente = renda − custos = 100%) em até 6 potes, com até 5 itens cada. O primeiro é "Guardar", do sistema (a % dele é o aporte). O resto é o pote "Pra você", que não é gravado e **não tem mínimo**: vai de 0% a 100% (`limitesDoDivisor`, em `divisor.ts`). Quem protege a pessoa de ficar sem nada é a sugestão dos ritmos, nunca uma trava na escolha dela.

- **A soma dos potes fecha em 100% da sobra**: cada [+] para no teto do pote (o valor dele + o que está no "Pra você"). Dado antigo que passa da sobra **avisa** e oferece "Ajustar proporcionalmente", que reparte a sobra na proporção dos potes.
- Cada pote aceita % (± de 5 ou tocando na %) **e o valor exato em R$** (tocando no "R$ X/mês" embaixo do nome): 2.500 fica 2.500, a % é que se ajusta.
- **A meta mora no cartão do topo, no passo dela do caminho** (`jornada.tsx`): o ícone, "já tem de alvo", a % e a barra (`cartaoDaMeta` em `cartao-meta.ts`). O "até quando" do cartão é o caminho inteiro (`caminhoDoPlano().marcos`), **com o nome colado em cada prazo**: "Cartão quitado em 3 meses", "Dívidas quitadas em 8 meses", "Viagem em 2 anos e 3 meses" (`ehMarcoDaMeta` acha o marco da meta, também fundido: "caras+meta"). Prazo sem nome ao lado vira o prazo da meta na cabeça de quem lê: "por 1 mês" sozinho, mesmo com a frase "Esse é o passo de agora" embaixo, foi lido como "1 mês até a meta" duas vezes. Com tudo feito (ou guardar sem meta) o cartão cai na linha de sempre (`TempoResposta`: "em 1 ano, R$ X guardados", "Meta já garantida") e a barra da meta vai embaixo dela. `EtapasResposta` continua no domínio, mas a tela não usa mais. O cartão "Sua meta" e a lista "Seu caminho" separados saíram em 26/11/2026: repetiam o mesmo prazo três vezes.
- O formato gravado continua em **reais** (`Grupo.valor`, `aporteEscolhido`); a % é derivada na leitura. Junto dos potes vai `baseReferencia` (a sobra na hora de gravar): quando a sobra muda, `reescalarGrupos` mantém a **mesma %**. Sem ela (dado antigo), vale a base atual até a próxima gravação.
- Porcentagem e "ajustar proporcionalmente" usam maior resto em centavos, nos dois níveis (grupos e itens), pra soma fechar em 100% e no centavo.
- Cada grupo tem `contaParaMeta` (entra na soma da meta principal) e `rendimentoMensal` opcional, digitado pela pessoa — o app nunca sugere taxa nem onde investir. O rendimento fica **à vista na linha do pote** ("Rende 0,8% ao mês" + lápis, em `pote-linha.tsx`), não na gaveta ⋯; o cartão do topo diz quantos meses ele adianta a meta.
- O dinheiro do plano só conta pra meta no degrau 4: antes disso ele vai pras dívidas.
- **Reserva de emergência é pote opcional** (decisão do dono, 26/11/2026: o fôlego e a reserva "só complicam o entendimento"): o pote sugerido "Reserva" (`SLUG_GRUPO_RESERVA`, não conta pra meta) e um convite de um toque na aba Dividir com quanto seria bom ter (`Plano.reservaSugerida`: 3 meses dos custos com renda fixa, 6 com renda que varia, e o que está guardado fora da meta). Os Detalhes mostram a mesma sugestão. Nunca segura dinheiro nem atrasa a meta.
- **O que já está guardado pode entrar na meta** (`Meta.guardados`, em potes com valor e rendimento; `guardado-meta.ts`). O onboarding pergunta ("Não, é minha reserva" · "Só o que passa da reserva" (recomendado) · "Tudo" · "Outro valor") e a tela do plano tem o bloco "Já guardado pra {meta}" (`ja-guardado.tsx`). Regras: o que vai pra meta começa a meta; o resto do guardado fica fora dela (é com ele que a reserva sugerida compara). "Só o que passa da reserva" continua sendo a opção recomendada, mas pôr tudo na meta não cria passo de reserva: a tela só lembra do pote Reserva; a projeção começa desse saldo, cada pote rendendo a sua taxa desde o mês 0; a soma nunca passa do `guardado` (o motor limita na leitura, o schema não trava — baixar o guardado depois não pode fazer o plano sumir). `guardados` ausente = não respondeu; `[]` = não. Antes do degrau 4 o "Entra na meta" do Guardar é ignorado (senão o mesmo real contava duas vezes): a parte do plano entra na meta a partir do início dela (`projetarMetaDoPlano`).
- **Uma projeção da meta só**: o caminho do cartão do topo, "Sua meta" (detalhes) e o tempo do cartão usam `caminhoDoPlano().meta` (`marcos.ts`). Não projete a meta de novo num componente.
- **Menos de R$ 1 livre é resíduo de centavos e vale 0** (`LIVRE_MINIMO`): o motor guarda o aporte em reais inteiros, então sobra de R$ 1.000,55 com o Guardar em 100% deixa R$ 0,55 de fora. O cartão (`respostaDoPlano`) e o divisor (`livreQueConta`, `tetoEmReais`, `pctDoGuardar`) dão o MESMO R$, a MESMA % (100, não 98) e o mesmo "nada livre" — há teste cruzando os dois em `usar-organizacao.test.ts`. A equação do topo do divisor mostra a sobra arredondada ("= R$ 1.001 pra dividir"), sem centavos, como todo dinheiro na UI.
- Trocar de ritmo encolhe os outros potes que não cabem com `outrosPotesQueCabem` (domínio), a mesma função que projeta o prazo de cada ritmo no cartão.
- Os grupos ficam em `STORAGE_KEYS.organizacao`, **fora do perfil**: o perfil é revalidado inteiro a cada render e uma árvore estranha não pode derrubar o plano da tela.

## Tela do plano (/plano/resultado)

Pedido do dono (26/11/2026): "mais enxuta, só o mais importante, mais dinâmica, UI mais leve". No celular ela caiu de ~4.000px pra ~2.100–2.500px, e nada do plano sumiu: o que não está à vista mora numa aba.

- **O cartão do topo responde tudo sozinho** (`resposta.tsx`, superfície `surface-hero`), em três zonas separadas por um fio: QUANTO (o número grande, a % do que sobra e o `fecho` com o que fica livre), ATÉ QUANDO (o caminho com nome em cada prazo e a barra da meta — `jornada.tsx`) e o RITMO.
- **O resto vai em abas** (`abas-do-plano.tsx`, Base UI Tabs): **Dividir** (o divisor e o "Já guardado") · **Simular** · **Detalhes**. Os painéis ficam montados (`keepMounted`): o que foi digitado no simulador e as gavetas dos potes não se perdem ao trocar. O painel novo entra do lado da aba escolhida (`painel-aba` + `data-activation-direction`).
- **Detalhes são assuntos que abrem e fecham** (um `<details>` por assunto, fechados de saída). `abrirDetalhes(secao)` é um evento da janela: a aba Detalhes fica ativa e o item abre, rola até a vista e recebe o foco ("Por quê?" do cartão, "Ver as dívidas", "Entenda" do bloco final). No modo corte não há abas: os detalhes vêm direto, embaixo da frase do `semDivisor`.
- Em lg são duas colunas: o cartão à esquerda, preso no topo **só em tela alta** (variante `tall`, min-height 54rem — num notebook baixo o ritmo ficaria cortado), e as abas + o bloco final (PDF, ajustar, começar do zero, aviso) à direita.
- Contagem de meses no `CountUp` nunca formata menos de 1 (`formatMeses(0)` é "agora": piscava "Cartão quitado em agora" no primeiro quadro).

## E se você mantiver? (simulador)

Na aba "Simular" da tela do plano: quanto vira guardar um valor por mês. Enxuto (pedido do dono, 26/11/2026): os atalhos de tempo (6 meses, 1, 2, 5, 10 e 20 anos — `PERIODOS_DA_TABELA`; começa em 5 anos), o número grande com a barra guardado × rendimento e uma linha com os valores que a conta está usando (`textosSimulador.resumo`). Os campos (o que já tem, o valor, o rendimento, outro tempo — anos ou meses, até 50 anos — e o 13º) ficam atrás de "Mudar os valores"; tempo digitado que não é atalho desmarca os atalhos. A tabela saiu: cada linha dela é um atalho, e a tabela completa mora na calculadora. A conta é `guardarPor` (`simulador.ts`), com a convenção de mês das projeções; as frases, `textosSimulador` (resposta.ts).

- **É simulador, não plano**: começa com o que ela já tem guardado (`perfil.guardado`, editável: "Já tenho guardado"), o valor do Guardar (`resposta.valorMes`, segue o ritmo enquanto ela não digitar outro), o rendimento do pote Guardar e o 13º quando ele entra no plano (dá pra desmarcar). Nada do que ela muda ali é gravado.
- **A conta é uma só com a calculadora** (`evolucaoMensal` em `juros-compostos.ts`): mesmos dados, mesmo número — há teste cruzando os dois. Embaixo do simulador, o link pra calculadora.

## Calculadora de juros compostos (/calculadoras/juros-compostos)

Valor inicial, valor mensal, taxa (ao mês ou ao ano) e período (meses ou anos, até 50 anos). Mostra o valor final, o investido e os juros (com a barra de composição), o gráfico de crescimento (`grafico-crescimento.tsx`) e a tabela do total sobre o investido, mês a mês ou ano a ano.

- Os campos ficam em duas colunas a partir de 640px (valores em cima, taxa e período embaixo) e o resultado logo abaixo deles, com o "Limpar". Taxa e período têm a mesma cara (`CampoComUnidade`): número + `Segmented` de mesma largura + uma linha "Equivale a…".

- **Nada é salvo**, e nenhum campo vem com taxa: o app não sugere quanto um investimento rende.
- Depósito no fim do mês; **taxa ao ano vira a mensal EQUIVALENTE** (`taxaAoMes`: 12% a.a. = 0,9489% a.m.), nunca a divisão por 12 — há teste provando que 1 ano dá exatamente 12%.
- Gráfico (skill de dataviz): forma de destaque — juros em `chart-1`, investido em `chart-base` (cinza com tom próprio no escuro, validado contra o card nos dois temas). Colunas ≤ 24px, 2px de respiro, eixo com números redondos (`marcasDoEixo`, `lib/eixo.ts`) e `formatBRLCurto` ("R$ 50 mil"). Hover/toque mostra o valor da coluna; o leitor de tela ouve o resumo e tem a tabela.
- Links pra ela: no cabeçalho (na linha a partir de 768px; no celular, no menu), no rodapé de toda página e no fim do simulador.
- Rendimento só o que a pessoa digitou (campo vazio = não rende); o app não sugere taxa. Sem rendimento, a tabela mostra só o total (a coluna "Você guarda" seria igual).
- Diz que os valores não descontam a inflação e, nos degraus 1 e 3, que o valor ainda vai pra dívida.

## A cascata (o produto)

Todo excedente do mês desce nesta ordem; um degrau só recebe quando o anterior está satisfeito:
`01 dívida cara (>30% a.a.) → 03 dívida média → 04 metas`.
O fôlego (00) e a reserva (02) saíram da cascata em 26/11/2026 (decisão do dono); os números dos degraus ficaram pra não mudar o que já está gravado. Por dentro, o motor ainda passa `Folego`/`Reserva` pras projeções, sempre prontos (ok, falta 0), e o `Plano` não os expõe: quem quer reserva tem o pote opcional.
Se excedente ≤ 0, o plano é de corte, não de aporte. O plano separa `aporte` (vai pra cascata) de `livre` (gasto variável, sem culpa).

## Gastos fixos

Não existe um campo único somando tudo: a pessoa escolhe categorias e informa o valor de cada uma (`Perfil.gastosFixos`). É isso que deixa o plano de corte dizer **onde** cortar, e não só quanto. `Resumo.custoFixo` é a soma, derivada pelo motor.

O catálogo vive em `src/domain/categorias.ts` e é a fonte da verdade. Cada categoria tem `slug`, `nome`, `grupo` e `icone` (nome do componente lucide, desenhado por `components/categorias/icone-categoria.tsx` — ícone desconhecido cai no padrão `Tag`).

- **Slug publicado nunca muda**: já está no localStorage de quem usou. Para aposentar uma categoria, tire da lista; não renomeie o slug.
- Mexeu no catálogo? No backend: `yarn motor:sync`, uma migration com o INSERT/UPDATE do catálogo global (é pela migration que o Postgres de teste e o de produção recebem as categorias — ver `20260928000000_categoria_refeicao`) e `yarn prisma:deploy` no banco local. `yarn db:seed` realinha nome, ícone e ordem num banco que já existe.
- O grupo `moradia` fica fora do onboarding: moradia é a pergunta 5, com lógica própria de pulo.
- `SLUG_OUTRO` é a categoria livre — a pessoa dá o nome e o ícone é o padrão. É o único slug que pode repetir na mesma lista.

## Conta (e-mail e senha: o PDF e a carteira)

Duas entradas claras, "Criar conta" e "Entrar". **A conta só passa a valer quando o e-mail é confirmado** (decisão do dono, 14/10/2026): criar conta NÃO entra — mostra "Confirme seu e-mail" (`ConfiraConfirmacao`, em `confirmar-email.tsx`) com "Mandar de novo" (60 s, `POST /auth/reenviar-confirmacao`) e "Usar outro e-mail"; o link do e-mail (`/entrar#token=`) confirma e já entra. Entrar antes de confirmar volta 403 `EMAIL_NAO_CONFIRMADO` (`ehEmailNaoConfirmado`): o `FormEntrar` mostra a frase da API e o botão "Mandar o link de novo" (`ReenviarConfirmacao`, que também aparece na `/conta` de conta antiga não confirmada). O link mágico saiu da interface e da API.

- **Telas** (`src/components/conta/`): `/criar-conta` e `/entrar` usam os formulários de `form-conta.tsx` (`FormCriarConta`, `FormEntrar`), que só falam com a API. O `FormCriarConta` avisa que o link foi (`onLinkEnviado`, sem sessão: a página e a gaveta do PDF trocam pro "Confirme seu e-mail"; a gaveta grava o retorno com o motivo "pdf" e, quando ela confirma noutra aba, o evento storage troca a gaveta pro "Baixar PDF"). O `FormEntrar` entrega a sessão pro dono da tela (`onSucesso`): a página grava e volta pro retorno (`concluirEntrada` em `comum.ts`, que também deixa o toast pro destino), a gaveta do PDF grava e segue pro PDF, a `/conta` grava e fica. `/esqueci-senha` → "Confira seu e-mail" (reenvio em 60 s, `form-email.tsx`); `/redefinir-senha#token=` → senha nova → entra. `/entrar#token=` é o link "Confirme seu e-mail" do cadastro.
- **Senha** (`campo-senha.tsx` + `validacao.ts`): regras e frases **iguais às do servidor** (8 a 128, só espaços não vale), nunca aparada nem normalizada. `autoComplete` "new-password" (criar, redefinir, trocar) ou "current-password" (entrar, senha atual). Olho com `aria-pressed` e nome fixo. Erro de campo da API (`details`) cai no campo certo (`errosDaApi`); foco no primeiro campo com erro.
- **O PDF só sai com conta conferida no servidor.** `BotaoPdf.baixar()`: sem sessão → gaveta (`convite-conta.tsx`, abas "Criar conta | Já tenho conta"); com sessão → `confirmarSessaoNoServidor()` (GET /me NOVO a cada toque, não o cache de `validarSessaoEmSegundoPlano`): 401 tira a sessão e reabre a gaveta em "Já tenho conta" com "Sua sessão venceu…" e o e-mail preenchido; rede/5xx avisa e **não** segue; ok → `gerarPdfDoPlano`. Sessão falsa ou vencida no localStorage não passa. Quando quem tirou a sessão foi a validação ao carregar a página (401 antes do toque) ou a validade passou, `sessaoVencida()` (`@/lib/sessao`) guarda o e-mail pelo resto do carregamento e a gaveta abre do mesmo jeito; `sair()` e uma sessão nova apagam o recado.
- **Retorno**: `guardarRetorno`/`lerRetorno` levam pra onde voltar (e o e-mail digitado, de uma tela de entrar pra outra — nunca na URL). As telas de entrar nunca são retorno (`caminhoInterno` recusa: seria laço).
- **`/me/senha` nunca responde 401 por senha atual errada** (vem 400 com `details.senhaAtual`): no front, 401 é sempre sessão vencida.
- **Senha nova derruba as sessões de antes** (no servidor, inclusive a de quem trocou): `trocarSenha` devolve uma sessão nova e a `/conta` grava no lugar da velha (`senhaSalva`); nos outros aparelhos o próximo pedido é 401 → "sessão venceu". O `/redefinir-senha` já entra com a sessão que a API devolve.
- **Todo `<form>` com senha tem `method="post"`** (`formularios.test.ts` confere): o HTML chega antes do React e um Enter antes da hidratação usaria o GET nativo, com a senha na URL.

## PDF do plano

"Baixar PDF" (`BotaoPdf`, no bloco final da tela do plano) baixa `dindin-plano-AAAA-MM-DD.pdf` (data de São Paulo): A4, 2 páginas no plano comum, com a marca, o rodapé "Página X de Y" e o aviso da CVM 19.

- **Gerado no navegador** (`@react-pdf/renderer`, `src/lib/pdf.ts`): o plano continua sem ir pro servidor, e as frases de privacidade e a gaveta do convite ("Ele é montado aqui no seu navegador") seguem verdadeiras. A biblioteca é pesada e entra por **import dinâmico** no toque, fora do pacote da página. A fonte é a Nunito estática de `public/fontes/` (400/700/800, licença OFL ao lado), registrada por `registrarFontes(base)`: a URL do site no navegador, o caminho no disco nos testes.
- **O PDF diz o mesmo que a tela**: `conteudoDoPlano` (`components/pdf/conteudo-do-plano.ts`, puro e testado) lê só o que `resultado.tsx` já calculou (`entradaPdf`: a resposta do cartão do topo, os marcos do caminho, o cartão da meta, a organização dos potes) e o plano (`resumo`, `alocacoes`, `decisao`, `dividas`, `gastosFixos`, `proximosPassos`, `corte`). Nunca recalcula nem projeta de novo: as frases do plano vêm prontas de `domain/textos`/`resposta`, e no `conteudo-do-plano.ts` só moram os rótulos do papel ("Separe por mês", a nota do "Sai", "Rende 0,80% ao mês"). O prazo vai colado no nome ("Cartão quitado em 3 meses"), como na tela.
- **O desenho** (`documento-do-plano.tsx`) não é DOM: flexbox do react-pdf e as cores de `CORES`. Título de seção vai preso aos primeiros filhos num bloco `wrap={false}` (`Secao juntoDoTitulo`); o `minPresenceAhead` não segura título nenhum quando o próximo bloco é `wrap={false}`. O último pote vai junto do "Pra você", que fecha os 100%.
- **Armadilhas do react-pdf 4.9**: `lineHeight` na `Page` (herdado) faz sumir os textos com `render` (o número da página), então o `lineHeight` mora em cada estilo de texto. As ligaduras da Nunito ("fi", "fl") viram um glifo só e quebram o texto copiado ("profssional"); por isso `fontFeatureSettings: { liga: false, clig: false }` na página. Texto `render` com `position: absolute` precisa de `left` e `right`.
- **Testes**: `conteudo-do-plano.test.ts` (o texto) e `documento-do-plano.test.ts` (o arquivo de verdade em Node: PDF válido, páginas, Nunito embutida; o plano comum, o de corte e o máximo de 6 potes × 5 itens), com os planos de `planos-de-exemplo.ts`, montados pelas mesmas funções da tela. Pra olhar os arquivos: `PDF_SAIDA=<pasta> yarn test src/components/pdf`.

## Carteira de investimentos (/investimentos)

Pedido do dono (26/11/2026): uma dashboard pra registrar todos os investimentos, "bonita, com gráficos", como a dos apps de carteira — **só pra quem tem conta**. Os dados moram na API (módulo `investimentos` do dindinBackend, ligado à conta), pra ver de qualquer aparelho; o plano continua no navegador e sem cadastro.

- **A regra é do domínio e vale nos dois lados**: `investimentos.ts` (catálogo, schemas zod, sequência, posição) e `carteira.ts` (valor de hoje, resumo, mês a mês) vão pro motor do backend pelo `yarn motor:sync`, e a API valida com os MESMOS schemas — as mensagens da tela e do `details` da API são as mesmas. Os formulários validam antes de mandar (`components/investimentos/formulario.ts`, testado) e o erro do servidor cai no campo certo (`errosDoServidor`: `lancamento.quantidade` → quantidade, `cotacao.valor` → o "hoje").
- **11 tipos** (`CATALOGO_CLASSES`, slug publicado não muda), em dois **modos**: *cotas* (ações, FIIs, ETFs, BDRs, exterior, cripto — quantidade × preço; quantidade inteira na bolsa, até 6 casas no exterior e 8 na cripto) e *valor* (Tesouro, renda fixa, fundos, previdência, outros — o dinheiro aplicado e resgatado). Subtipos (CDB, LCI, Tesouro IPCA+, VGBL…) em `SUBTIPOS`; o título do Tesouro traz o indexador.
- **Operações**: compra, venda e provento (`NOME_LANCAMENTO` muda com o modo: aplicação, resgate, rendimento). Data "AAAA-MM-DD" (um dia, não um instante), nunca depois de hoje. **Venda nunca passa do que a pessoa tinha naquele dia**, e venda/provento só depois de uma compra (`conferirSequencia`; no mesmo dia, compra antes da venda). Apagar a compra que sustenta uma venda é recusado pelo servidor.
- **Posição** (`posicaoAte`): preço médio ponderado com as taxas; a venda tira o custo médio e o resto vira *realizado* (o preço médio não muda na venda). No modo valor, o resgate devolve primeiro o aplicado. *Resultado* = variação + realizado + proventos; *retorno* = resultado / tudo o que já foi aplicado.
- **Valor de hoje** (`FonteDoValor`): cotas = o preço mais novo que se conhece (a cotação informada ou o da última operação — nunca zero); valor = o último saldo informado + o que entrou e saiu depois, corrido pela taxa quando há. Renda fixa **prefixada** corre pela taxa em dias úteis/252 (`dias-uteis.ts`: feriados nacionais fixos + Carnaval, Sexta-feira Santa e Corpus Christi pela Páscoa, e 20/11 desde 2024). **CDI, Selic e IPCA** correm pelos índices oficiais que a API busca no Banco Central (`GET /indices?desde=`, `buscarIndices`), pedidos só quando algum título precisa (`inicioDosIndices`); sem índice, o título cai pro saldo informado e a tela avisa. A tela sempre diz de onde veio o valor ("preço de 20/11", "calculado pela taxa", "preço da última operação") — quem lê precisa saber se o ganho é de verdade.
- **Valores brutos**: nada desconta IR, come-cotas ou custódia; renda fixa é "na curva", não a preço de mercado. O aviso no fim da página diz isso.
- **Nunca sugere**: nenhum campo vem com taxa, e os exemplos de código são de mentira (ABCD3). O app registra; não recomenda ativo, taxa, banco ou corretora.
- **Tela** (`components/investimentos/`): sem sessão, o `PainelEntrar` com retorno pra cá; vazia, o convite com um atalho por tipo; com investimentos, a faixa de filtros, o cartão do patrimônio (`surface-hero`, com a tendência do período), "Onde está seu dinheiro" (a pizza), o mês a mês ("Rendeu {período}" + evolução: área do patrimônio + linha do aplicado; aportes e proventos em colunas) e a lista num cartão só, agrupada por tipo, com busca e ordem. Gráficos pela skill de dataviz: `chart-1` + `chart-base`, linhas de 2px, área a 10%, colunas ≤ 24px, régua + dica no hover/toque, setas do teclado mês a mês, "Ver em tabela" em todo gráfico; as animações (`traco-desenha`, `area-surge`, `grow-in-y`, `fatia-pizza`) ficam no fim do `globals.css` e somem com reduced-motion.
- **Pizza por tipo** (pedido do dono, 26/11/2026: "a porcentagem do meu dinheiro em relação ao tipo de investimento"; antes eram barras ranqueadas): rosca com o total no meio, "Por tipo | Por investimento" (com um tipo só no filtro, já vem por investimento), legenda ao lado com nome, % (fecham 100) e valor escritos — é ela o par acessível, a rosca é `aria-hidden`. **A cor segue o tipo, nunca a posição**: `coresDosTipos` numera pela carteira INTEIRA de hoje (6 cores, do 7º tipo em diante cinza), e filtro nenhum repinta fatia. Por investimento, cada fatia tem a cor do tipo e elas vêm juntas por tipo; os menores somam numa fatia cinza. Tokens `--cat-1…6` + `--cat-cinza` (fim do `globals.css`), validados com o script da skill em TODAS as duplas, cinza incluído, nos dois temas: cor nova ali passa pelo validador de novo.
- **Filtros** (`filtros.ts`, puro e testado; fica fora do `domain/` porque é jeito de mostrar e não vai pro backend): **tipo** (botões que ligam e desligam; vale pra página inteira — o cartão diz "Só Ações e FIIs · 51% do seu patrimônio", e a % de cada tipo na lista é sempre da carteira inteira) e **período** (3, 6, 12 meses, o ano corrente, tudo; padrão 12 meses; vale pra tendência, os proventos do cartão, o "Rendeu" e os gráficos mês a mês — a pizza é sempre a de hoje). **Rendeu** = vale no fim − valia no começo − o que entrou + o que saiu + proventos; a % é sobre o que valia no começo + o que entrou, e em "Tudo" bate com o ganho total (há teste). A lista tem busca (sem acento, por pedaços: nome, código, emissor, tipo) e ordem (valor, ganho, nome) dentro de cada tipo. Os filtros não ficam gravados.
- **Gavetas**: "Adicionar investimento" (tipo → formulário; um POST cria o investimento, a primeira operação e o preço/saldo de hoje) e a do investimento (detalhe, histórico e as vistas de operação, preço/saldo, editar e excluir **dentro da mesma gaveta** — nunca gaveta em cima de gaveta). Cada mudança espera o servidor (sem otimismo) e troca o investimento pelo que ele devolve; 401 tira a sessão e volta pro entrar.
- No cabeçalho o link chama **"Carteira"** (com "Investimentos" a linha transborda 6px em 768); no menu do celular, "Carteira de investimentos".

## Regras de produto

- Zero anúncio em `/plano/**`. Sempre. Mesmo depois do AdSense.
- O plano funciona sem conta. A conta é opcional, grátis, com e-mail e senha, e serve pra baixar o PDF do plano e pra guardar a carteira de investimentos (`/investimentos` é a única tela que exige conta); a API guarda o e-mail, a senha protegida (hash, nunca em texto) e os investimentos registrados — as frases de privacidade (FAQ, "O que o dindin não faz", rodapé, /conta, formulários de conta) já dizem isso. A sessão fica em `STORAGE_KEYS.sessao`, lida por `lerSessao`/`useSessao` (`@/lib/sessao`), nunca direto. Hoje o plano não sai do navegador (o PDF também é montado nele) — se o PDF passar a ser gerado no servidor, revisar as frases de privacidade (hero, FAQ, "O que o dindin não faz", rodapé) e a da gaveta do convite (`convite-conta.tsx`).
- Estado do usuário fica em localStorage via `@/lib/storage`, com as chaves de `STORAGE_KEYS`. Toda leitura/escrita já é protegida; nunca acessar `window.localStorage` direto. `writeJSON`/`removeKey` avisam os assinantes **desta** aba — o evento `storage` do navegador só chega nas outras, e sem esse aviso a tela não se redesenha depois da própria escrita.
- Campo novo no perfil: opcional no zod e **sem `.default()`** (default mudaria o snapshot de todo plano já gravado), e precisa entrar na allow-list de `sanearRespostas` — o que não está lá some no F5.
- O resultado nunca fica atrás de cadastro.
- Tom do texto: direto, acolhedor, sem julgamento, sem jargão. "quite o cartão", não "otimize seu passivo". Sem exclamação em excesso, sem emoji no corpo.
- Nunca recomendar produto, banco, corretora ou emissor. Alocação só por classe de ativo. Disclaimer educacional visível na tela do plano.
- Dinheiro na UI: `formatBRL(v)` sem centavos. Colunas de valores com a classe `tnum`.

## Design

- Fonte: Nunito, já aplicada por `font-sans`/`font-heading`. Títulos `font-extrabold tracking-tight`; corpo `font-normal`; rótulos `text-xs font-bold uppercase tracking-wider text-muted-foreground`.
- Tokens em `globals.css`: `primary` #0d6b4c (esmeralda do logo) · `background` #faf9f4 (papel quente) · `accent` #e4efe9 (verde suave) · `muted` #f1f1eb · `warn`/`warn-soft` #a34328/#f4e7e1 · `ink-2`/`ink-3` cinzas com viés verde. Usar só classes de token (`bg-primary`, `text-muted-foreground`, `bg-warn-soft`, `text-ink-2`). Nunca hex no JSX. Única exceção: o PDF (`components/pdf/documento-do-plano.tsx`), que não é DOM e lê os valores do tema claro da constante `CORES` — mudou um token da marca, mude lá também.
- Radius base 14px (`rounded-lg`). Botão principal `rounded-full`, altura ≥ 48px no mobile. Cards `rounded-2xl border bg-card`.
- Mobile-first: alvos de toque ≥ 44px, uma coluna abaixo de 640px, gutter lateral ≥ 16px, nada com largura fixa maior que a tela.
- Evitar: gradiente roxo/azul, cofrinho, cifrão, seta subindo, emoji como marcador de seção, tudo centralizado, card em tudo, sombra pesada. Ícones `lucide-react` com moderação, sempre com texto ao lado.
- Logo: `<Logo />` (marca + "dindin") e `<LogoMark />` de `@/components/brand/logo`. Herdam `currentColor` — controle pela classe `text-*`.
- Camada visual (pedido do dono, 26/11/2026: "mais estilização e mais animação"), toda em utilitários do `globals.css`, com reduced-motion respeitado em cada um: luz esmeralda + grade de pontos no fundo de toda página (`body::before`/`::after`, tokens `--aurora-*` e `--dot`); `progresso-rolagem` (a linha embaixo do cabeçalho que enche com a rolagem, scroll-driven, sem JS); `glow-cta` com fio de luz no topo e um brilho que atravessa no hover; `tilt` (o cartão inclina na direção do cursor — o `SpotlightTracker` escreve `--px`/`--py`); `flutua` (selos em volta do exemplo da home); `marca-texto` (o grifo do "plano." no título, via `Palavras marcar`); `escada-luz` (o fio que acende em cada degrau ao rolar, view timeline); `barra-viva` (a barra das perguntas); `surface-hero` (cartão claro com luz no canto: topo do plano, resultado da calculadora, telas de conta via `MolduraConta`). Animação ligada à rolagem só com `@supports (animation-timeline: …)`; sem suporte, o elemento fica no estado final ou some (decoração).
- Cabeçalho (`layout/site-header`), o mesmo em todas as páginas (pedido do dono, 14/10/2026): a marca à esquerda; à direita, as páginas (Como funciona, Juros compostos, Montar meu plano, Carteira — o "Montar meu plano" com a MESMA cara de link dos outros, sem botão preenchido) e, depois de uma divisória, isolados no canto, o tema e a conta como botões-ícone de 44px (a conta é o ícone de pessoa; o nome vai no aria-label e na `Dica` do hover). Abaixo de 768px os links viram o hambúrguer (`MenuMobile`: gaveta da direita com todas as páginas, "Meu plano" só com plano salvo, a conta embaixo; o toque fecha a gaveta e só navega quando ela terminou de fechar). As classes dos itens moram em `layout/header-estilos.ts`.
- Unidade de um campo (ao mês | ao ano, meses | anos) e visão de tabela são o `Segmented` (`ui/segmented`), na linha do número e **sempre do menor pro maior: mês, depois ano**. `ChipsRadio` fica pras respostas do plano.
- Estado vazio e erro sempre explicam o que fazer, sem pedir desculpa.

## Next 16 (diferente do que você conhece)

- `PageProps<'/rota'>` e `LayoutProps<'/rota'>` são tipos globais gerados por `next typegen`/dev/build — não importar. `params` e `searchParams` são Promise.
- `useSearchParams` numa página estática **exige** `<Suspense>` acima do componente, senão `next build` falha.
- Cache Components está desligado (modelo anterior). Nada de `use cache`.
- Em dúvida sobre uma API, ler `node_modules/next/dist/docs/01-app/` antes de usar.

## Convenções de código

- Domínio em pt-BR (`Perfil`, `rendaMensal`, `gerarPlano`). Código genérico em inglês (props, handlers, utils).
- Página é Server Component por padrão; `"use client"` só no componente que tem estado ou efeito, não na página inteira quando dá pra evitar.
- Sem `any`. Sem `console.log` em código final. Sem cor literal.
- Testes pra lógica sem tela: o domínio (`src/domain/*.test.ts`), `src/lib` e as peças puras de conta (`src/components/conta/validacao.test.ts`, `comum.test.ts`). A API entra por dublê de `fetch`, nunca a de verdade.
