import { readFileSync } from 'node:fs';
import { initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { doc, setDoc } from 'firebase/firestore';
import { ref, uploadBytes } from 'firebase/storage';

export const PDF = { contentType: 'application/pdf' };
export const setup = async () => {
  const env = await initializeTestEnvironment({
    projectId: 'demo-keyring',
    firestore: { rules: readFileSync('firestore.rules', 'utf8'), host: '127.0.0.1', port: Number(process.env.FIRESTORE_EMULATOR_HOST?.split(':')[1] ?? 8080) },
    storage: { rules: readFileSync('storage.rules', 'utf8'), host: '127.0.0.1', port: Number(process.env.FIREBASE_STORAGE_EMULATOR_HOST?.split(':')[1] ?? 9199) },
  });
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async c => {
    const db = c.firestore(), s = (p: string, d: object) => setDoc(doc(db, p), d);
    await s('config/app', { ownerUids: ['o'] });
    await s('access/u', { levels: { lis: 3, alg: 0, por: 1 }, admin: false });
    await s('access/o', { levels: { lis: 3, alg: 3, por: 3 }, admin: true });
    await s('members/u', { name: 'Rui', roles: ['pm'] });
    await s('members/o', { name: 'Owner', roles: ['owner'] });
    await s('roles/owner', { name: 'Owner', levels: { lis: 3, alg: 3, por: 3 }, locked: true });
    await s('roles/pm', { name: 'Property manager', levels: { lis: 3, alg: 0, por: 1 } });
    for (const [pf, hasTx] of [['lis', true], ['alg', false], ['por', false]] as const) await s(`portfolios/${pf}`, { name: pf, currency: 'EUR', hasTx, propCount: 1 });
    for (const [id, pf] of [['LIS-01', 'lis'], ['ALG-01', 'alg'], ['POR-01', 'por']]) await s(`properties/${id}`, { pf, code: id, name: id, city: 'x', stage: 'ready', letting: 'longterm', price: 1, value: 1, loan: 0, loanPay: 0 });
    await s('documents/dAlg', { pf: 'alg', propId: 'ALG-01', name: 'Deed.pdf', cat: 'Deed', date: '2026-01-01', path: 'docs/alg/ALG-01/dAlg' });
    await s('documents/dLis', { pf: 'lis', propId: 'LIS-01', name: 'Deed.pdf', cat: 'Deed', date: '2026-01-01', path: 'docs/lis/LIS-01/dLis' });
    await s('transactions/tAlg', { pf: 'alg', propId: 'ALG-01', date: '2026-11-01', type: 'in', cat: 'Rent', amount: 100 });
    await s('activity/aAlg', { pf: 'alg', propId: 'ALG-01', text: 'x' });
    await s('activity/aPeople', { pf: null, propId: null, text: 'y' });
    const st = c.storage();
    await uploadBytes(ref(st, 'docs/alg/ALG-01/dAlg'), new Uint8Array([1]), PDF);
    await uploadBytes(ref(st, 'docs/lis/LIS-01/dLis'), new Uint8Array([1]), PDF);
  });
  return env;
};
export type { RulesTestEnvironment };
