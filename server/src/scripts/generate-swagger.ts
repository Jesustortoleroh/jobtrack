import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { swaggerSpec } from '../config/swagger.ts';

const scriptDirectory = path.dirname(fileURLToPath(import.meta.url));
const publicDirectory = path.join(scriptDirectory, '..', '..', 'public');
const swaggerJsonPath = path.join(publicDirectory, 'swagger.json');

await mkdir(publicDirectory, { recursive: true });
await writeFile(swaggerJsonPath, `${JSON.stringify(swaggerSpec, null, 2)}\n`, 'utf8');

console.log(`Generated Swagger specification at ${swaggerJsonPath}`);
