import { FieldValue } from 'firebase-admin/firestore';
import { getStorage } from 'firebase-admin/storage';
import { onDocumentCreated, onDocumentWritten } from 'firebase-functions/v2/firestore';
import { db } from './db';

/** Locks the portfolio's currency once money is recorded in it. */
export const onTxCreated = onDocumentCreated('transactions/{id}', async e => {
  const pf = e.data?.get('pf');
  const ref = db().doc(`portfolios/${pf}`);
  if (pf && !(await ref.get()).get('hasTx')) await ref.update({ hasTx: true }); // once per portfolio, not per transaction
});

/** Keeps propCount for the delete guard (a move counts on both sides), and removes a deleted property's money, stays, documents and files. */
export const onPropertyWritten = onDocumentWritten('properties/{id}', async e => {
  const b = e.data?.before, a = e.data?.after;
  if (!b?.exists && a?.exists) await db().doc(`portfolios/${a.get('pf')}`).update({ propCount: FieldValue.increment(1) });
  if (b?.exists && a?.exists && b.get('pf') !== a.get('pf')) {
    await db().doc(`portfolios/${b.get('pf')}`).update({ propCount: FieldValue.increment(-1) }).catch(() => undefined);
    await db().doc(`portfolios/${a.get('pf')}`).update({ propCount: FieldValue.increment(1) });
    // moveProperty removes these too; this is the second chance if its own clean-up failed.
    await getStorage().bucket().deleteFiles({ prefix: `docs/${b.get('pf')}/${e.params.id}/` }).catch(() => undefined);
  }
  if (b?.exists && !a?.exists) {
    const pf = b.get('pf');
    await db().doc(`portfolios/${pf}`).update({ propCount: FieldValue.increment(-1) }).catch(() => undefined); // portfolio may be gone
    for (const c of ['transactions', 'bookings', 'documents']) {
      const q = await db().collection(c).where('pf', '==', pf).where('propId', '==', e.params.id).get();
      for (const d of q.docs) await d.ref.delete(); // one by one so each deletion is logged
    }
    await db().recursiveDelete(db().collection(`properties/${e.params.id}/valuations`));
    await getStorage().bucket().deleteFiles({ prefix: `docs/${pf}/${e.params.id}/` }).catch(() => undefined);
    await getStorage().bucket().deleteFiles({ prefix: `props/${e.params.id}/` }).catch(() => undefined); // its picture
  }
});
