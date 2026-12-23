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
  [ Sortear ]  [ Adicionar por nome ]  [ Nomes dos times ]  [ Cancelar ]
  |
  v
Resultado, na mesma mensagem
  Time 1 (4): Bia, Edu, Primo do Caio, Ana
  Time 2 (3): Caio, Fê, Duda
  [ Sortear de novo ]  [ Ajustar ]
```

- **Sortear** transforma o painel no resultado, para não sobrar mensagem no canal.
- **Cancelar** apaga o painel sem sortear.
- **Sortear de novo** publica outro resultado e mantém o anterior visível, para ninguém repetir o sorteio em segredo.
- **Ajustar** abre um novo painel, já preenchido.

## Situações especiais

| Situação | Comportamento |
| --- | --- |
| Quem usou o comando não está em uma call | O painel abre sem call selecionada |
| Nenhuma call tem pessoas | O sorteio segue só com quem for adicionado à parte |
| Menos pessoas que times | Não sorteia e informa quantas faltam |
| Alguém entra ou sai da call com o painel aberto | A lista é relida ao clicar em Sortear |
| A call selecionada muda | Troca as pessoas da call e mantém as adicionadas à parte |
| Duas pessoas mexem ao mesmo tempo | Vale a última alteração |
| O painel é antigo | Continua funcionando |
