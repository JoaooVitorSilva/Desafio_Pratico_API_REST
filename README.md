# API - Controle de Cardápio de um Food Truck

API RESTful desenvolvida para o Desafio Prático de Desenvolvimento de Sistemas Web
(UniSENAI), usando Node.js, Express e SQLite (better-sqlite3).

## Entidade: Prato (`pratos`)

| Campo      | Tipo              | Regra                                             |
|------------|-------------------|----------------------------------------------------|
| id         | INTEGER (PK)      | Gerado automaticamente                             |
| nome       | TEXT              | Obrigatório, não vazio, sanitizado com `.trim()`   |
| preco      | REAL              | Obrigatório, número válido, **não pode ser <= 0**  |
| categoria  | TEXT              | Obrigatório: `bebida`, `lanche` ou `sobremesa`     |
| disponivel | INTEGER (0 ou 1)  | Opcional, padrão `1` (disponível)                  |

## Como rodar

```bash
npm install
npm start
```

O servidor sobe em `http://localhost:3000`. A tabela `pratos` é criada
automaticamente (`CREATE TABLE IF NOT EXISTS`) na primeira execução.

## Endpoints

| Método | Rota              | Descrição                                            |
|--------|-------------------|-------------------------------------------------------|
| POST   | /api/pratos       | Cria um novo prato                                    |
| GET    | /api/pratos       | Lista todos os pratos (aceita `?search=texto`)        |
| PUT    | /api/pratos/:id   | Atualiza todos os campos de um prato                  |
| PATCH  | /api/pratos/:id   | Atualiza apenas os campos enviados (usa transação)    |
| DELETE | /api/pratos/:id   | Remove um prato                                       |

## Testando

Use o arquivo `client.http` com a extensão **REST Client** do VS Code.
Ele contém 3 cenários de sucesso e 5 cenários de erro (o mínimo pedido são 3 de cada).

## Fluxo de trabalho em dupla (Git)

Siga o "Guia de Sobrevivência do Git no Codespaces":
1. Aluno A cria o repositório e adiciona o Aluno B como colaborador.
2. Cada aluno cria sua própria branch (`git checkout -b feature/nome-da-tarefa`).
3. Cada um implementa e commita sua parte (ex: um foca em POST/GET, outro em PUT/PATCH/DELETE).
4. Cada um dá `git push origin feature/nome-da-tarefa` e abre um Pull Request.
5. Depois do merge, ambos rodam `git pull origin main` para sincronizar.

Lembre-se: o arquivo `foodtruck.db` está no `.gitignore` e **não deve ser commitado**.
