# Plano — texto completo nos cartões do PDF

## Ajuste
- Corrigir os cartões de questões do gráfico na página **Evolução Professor** para que os textos longos quebrem em várias linhas, em vez de ficarem em uma única linha cortada.
- Manter notas, variações, cores e agrupamentos inalterados; a mudança será apenas na apresentação dos rótulos.
- Fazer o PDF respeitar a nova altura dos cartões, preservando o texto completo também nas quebras de página.

## Validação
- Gerar o PDF de um professor com questões longas, como o exemplo enviado.
- Conferir visualmente os cartões de todas as categorias, incluindo textos com várias linhas e páginas seguintes.
- Verificar que a tela continua organizada em desktop e em telas menores.

## Detalhe técnico
A causa foi confirmada em `src/components/evolucao/EvolucaoLineChart.tsx`: o rótulo usa `truncate`, que limita o texto a uma linha e oculta o excedente. O PDF captura esse mesmo componente, por isso reproduz o corte. O ajuste substituirá essa limitação por quebra de linha e revisará a captura em `src/pages/admin/EvolucaoProfessorPage.tsx` somente se necessário.
