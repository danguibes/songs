# Lições herdadas — songs

Escrito em 07/12/2026, antes da primeira linha de código, relendo o
`C:\Claude\APP-NOVO.md` e o `CLAUDE.md` da raiz com este site na mão.

O `songs` **não é produto**: é uma página de estudo para os filhos do Danilo,
sem banco, sem login, sem cobrança e sem servidor. O irmão mais parecido não é
nenhum dos produtos, é o `meuglossario/`. Por isso quase todo o `APP-NOVO.md`
cai fora, e esta página é curta de propósito.

## 1. O que vale sem alteração

| lição | de onde veio | estado |
|---|---|---|
| Sem build quando não há o que resolver: HTML, CSS e JS escritos à mão | `meuglossario/` (CLAUDE.md da raiz) | lido |
| Sem dado de demonstração, mock ou seed | APP-NOVO §5.2 | lido |
| Recarregar mantém a pessoa onde estava; voltar devolve a tela anterior | APP-NOVO §5.1 | lido; aqui sai de graça pela rota no `#` |
| `user-scalable=yes`, nunca travar o zoom | APP-NOVO §1.4 | lido |
| Claro e escuro desde a primeira tela | APP-NOVO §1.3 | lido; aqui por variável de CSS, sem Tailwind |
| Falha calada é o inimigo: se a letra ou a tradução não vier, a tela diz | APP-NOVO §11 | lido |
| Medir com controle: toda sonda precisa ter sido vista reprovar | APP-NOVO §3.5 | **medido** (ver parte 3) |
| Commit por caminho explícito | memória `commit-por-pathspec` | lido |
| `noindex` na página, e não `Disallow` | ROBOTS-E-INDEXACAO.md | lido; num site de projeto do Pages o `robots.txt` nem estaria na raiz do domínio |

## 2. O que muda de conclusão aqui

- **"Todo produto nasce no Supabase da SummaLabore" não se aplica.** Não há dado
  de ninguém para guardar: o progresso (estrelas por música e nível) fica no
  `localStorage` do aparelho. Consequência aceita: o progresso não acompanha a
  criança de um aparelho para outro.
- **"Entrada por código" não se aplica.** Não há conta. Isso também é o que
  mantém o site sem nenhum dado de criança em lugar nenhum.
- **"Vite ou Next.js" tem uma terceira resposta: nenhum.** O critério do §1.2 é
  "precisa de servidor próprio?", e aqui a resposta é não, medido: as três
  fontes respondem ao navegador com CORS aberto.
- **Lista escrita à mão é aceitável aqui.** O `songs.json` é um catálogo curado
  por um adulto, e é isso que se quer: o pai escolhe o que os filhos ouvem.

## 3. O que só aparece nesta combinação

Medido em 07/12/2026, de uma página com `Origin` de outro domínio:

| peça | resultado | controle |
|---|---|---|
| LRCLIB (`lrclib.net/api/search`) | 200, `access-control-allow-origin: *`, letra com tempo por linha | música inventada devolve `[]` |
| Tradução (`translate.googleapis.com`, cliente `gtx`) | 200, CORS `*`; lote de 5 linhas separadas por quebra voltou com 5 | — |
| Tradução (MyMemory) | 200, CORS `*`, mas devolveu frase diferente da pedida (memória de tradução) | fica só como reserva |
| YouTube oEmbed | 200 com CORS para a origem | id inventado devolve 404 |

E no navegador, depois de escrito: as três fontes responderam de
`http://localhost:8780` sem erro no console, e o vídeo tocou e pausou por
comando da página.

As candidatas a defeito, todas **supostas** até aparecerem:

1. **A letra é de uma gravação e o vídeo é de outra.** O LRCLIB guarda várias
   versões da mesma música (a de "Perfect" tem 280 s e 263 s). O clipe oficial
   tem introdução e final que o áudio do álbum não tem. O casamento é pela
   **duração**, e ainda assim pode sobrar um desvio: por isso existe o ajuste
   de tempo na tela, guardado por música.
2. **O endpoint de tradução não é API oficial.** Pode mudar ou limitar sem
   aviso. A tradução fica em cache no aparelho depois da primeira vez, há uma
   reserva, e quando as duas falham a tela diz "sem tradução", nunca inventa.
3. **Tocar sozinho depois da pausa pode ser barrado no iPhone.** O Safari só
   deixa o vídeo tocar a partir de um toque. **Não foi medido**: não há iPhone
   no teste.
4. **A letra não mora no repositório.** Letra de música tem dono. O repositório
   guarda só o catálogo (artista, título, id do vídeo, id da letra); a letra e
   a tradução chegam ao navegador na hora, de quem as publica. Não commitar
   letra nem tradução, nem "só para teste".
5. **A letra vem sem filtro.** Palavrão e tema adulto aparecem como estão na
   música. Quem filtra é quem monta o catálogo.
6. **Anúncio no meio da música.** A primeira versão usava
   `youtube-nocookie.com`, que não lê o login do YouTube, então o Premium do
   Danilo não tirava os anúncios. Trocado em 07/12/2026 para `youtube.com`.
   **Medido no mesmo dia, no Chrome do computador:** só a troca não bastou. O
   Chrome estava bloqueando cookies de terceiros (o olho riscado na barra de
   endereço), e o player embutido não via o login. Liberando os cookies para
   este site, o anúncio sumiu. Então são três condições juntas: player em
   `youtube.com`, navegador logado numa conta com Premium, e cookies de
   terceiros liberados para o site. **Não medido** em celular nem no Safari.
   O preço da troca é que o que se ouve aqui passa a entrar no histórico da
   conta logada.

   Uma armadilha de medição: abrir `youtube.com/embed/<id>` direto na barra de
   endereço dá "Erro 153" para qualquer pessoa, porque o player recusa rodar
   sem uma página em volta. Não serve de teste de conta.
