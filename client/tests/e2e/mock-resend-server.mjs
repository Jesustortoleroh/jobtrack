import { createServer } from 'node:http';

const messages = [];

const server = createServer(async (request, response) => {
  const url = new URL(request.url ?? '/', 'http://127.0.0.1');

  if (request.method === 'GET' && url.pathname === '/health') {
    response.writeHead(200).end('ok');
    return;
  }

  if (request.method === 'POST' && url.pathname === '/emails') {
    let body = '';
    for await (const chunk of request) body += chunk;

    try {
      messages.push(JSON.parse(body));
      response
        .writeHead(200, { 'Content-Type': 'application/json' })
        .end(JSON.stringify({ id: `test-email-${messages.length}` }));
    } catch {
      response.writeHead(400).end();
    }
    return;
  }

  if (request.method === 'GET' && url.pathname === '/latest') {
    const recipient = url.searchParams.get('to');
    const message = messages
      .slice()
      .reverse()
      .find((entry) => {
        const recipients = Array.isArray(entry.to) ? entry.to : [entry.to];
        return recipients.includes(recipient);
      });

    if (!message) {
      response.writeHead(404).end();
      return;
    }

    response.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify(message));
    return;
  }

  response.writeHead(404).end();
});

server.listen(4318, '127.0.0.1');
