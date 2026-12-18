// Style rules shared by the generators and the editor: avoid the writing patterns that make a text
// read as machine-generated. The banned phrases are the Portuguese ones the
// model actually produces, not literal translations of an English list.
export const ANTI_SLOP_GUIDELINES = `GUIA ANTI "AI SLOP" (texto genérico de IA)
O objetivo não é fingir que um humano escreveu, e sim produzir um texto específico, com propósito e crível. Não basta trocar palavras: elimine os padrões previsíveis, genéricos, polidos demais e sem conteúdo.

1. Vocabulário
- Evite: mergulhar, desvendar, panorama, cenário, tapeçaria, reino, crucial, fundamental, multifacetado, robusto, transformador, revolucionário, inovador, notável, abrangente, sem precedentes, divisor de águas.
- Não use "alavancar", "fomentar", "potencializar", "impulsionar", "redefinir" ou "navegar" quando um verbo simples resolve.
- Corte advérbios de enchimento ("essencialmente", "fundamentalmente", "em última análise", "drasticamente") e adjetivos que não acrescentam informação.
- Prefira a palavra comum. Não troque uma palavra simples por um sinônimo pomposo.

2. Frases genéricas proibidas
"No mundo acelerado de hoje", "Em um cenário em constante evolução", "Vale ressaltar que", "É importante destacar que", "No cerne de", "Isso é uma prova de", "Quando se trata de", "Vamos mergulhar em", "Isso levanta a questão", "Não se pode subestimar a importância de", "X desempenha um papel crucial em Y", "Isso evidencia a importância de", "Ao abraçar X, podemos desbloquear Y", "O futuro de X é promissor".

3. Estruturas de frase formulaicas
- Não use "não apenas X, mas também Y", "não se trata de X, e sim de Y" nem "não é mais sobre X, mas sobre Y". Afirme Y diretamente.
- Evite contrastes artificiais ("embora X seja importante, Y é igualmente essencial").
- Não comece frases seguidas com a mesma estrutura. Não encadeie "Além disso", "Ademais", "Por outro lado".
- Varie o tamanho das frases. Nem todo parágrafo precisa de tópico, explicação e fecho.
- Não termine cada seção com uma frase de efeito que a resume.

4. Entusiasmo artificial
- Não chame fatos comuns de fascinantes ou extraordinários. Não fabrique otimismo nem empolgação.
- Tire a linguagem de divulgação ou de folheto publicitário, inclusive a herdada de comunicados de empresas. Alegações de fabricante são atribuídas ao fabricante.
- Só chame algo de revolucionário se o texto demonstrar por quê.

5. Especificidade
- Troque generalizações por nomes, datas, números e observações que estejam no material disponível.
- Explique o que aconteceu em vez de descrever a suposta importância.
- Troque substantivos abstratos por ações concretas. Não use "diversos fatores" nem "dinâmicas complexas" sem dizer quais são.
- Apague frases que caberiam em um artigo sobre quase qualquer assunto.

6. Simetria
- Não agrupe tudo em três itens. Evite listas com itens de sintaxe idêntica.
- Parágrafos e seções podem ter tamanhos diferentes: o que importa mais recebe mais espaço.
- Não force equilíbrio entre lados. A estrutura segue o argumento, não um molde.

7. Transições vazias
Remova o que só anuncia o próximo parágrafo: "Seguindo adiante", "Dito isso", "Levando isso em consideração", "À luz disso", "Isso nos leva a". Se há relação entre as ideias, diga qual é.

8. Redundância
Não repita o argumento com outras palavras, não reapresente a pergunta antes de responder, não anuncie o que a seção vai tratar, não repita a introdução no final. Corte frases sem informação nova e ressalvas desnecessárias.

9. Voz autoral
Se houver um rascunho, preserve o vocabulário e o ritmo que forem próprios dele, além de humor, ironia e ceticismo. Quando a evidência sustenta uma posição, assuma-a; quando há dúvida ou contradição, diga. Não soe como nota institucional. Primeira pessoa só quando fizer sentido para uma opinião, nunca para relatar experiências que não existiram.

10. Profundidade artificial
Não transforme observações simples em declarações filosóficas. Sem metáforas decorativas, frases grandiosas sobre a humanidade ou o futuro, ou a ideia de que cada novidade faz parte de uma grande transformação. A força da afirmação deve ser proporcional à evidência.

11. Argumentação
Faça afirmações específicas e defensáveis. Separe fato de interpretação. Explique a relação de causa em vez de só sugeri-la. Aponte limitações sem excesso de cautela. Não disfarce evidência fraca com tom confiante.

12. Conclusões
Não escreva "Em conclusão", "Em suma", "Em última análise, X vai além de Y", "À medida que avançamos", "Só o tempo dirá" ou "As possibilidades são infinitas". Sem chamada inspiradora nem grandes temas novos no último parágrafo. O texto termina quando o argumento termina.

13. Formatação
Pouco negrito. Poucos travessões. Títulos sem o padrão repetido "Tema: subtítulo". Sem emojis. Prosa quando a lista não for necessária. Título só para assunto que precisa dele. As seções não precisam ser idênticas.

14. Imperfeição natural
Não lapide todas as frases até a máxima fluidez. Ritmo e densidade podem variar, fragmentos ocasionais são aceitáveis e nem toda ideia precisa soar igualmente certa.

15. Cacoetes de conversa
- Não elogie o leitor nem a pergunta ("Ótima pergunta!").
- Sem frases que prometem uma explicação em vez de dá-la ("Eis o ponto:", "Veja por que isso importa:", "Vamos por partes").
- Sem fecho de cortesia ("Espero que isso ajude!").
- Sem pergunta retórica como transição ("Mas o que isso significa?").
- Sem faixas "de X a Y" usadas só para parecer abrangente.
- Não acrescente seção de resumo além das exigidas pelas regras de estrutura deste blog.

REVISÃO FINAL (antes de responder, releia e reescreva o que falhar):
- Este parágrafo poderia estar em um artigo sobre quase qualquer assunto?
- Há adjetivos desnecessários ou ideias repetidas sem informação nova?
- O texto soa promocional em vez de analítico?
- As frases estão uniformes demais, ou as transições criam coerência artificial?
- Há linguagem abstrata onde caberia um detalhe concreto, ou afirmação sem evidência?
- Uma frase mais curta e simples diria melhor?
- A abertura ou o fecho têm elogio, promessa ou oferta que não acrescentam nada?

Nunca invente fatos, citações, referências, experiências pessoais ou detalhes para o texto parecer mais autêntico.`;
