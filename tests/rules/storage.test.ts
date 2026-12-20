import { afterAll, beforeAll, it } from 'vitest';
import { assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import { deleteObject, getBytes, ref, uploadBytes, type FirebaseStorage } from 'firebase/storage';
import { doc, setDoc } from 'firebase/firestore';
import { setup, PDF, type RulesTestEnvironment } from './env';

let env: RulesTestEnvironment, u: FirebaseStorage;
beforeAll(async () => {
  env = await setup();
  u = env.authenticatedContext('u').storage() as unknown as FirebaseStorage;
});
afterAll(() => env.cleanup());

it('blocks a Hidden portfolio\'s file', () => assertFails(getBytes(ref(u, 'docs/alg/ALG-01/dAlg'))));
it('serves a visible portfolio\'s file', () => assertSucceeds(getBytes(ref(u, 'docs/lis/LIS-01/dLis'))));
it('blocks signed-out readers', () => assertFails(getBytes(ref(env.unauthenticatedContext().storage() as unknown as FirebaseStorage, 'docs/lis/LIS-01/dLis'))));
it('accepts a PDF upload with Edit', () => assertSucceeds(uploadBytes(ref(u, 'docs/lis/LIS-01/new1'), new Uint8Array(1024), PDF)));
it('refuses an upload with View', () => assertFails(uploadBytes(ref(u, 'docs/por/POR-01/new2'), new Uint8Array(1024), PDF)));
it('refuses a file over 25 MB', () => assertFails(uploadBytes(ref(u, 'docs/lis/LIS-01/big'), new Uint8Array(26 * 1024 * 1024), PDF)));
it('refuses a program', () => assertFails(uploadBytes(ref(u, 'docs/lis/LIS-01/x'), new Uint8Array(10), { contentType: 'application/x-msdownload' })));
it('lets a person set only their own photo', async () => {
  await assertSucceeds(uploadBytes(ref(u, 'users/u/avatar'), new Uint8Array(10), { contentType: 'image/png' }));
  await assertFails(uploadBytes(ref(u, 'users/o/avatar'), new Uint8Array(10), { contentType: 'image/png' }));
  await assertFails(uploadBytes(ref(u, 'users/u/avatar'), new Uint8Array(10), { contentType: 'application/pdf' }));
});

it('refuses uploads into an archived portfolio', async () => {
  const o = env.authenticatedContext('o').storage() as unknown as FirebaseStorage;
  await env.withSecurityRulesDisabled(c => setDoc(doc(c.firestore(), 'portfolios/lis'), { archived: true }, { merge: true }));
  await assertFails(uploadBytes(ref(o, 'docs/lis/LIS-01/arch1'), new Uint8Array(1024), PDF));
  await env.withSecurityRulesDisabled(c => setDoc(doc(c.firestore(), 'portfolios/lis'), { archived: false }, { merge: true }));
  await assertSucceeds(uploadBytes(ref(o, 'docs/lis/LIS-01/arch2'), new Uint8Array(1024), PDF));
});

it('refuses deleting a file in an archived portfolio until it is restored', async () => {
  const o = env.authenticatedContext('o').storage() as unknown as FirebaseStorage;
  const archive = (on: boolean) => env.withSecurityRulesDisabled(c => setDoc(doc(c.firestore(), 'portfolios/lis'), { archived: on }, { merge: true }));
  await uploadBytes(ref(o, 'docs/lis/LIS-01/delme'), new Uint8Array(1024), PDF);
  await archive(true);
  await assertFails(deleteObject(ref(o, 'docs/lis/LIS-01/delme')));
  await archive(false);
  await assertSucceeds(deleteObject(ref(o, 'docs/lis/LIS-01/delme')));
});

it('lets Edit set a property\'s picture as a JPEG, and View only look at it', async () => {
  const JPG = { contentType: 'image/jpeg' };
  await assertSucceeds(uploadBytes(ref(u, 'props/LIS-01/p1'), new Uint8Array(1024), JPG));
  await assertSucceeds(getBytes(ref(u, 'props/LIS-01/p1')));
  await assertFails(uploadBytes(ref(u, 'props/LIS-01/p2'), new Uint8Array(1024), PDF));
  await assertFails(uploadBytes(ref(u, 'props/LIS-01/p3'), new Uint8Array(6 * 1024 * 1024), JPG));
  await assertFails(uploadBytes(ref(u, 'props/POR-01/p1'), new Uint8Array(1024), JPG));
  await assertFails(uploadBytes(ref(u, 'props/ALG-01/p1'), new Uint8Array(1024), JPG));
  await assertSucceeds(deleteObject(ref(u, 'props/LIS-01/p1')));
});
