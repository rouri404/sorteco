# Fluxo

```text
/sortear
  |
  v
Painel, público no canal
  Participantes (7): Ana, Bia, Caio, Duda, Edu, Fê, Primo do Caio
  Call:       [ Sala Geral (6)    v ]
  Quem joga:  [ todos da call     v ]
  Times:      [ 2 times           v ]
  [ Sortear ]  [ Adicionar nome ]  [ Nomes dos times ]  [ Separar ]  [ Cancelar ]
  |
  v
Resultado, na mesma mensagem
  Time 1 (4)        Time 2 (3)
  Bia               Caio
  Edu               Fê
  Primo do Caio     Duda
  Ana
  [ Sortear de novo ]  [ Mover para as calls ]  [ Ajustar ]
  |
  v
Times separados, na mesma mensagem
  Time 1 (4), em Sala Geral
  Time 2 (3), em Sala 2
  [ Sortear de novo ]  [ Juntar todos ]  [ Ajustar ]
```

- **`/sortear times:3`**, ou com qualquer outra opção, pula o painel e já mostra o resultado.
- **Sortear** transforma o painel no resultado, para não sobrar mensagem no canal.
- **Cancelar** apaga o painel sem sortear. Se ele veio de **Ajustar**, traz o resultado de volta.
- **Sortear de novo** publica outro resultado e mantém o anterior visível, mas sem botões, para ninguém repetir o sorteio em segredo.
- **Mover para as calls** separa os times em um clique, e **Juntar todos** traz todo mundo de volta.
- **Ajustar** transforma o resultado no painel, já preenchido. Sortear ali publica outro resultado e devolve o anterior, sem botões.

## Situações especiais

| Situação | Comportamento |
| --- | --- |
| Quem usou o comando não está em uma call | O painel abre sem call selecionada |
| Nenhuma call tem pessoas | O sorteio segue só com quem for adicionado à parte |
| Menos pessoas que times | Não sorteia e informa quantas faltam |
| Alguém entra ou sai da call com o painel aberto | A lista é relida ao clicar em Sortear |
| A call selecionada muda | Troca as pessoas da call e mantém as adicionadas à parte |
| Sortear de novo com os times já separados | Junta as pessoas de todas as calls do sorteio na lista |
| Faltam calls vazias | Não move ninguém e informa quantas faltam |
| O bot não tem permissão para mover | Sorteia normalmente e, ao clicar em mover, mostra o link para liberar |
| O servidor liberou, mas a call do sorteio é fechada para o bot | Diz qual é a call e o que liberar nas permissões dela |
| Alguém não pôde ser movido | O resultado mantém o botão de mover, e quem clicou recebe os nomes |
| Duas pessoas mexem ao mesmo tempo | Vale a última alteração |
| O painel é antigo | Continua funcionando |
