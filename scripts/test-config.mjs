// Writes firebase.test.json: firebase.json with the emulators on their own ports, so tests can run
// while `npm run dev` is open on the usual ones. Ports here must match e2e/ports.ts.
import { readFileSync, writeFileSync } from 'node:fs';
const f = JSON.parse(readFileSync('firebase.json', 'utf8'));
f.emulators = {
  ...f.emulators,
  auth: { port: 19099 }, firestore: { port: 18080 }, storage: { port: 19199 }, functions: { port: 15001 },
  hub: { port: 14400 }, logging: { port: 14500 }, eventarc: { port: 19299 }, tasks: { port: 19499 }, ui: { enabled: false },
};
delete f.emulators.hosting;
writeFileSync('firebase.test.json', JSON.stringify(f, null, 2));
