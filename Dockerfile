# Imagem base leve com Python
FROM python:3.12-alpine

# Criar diretório de trabalho
WORKDIR /app

# Copiar os arquivos do jogo
COPY . /app

# Expor a porta do servidor
EXPOSE 8000

# Comando para servir os arquivos estáticos
CMD ["python3", "-m", "http.server", "8000", "--bind", "0.0.0.0"] 