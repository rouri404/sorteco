# Identidade

## Nome

O bot se chama **Sorteco**: sorteio com teco, som brincalhão. Não verifiquei se já existe um bot com esse nome.

## Mascote

O mascote é um robô meio dado, em 3D e com visual de desenho animado.

A cabeça é um dado arredondado, com uma tela no lugar do rosto e uma antena de mola. O corpo, as mãos e os pés se dividem nas cores de dois times. Ele aparece pulando, com os braços para cima e uma piscadinha, entre dados e confete.

![Avatar do Sorteco](assets/avatar.png)

## Arquivos

- `assets/logo.svg`: a cabeça do Sorteco ao lado do nome. Em fundo escuro, use `assets/logo-fundo-escuro.svg`.
- `assets/logo-simbolo.svg`: só a cabeça, usada como ícone da aba do site.
- `assets/avatar.png`: 1024 x 1024, pronto para enviar ao Discord.
- `assets/banner.png`: 2040 x 720, para o perfil do bot. Um dado coral e um amarelo batem as mãos sobre o mesmo roxo do site. O canto inferior esquerdo fica livre para o avatar.
- `assets/banner-perfil.py`: script que gera o banner.
- `assets/banner.py`: materiais e personagens usados pelos outros scripts, e o banner antigo, com a máquina de garra.
- `../public/resultado.png`: 1200 x 300, sem fundo, para o cartão de resultado. Um dado coral e um amarelo em um cabo de guerra. É gerada por `assets/resultado.py`.
- `../public/previa.jpg`: 1200 x 630, a imagem que aparece quando alguém compartilha o link do site. É gerada a partir de `assets/previa.html`.
- `assets/mascote.png`: o personagem com fundo transparente.
- `assets/sorteco.blend`: modelo 3D editável no Blender 5.2.
- `assets/sorteco.py`: script que gera o modelo e as imagens, renderizando na placa de vídeo.

## Cores

| Cor | Código |
| --- | --- |
| Roxo (fundo do site) | `#37237C` e `#2A1A62` |
| Lilás (seções do site) | `#E4DCFF` |
| Azul (fundo do avatar) | `#6CC8F0` |
| Coral (time 1) | `#FF5A4C` |
| Amarelo (time 2) | `#FFC21A` |
| Verde-menta (rosto) | `#5CF7D0` |
| Branco (cabeça) | `#F7F3EA` |
| Azul-escuro (pontos) | `#2B2558` |
